using System;
using System.IO.Compression;
using System.IO.Ports;
using System.Reflection;
using System.Diagnostics;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace PinLab;

internal sealed partial class Workbench : IDisposable
{
    internal string Root {get;}=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"PinLab");
    readonly Action<string,object> publish;
    readonly object serialLock=new();
    readonly CancellationTokenSource life=new();
    readonly SemaphoreSlim simGate=new(1,1);
    CancellationTokenSource? operation;
    CancellationTokenSource? simulation;
    SerialPort? port;
    string runtime="",sessionDir="";
    string Config=>Path.Combine(Root,"arduino-cli.yaml");
    string CLI=>Path.Combine(runtime,"cli","arduino-cli.exe");
    string Compiler=>Path.Combine(runtime,"wasi","bin","clang++.exe");
    string cacheKey="",cacheBin="";
    public Workbench(Action<string,object> onEvent)
    {
        publish=onEvent;
#if DEBUG
        if(Environment.GetEnvironmentVariable("PINLAB_ROOT") is {Length:>0} dir)Root=dir;
#endif
    }

    public void Initialize()
    {
        var ass=Assembly.GetExecutingAssembly();
        Directory.CreateDirectory(Root);
        runtime=Path.Combine(Root,"Runtime","1.0.0");
#if DEBUG
        runtime=Environment.GetEnvironmentVariable("PINLAB_RUNTIME")??runtime;
#endif
        if(!File.Exists(CLI)||!File.Exists(Compiler)||!File.Exists(Path.Combine(runtime,"wasi","bin","wasm-ld.exe")))
        {
            using var zip=ass.GetManifestResourceStream("runtime.zip")??throw new Exception("Пакет среды выполнения не найден.");
            Directory.CreateDirectory(runtime);
            ZipFile.ExtractToDirectory(zip,runtime,true);
        }
        foreach(string name in new[]{"data","user","downloads","cache","sketch","vm"})
            Directory.CreateDirectory(Path.Combine(Root,name));
        sessionDir=Path.Combine(Root,"vm");
        foreach(var name in ass.GetManifestResourceNames().Where(s=>s.StartsWith("firmware/")))
        {
            using var stream=ass.GetManifestResourceStream(name)!;
            using var file=File.Create(Path.Combine(sessionDir,Path.GetFileName(name)));
            stream.CopyTo(file);
        }
        var dir=Root.Replace('\\','/');
        File.WriteAllText(Config,$"""
board_manager:
  additional_urls:
    - https://espressif.github.io/arduino-esp32/package_esp32_index.json
    - https://arduino.esp8266.com/stable/package_esp8266com_index.json
directories:
  data: "{dir}/data"
  downloads: "{dir}/downloads"
  user: "{dir}/user"
build_cache:
  path: "{dir}/cache"
updater:
  enable_notification: false
network:
  connection_timeout: 180s
""",new UTF8Encoding(false));
    }
    public async Task<object?> Invoke(string method,JsonElement a)
    {
        return method switch
        {
            "info"=>await Task.Run(Inventory),
            "ports"=>SerialPort.GetPortNames().Order().ToArray(),
            "openSerial"=>await Task.Run(()=>ConnectPort(a)),
            "closeSerial"=>await Task.Run(Disconnect),
            "writeSerial"=>await Task.Run(()=>WriteSerial(a.S("value"))),
            "options"=>await Task.Run(()=>Options(a.S("fqbn"))),
            "findLib"=>await Task.Run(()=>FindLibraries(a.S("query"))),
            "wasm"=>await SimCompile(a),
            "cancelSim"=>CancelSim(),
            "cancel"=>Cancel(),
            "compile" or "upload" or "firmware" or "core" or "index" or "installLib" or "avr"=>await Operation(method,a),
            _=>throw new Exception("Неизвестная команда PinLab.")
        };
    }

    static void CheckSource(string source)
    {
        if(source.Length is 0 or > 800000 || source.Contains('\0'))throw new Exception("Скетч должен содержать от 1 до 800 000 символов.");
        var plain=Regex.Replace(source,@"\\\r?\n","");
        plain=Regex.Replace(plain,@"/\*[\s\S]*?\*/"," ");
        foreach(Match m in Regex.Matches(plain,@"(?m)^\s*(?:#|%:|\?\?=)\s*(include(?:_next)?|import|embed)\s*([^\r\n]*)"))
        {
            var name=m.Groups[2].Value.Trim();
            if(m.Groups[1].Value!="include"||name.Contains("..")||!Regex.IsMatch(name,@"^[<""][\w+.-][\w+. /-]*[>""]"))
                throw new Exception("Подключайте библиотеки по имени заголовка, например #include <Wire.h>. Абсолютные и вычисляемые пути недоступны.");
        }
    }

    async Task<object> SimCompile(JsonElement a)
    {
        var src=a.S("source");var board=a.S("board");
        CheckSource(src);
        if(board.Length>5000||board.Split('\n').Any(s=>!Regex.IsMatch(s.Trim(),@"^(?:#pragma once|#define [a-zA-Z0-9_]+ [-.0-9A-Za-z_]+)?$")))throw new Exception("Некорректный профиль платы.");
        var files=SketchIO.GetFiles(a,src.Length);
        foreach(var f in files)if(f.Text.Length>0)CheckSource(f.Text);
        string hash=Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(board+src+JsonSerializer.Serialize(files))));
        if(hash==cacheKey&&cacheBin.Length>0)return new {ok=true,bytes=cacheBin,log="",cached=true};
        simulation?.Cancel();
        using var cancel=CancellationTokenSource.CreateLinkedTokenSource(life.Token);
        simulation=cancel;cancel.CancelAfter(TimeSpan.FromSeconds(45));
        try{
            await simGate.WaitAsync(cancel.Token);
            var projectDir=Path.Combine(sessionDir,"c"+Guid.NewGuid().ToString("N")[..12]);
            try{
                Directory.CreateDirectory(projectDir);
                foreach(var f in files)await File.WriteAllTextAsync(Path.Combine(projectDir,f.Name),f.Text,cancel.Token);
                await File.WriteAllTextAsync(Path.Combine(sessionDir,"Board.h"),board,cancel.Token);
                await File.WriteAllTextAsync(Path.Combine(projectDir,"sketch.cpp"),src,cancel.Token);
                string[] args=["-std=c++17","-Os","-fno-exceptions","-fno-rtti","-mexec-model=reactor","-fno-color-diagnostics","-ferror-limit=6","-Wno-unknown-pragmas","-Wl,--strip-all","-Wl,--max-memory=67108864","-Wl,-z,stack-size=524288","-I.","-I..","sketch.cpp",..files.Where(q=>q.Name.EndsWith(".cpp")).Select(q=>q.Name),"-o","run.wasm"];
                var (ok,log)=await Run(Compiler,args,projectDir,false,cancel.Token);
                if(!ok)return new {ok=false,log};
                var data=await File.ReadAllBytesAsync(Path.Combine(projectDir,"run.wasm"),cancel.Token);
                if(data.Length>8000000)throw new Exception("Скетч слишком велик для симулятора.");
                cacheBin=Convert.ToBase64String(data);cacheKey=hash;
                return new {ok=true,log,bytes=cacheBin,cached=false};
            }
            finally{
                CleanFolder(projectDir);
                simGate.Release();
            }
        }
        finally{if(simulation==cancel)simulation=null;}
    }
    static void CleanFolder(string dir)
    {
        try{
            foreach(var file in Directory.EnumerateFiles(dir))File.Delete(file);
            Directory.Delete(dir);
        }catch(IOException){}catch(UnauthorizedAccessException){}
    }
    bool CancelSim(){simulation?.Cancel();return true;}
    bool Cancel(){operation?.Cancel();return true;}

    async Task<(bool ok,string log)> Run(string exe,IEnumerable<string> args,string cwd,bool streaming,CancellationToken cancel)
    {
        var info=new ProcessStartInfo(exe){WorkingDirectory=cwd,UseShellExecute=false,CreateNoWindow=true,RedirectStandardError=true,RedirectStandardOutput=true,StandardErrorEncoding=Encoding.UTF8,StandardOutputEncoding=Encoding.UTF8};
        foreach(var s in args)info.ArgumentList.Add(s);
        info.Environment["NO_COLOR"]="1";
        using var process=new Process{StartInfo=info};
        if(!process.Start())throw new Exception("Не удалось запустить "+Path.GetFileName(exe));
        using var stop=cancel.Register(()=>{try{if(!process.HasExited)process.Kill(true);}catch{}});
        var log=new StringBuilder();
        async Task Consume(StreamReader reader)
        {
            while(await reader.ReadLineAsync() is string line)
            {
                if(string.IsNullOrWhiteSpace(line))continue;
                lock(log){
                    if(log.Length>600000)log.Remove(0,200000);
                    log.AppendLine(line);
                }
                if(streaming)publish("build",line);
            }
        }
        await Task.WhenAll(Consume(process.StandardError),Consume(process.StandardOutput),process.WaitForExitAsync());
        cancel.ThrowIfCancellationRequested();
        return (process.ExitCode==0,log.ToString());
    }
    async Task<object> Operation(string method,JsonElement arg)
    {
        if(operation!=null)throw new Exception("Сейчас выполняется другая сборка или установка.");
        using var cancel=CancellationTokenSource.CreateLinkedTokenSource(life.Token);
        operation=cancel;
        string? binaries=null,sketchWork=null,mainSource=null;
        var token=cancel.Token;
        cancel.CancelAfter(TimeSpan.FromMinutes(method is "core" or "installLib"?150:20));
        try
        {
            async Task<(bool ok,string log)> Cli(params string[] args)=>await Run(CLI,new[]{"--config-file",Config,"--no-color"}.Concat(args),Root,true,token);
            if(method is "core" or "index" or "installLib")
            {
                var value=arg.S("value");
                if(method=="core"&&value is not ("esp32:esp32" or "esp8266:esp8266" or "arduino:avr"))throw new Exception("Выберите пакет плат из списка.");
                if(method=="installLib"&&!Regex.IsMatch(value,@"^[\p{L}\d_][\p{L}\d ._()+/-]{0,105}$"))throw new Exception("Введите имя библиотеки из каталога Arduino.");
                if(method=="index"||!File.Exists(Path.Combine(Root,"data","package_index.json"))||!File.Exists(Path.Combine(Root,"data","package_esp32_index.json")))
                {
                    var r=await Cli("core","update-index");
                    if(!r.ok)return new{r.ok,r.log};
                }
                if(method=="index"||!File.Exists(Path.Combine(Root,"data","library_index.json")))
                {
                    var r=await Cli("lib","update-index");
                    if(!r.ok)return new{r.ok,r.log};
                    libIndex=null;
                }
                if(method=="index")return new{ok=true,log="Каталоги обновлены."};
                var (ok,log)=method=="core"?await Cli("core","install",value):await Cli("lib","install",value);
                return new{ok,log};
            }
            string fqbn=arg.S("fqbn"),target=string.Join(':',fqbn.Split(':').Take(3)),source=arg.S("code"),com=arg.S("port");
            CheckSource(source);
            if(!Regex.IsMatch(fqbn,@"^[A-Za-z0-9_+.-]+:[A-Za-z0-9_+.-]+:[A-Za-z0-9_+.-]+(?::[\w.+-]+=[\w.+-]+(?:,[\w.+-]+=[\w.+-]+)*)?$")||fqbn.Length>3000)throw new Exception("Проверьте выбранную плату и параметры.");
            if(!Directory.Exists(Path.Combine(Root,"data","packages",fqbn.Split(':')[0],"hardware",fqbn.Split(':')[1])))throw new Exception("Сначала установите пакет выбранной платы.");
            if(method=="upload"&&!ValidPort(com))throw new Exception("COM-порт отключён. Обновите список устройств.");
            var files=SketchIO.GetFiles(arg,source.Length);
            foreach(var f in files)if(f.Text.Length>0)CheckSource(f.Text);
            var parent=Path.Combine(Root,"sketch");
            if(files.Length>0)parent=sketchWork=Path.Combine(parent,"m"+Guid.NewGuid().ToString("N")[..9]);
            string sketch=Path.Combine(parent,"PinLabSketch");
            Directory.CreateDirectory(sketch);
            foreach(var f in files)await File.WriteAllTextAsync(Path.Combine(sketch,f.Name),f.Text,new UTF8Encoding(false),token);
            mainSource=Path.Combine(sketch,"PinLabSketch.ino");
            await File.WriteAllTextAsync(mainSource,source,new UTF8Encoding(false),token);
            publish("build","Сборка · "+fqbn);
            List<string> args=["compile","--fqbn",fqbn,"--jobs",Math.Clamp(Environment.ProcessorCount/2,1,6).ToString()];
            if(target is "esp32:esp32:esp32c2" or "esp32:esp32:esp32c61")
            {
                var chip=target.Split(':')[2];
                var extra=AdditionalSdk(chip);
                if(extra==null)throw new Exception("Для этой платы нужен дополнительный SDK PinLab и пакет ESP32 4.0.0. Симулятор доступен без SDK.");
                args.AddRange(["--build-property","runtime.tools."+chip+"-libs.path="+extra]);
                publish("build","Профиль "+chip+" · локальные библиотеки ESP-IDF 6.1.1");
            }
            if(method is "firmware" or "upload")
            {
                binaries=Path.Combine(Root,"sketch","bin-"+Guid.NewGuid().ToString("N")[..10]);
                Directory.CreateDirectory(binaries);
                args.AddRange(["--output-dir",binaries]);
            }
            if(method=="avr")
            {
                if(target is not ("arduino:avr:nano" or "arduino:avr:uno"))throw new Exception("Точный режим AVR доступен для Nano и Uno с ATmega328P.");
                args.AddRange(["--output-dir",Path.Combine(Root,"sketch","avr-out")]);
            }
            args.Add(sketch);
            var (built,report)=await Cli(args.ToArray());
            if(!built)return new{ok=false,log=report};
            if(method=="avr")
            {
                var hex=await File.ReadAllTextAsync(Path.Combine(Root,"sketch","avr-out","PinLabSketch.ino.hex"),token);
                return new{ok=true,log=report,hex};
            }
            if(method=="firmware")
            {
                var bytes=await Task.Run(()=>PackBinaries(binaries!,fqbn,token),token);
                return new{ok=true,log=report,bytes};
            }
            if(method=="upload")
            {
                token.ThrowIfCancellationRequested();
                if(!ValidPort(com))throw new Exception("Устройство отключено во время сборки.");
                if(port?.PortName==com)Disconnect();
                publish("build","Запись · "+com);
                var (uploaded,output)=await Cli("upload","--fqbn",fqbn,"--port",com,"--input-dir",binaries!,sketch);
                return new{ok=uploaded,log=report+"\n"+output};
            }
            return new{ok=true,log=report};
        }
        finally{
            if(ReferenceEquals(operation,cancel))operation=null;
            if(binaries!=null)CleanFolder(binaries);
            if(sketchWork!=null){CleanFolder(Path.Combine(sketchWork,"PinLabSketch"));CleanFolder(sketchWork);}
            else if(mainSource!=null)try{File.Delete(mainSource);}catch(IOException){}catch(UnauthorizedAccessException){}
        }
    }

    static string PackBinaries(string folder,string fqbn,CancellationToken cancel)
    {
        using var buffer=new MemoryStream();
        using(var zip=new ZipArchive(buffer,ZipArchiveMode.Create,true)){
            var list=new StringBuilder("PinLab 1.0\nFQBN "+fqbn+"\n\nSHA-256\n");
            foreach(var path in Directory.EnumerateFiles(folder).Order()){
                cancel.ThrowIfCancellationRequested();
                if(Path.GetExtension(path).ToLowerInvariant() is not (".bin" or ".hex" or ".eep" or ".uf2"))continue;
                var name=Path.GetFileName(path);
                if(new FileInfo(path).Length>70_000_000)throw new Exception("Файл прошивки слишком большой.");
                using var input=File.OpenRead(path);
                var hash=Convert.ToHexString(SHA256.HashData(input));input.Position=0;
                using var output=zip.CreateEntry(name,CompressionLevel.Fastest).Open();
                input.CopyTo(output);
                list.AppendLine(hash+"  "+name);
                if(buffer.Length>23_000_000)throw new Exception("Архив прошивки слишком большой.");
            }
            if(buffer.Length==0)throw new Exception("В результате сборки нет файлов прошивки.");
            using var meta=new StreamWriter(zip.CreateEntry("board.txt").Open(),new UTF8Encoding(false));
            meta.Write(list);
        }
        return Convert.ToBase64String(buffer.ToArray());
    }
    record Target(string Name,string Fqbn,string Chip,string Variant);
    string? AdditionalSdk(string chip)
    {
        if(chip is not ("esp32c2" or "esp32c61"))return null;
        var core=Platforms().FirstOrDefault(c=>c.Id=="esp32:esp32");
        if(core?.Version!="4.0.0")return null;
        var dir=Path.Combine(Root,"SDK",core.Version,chip);
        return File.Exists(Path.Combine(dir,"flags","ld_libs"))?dir:null;
    }
    record Platform(string Name,string Id,string Version,string Folder);
    record Lib(string Name,string Version,string Description);
    IEnumerable<Platform> Platforms()
    {
        foreach(string vendor in new[]{"arduino","esp32","esp8266"})
        {
            string arch=vendor=="arduino"?"avr":vendor;
            string path=Path.Combine(Root,"data","packages",vendor,"hardware",arch);
            if(!Directory.Exists(path))continue;
            var latest=Directory.EnumerateDirectories(path).Where(p=>File.Exists(Path.Combine(p,"boards.txt"))).OrderByDescending(Directory.GetLastWriteTimeUtc).FirstOrDefault();
            if(latest!=null)yield return new Platform(vendor=="arduino"?"Arduino AVR Boards":vendor.ToUpperInvariant(),vendor+":"+arch,Path.GetFileName(latest),latest);
        }
    }
    IEnumerable<Lib> Installed()
    {
        string path=Path.Combine(Root,"user","libraries");
        if(!Directory.Exists(path))yield break;
        foreach(var folder in Directory.EnumerateDirectories(path))
        {
            var meta=Path.Combine(folder,"library.properties");
            if(!File.Exists(meta))continue;
            var lines=File.ReadAllLines(meta);
            string find(string key)=>lines.FirstOrDefault(l=>l.StartsWith(key+"="))?[(key.Length+1)..].Trim()??"";
            var name=find("name");
            if(name!="")yield return new Lib(name,find("version"),find("sentence"));
        }
    }
    object Inventory()
    {
        var cores=Platforms().ToList();
        List<Target> boards=[];
        foreach(var core in cores)
        {
            var fields=new Dictionary<string,string>();
            foreach(var s in File.ReadLines(Path.Combine(core.Folder,"boards.txt")))
            {
                int pos=s.IndexOf('=');
                if(pos<1||s.StartsWith('#'))continue;
                fields[s[..pos].Trim()]=s[(pos+1)..].Trim();
            }
            foreach(var item in fields)
            {
                var m=Regex.Match(item.Key,@"^([\w+-]+)\.name$");
                if(!m.Success)continue;
                var id=m.Groups[1].Value;
                if(fields.GetValueOrDefault(id+".hide")=="true"&&id is not ("esp32c2" or "esp32c61"))continue;
                boards.Add(new(item.Value,core.Id+":"+id,fields.GetValueOrDefault(id+".build.mcu",""),fields.GetValueOrDefault(id+".build.variant","")));
            }
        }
        return new{extra=new[]{"esp32c2","esp32c61"}.Where(chip=>AdditionalSdk(chip)!=null).ToArray(),boards=boards.DistinctBy(b=>b.Fqbn).OrderBy(b=>b.Name),cores=cores.Select(s=>new{s.Name,s.Id,s.Version}).ToList(),libs=Installed().OrderBy(l=>l.Name).ToList(),ports=SerialPort.GetPortNames().Order().ToArray(),version="1.0.0",cli="1.6.0"};
    }
    object Options(string fqbn)
    {
        var id=fqbn.Split(':');
        if(id.Length<3)return Array.Empty<object>();
        var core=Platforms().FirstOrDefault(c=>c.Id==id[0]+":"+id[1]);
        if(core==null)return Array.Empty<object>();
        var entries=File.ReadLines(Path.Combine(core.Folder,"boards.txt")).Select(x=>x.Trim().Split('=',2)).Where(x=>x.Length==2).ToList();
        string prefix=id[2]+".menu.";
        Dictionary<string,Dictionary<string,string>> opts=[];
        foreach(var line in entries.Where(x=>x[0].StartsWith(prefix)))
        {
            var keys=line[0][prefix.Length..].Split('.');
            if(keys.Length==3&&keys[2]=="windows")keys=keys[..2];
            if(keys.Length!=2||!keys.All(k=>Regex.IsMatch(k,@"^[\w+-]+$")))continue;
            if(!opts.ContainsKey(keys[0]))opts[keys[0]]=[];
            opts[keys[0]][keys[1]]=line[1];
        }
        return opts.Select(k=>new{key=k.Key,label=entries.FirstOrDefault(e=>e[0]=="menu."+k.Key)?[1]??k.Key,values=k.Value.Select(v=>new{id=v.Key,label=v.Value}).ToArray()}).ToArray();
    }
    Dictionary<string,Lib>? libIndex;
    readonly object libLock=new();
    object FindLibraries(string query)
    {
        if(query.Trim().Length<2)return Array.Empty<object>();
        lock(libLock)
        {
            if(libIndex==null)
            {
                var path=Path.Combine(Root,"data","library_index.json");
                if(!File.Exists(path))throw new Exception("Сначала обновите каталоги Arduino.");
                Dictionary<string,Lib> all=new(StringComparer.OrdinalIgnoreCase);
                using var stream=File.OpenRead(path);
                using var doc=JsonDocument.Parse(stream);
                foreach(var item in doc.RootElement.GetProperty("libraries").EnumerateArray())
                {
                    string name=item.S("name");
                    all[name]=new(name,item.S("version"),item.S("sentence"));
                }
                libIndex=all;
            }
            return libIndex.Values.Where(l=>l.Name.Contains(query,StringComparison.OrdinalIgnoreCase)||l.Description.Contains(query,StringComparison.OrdinalIgnoreCase))
                .OrderByDescending(l=>l.Name.Equals(query,StringComparison.OrdinalIgnoreCase)).ThenByDescending(l=>l.Name.StartsWith(query,StringComparison.OrdinalIgnoreCase)).ThenByDescending(l=>l.Name.Contains(query,StringComparison.OrdinalIgnoreCase)).ThenBy(l=>l.Name.Length).Take(75).ToArray();
        }
    }
    public bool ValidPort(string name)=>Regex.IsMatch(name,@"^COM[0-9]{1,5}$")&&SerialPort.GetPortNames().Contains(name);
    object ConnectPort(JsonElement a)
    {
        var name=a.S("port");
        var baud=a.GetProperty("baud").GetInt32();
        if(!ValidPort(name)||baud<300||baud>2000000)throw new Exception("Неверный порт или скорость.");
        lock(serialLock)
        {
            Disconnect();
            var temp=new SerialPort(name,baud,Parity.None,8,StopBits.One){Encoding=new UTF8Encoding(false),DtrEnable=false,RtsEnable=false,ReadTimeout=250,WriteTimeout=1200};
            temp.DataReceived+=Receive;
            try{temp.Open();port=temp;}
            catch{temp.Dispose();throw;}
            return new{port=name,baud};
        }
    }
    void Receive(object sender,SerialDataReceivedEventArgs e)
    {
        try{var s=(SerialPort)sender;if(s.IsOpen){var data=s.ReadExisting();if(!string.IsNullOrEmpty(data))publish("serial",data);}}
        catch(Exception ex){if(port!=null)publish("serialError",ex.Message);}
    }
    bool WriteSerial(string data)
    {
        lock(serialLock){
            if(port?.IsOpen!=true)throw new Exception("Сначала откройте COM-порт.");
            port.Write(data);return true;
        }
    }
    bool Disconnect()
    {
        lock(serialLock){
            var s=port;port=null;
            if(s!=null){s.DataReceived-=Receive;s.Dispose();publish("disconnected",true);}
            return true;
        }
    }
    public void Dispose()
    {
        life.Cancel();
        try{Disconnect();}catch{}
        life.Dispose();
    }
}
