using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
using System.IO.Compression;
using System.IO.Ports;
using System.Reflection;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace PinLab;

internal static class Program
{
    [STAThread]
    static void Main(string[] args)
    {
        ApplicationConfiguration.Initialize();
        using var mutex = new Mutex(true, @"Local\PinLab-Desktop-1-" + Environment.UserName, out bool own);
        if (!own)
        {
            var other = Process.GetProcessesByName("PinLab").FirstOrDefault(p => p.Id != Environment.ProcessId && p.MainWindowHandle != IntPtr.Zero);
            if (other != null) { if (IsIconic(other.MainWindowHandle)) ShowWindow(other.MainWindowHandle,9); SetForegroundWindow(other.MainWindowHandle); }
            return;
        }
        try { Application.Run(new AppWindow(args.FirstOrDefault())); }
        catch (Exception e) { MessageBox.Show(e.Message,"PinLab",MessageBoxButtons.OK,MessageBoxIcon.Error); }
    }
    [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr handle);
    [DllImport("user32.dll")] static extern bool IsIconic(IntPtr handle);
    [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr handle,int command);
}

internal sealed class AppWindow : Form
{
    const string AppSite="https://pinlab.local/";
    readonly WebView2 web=new() { Dock=DockStyle.Fill,DefaultBackgroundColor=Color.FromArgb(17,20,27),Visible=false };
    readonly Label loading = new() { AutoSize=false,Dock=DockStyle.Fill,TextAlign=ContentAlignment.MiddleCenter,
        Font=new Font("Segoe UI",15,FontStyle.Bold),ForeColor=Color.FromArgb(99,232,193),Text="PinLab    ·    Подготовка мастерской…" };
    readonly string? initialFile;
    readonly Workbench host;
    readonly Dictionary<string,string> grants=new();
    readonly Dictionary<string,string> assets=Assembly.GetExecutingAssembly().GetManifestResourceNames()
        .Where(s=>s.StartsWith("site/")).ToDictionary(s=>s.Substring(5).Replace('\\','/'),s=>s);
    static readonly JsonSerializerOptions JsonOptions = new() {PropertyNamingPolicy=JsonNamingPolicy.CamelCase};
    bool closing, flushing, flushed;
    [DllImport("dwmapi.dll")] static extern int DwmSetWindowAttribute(IntPtr h,int attr,ref int value,int size);

    public AppWindow(string? file)
    {
        initialFile=file;
        host=new Workbench(Publish);
        Text="PinLab";
        Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        Width=1536;Height=970;MinimumSize=new Size(960,620);
        BackColor=Color.FromArgb(17,20,27);StartPosition=FormStartPosition.CenterScreen;
        WindowState=FormWindowState.Maximized;
        Controls.Add(web);Controls.Add(loading);
        Shown+=Initialize;
        FormClosing+=OnClosing;
        FormClosed+=(_,_)=>web.Dispose();
    }
    async void OnClosing(object? sender, FormClosingEventArgs e)
    {
        if(!flushed&&e.CloseReason==CloseReason.UserClosing&&web.CoreWebView2!=null)
        {
            e.Cancel=true;
            if(flushing)return;
            flushing=true;
            try
            {
                var finalSave=web.CoreWebView2.ExecuteScriptAsync("window.dispatchEvent(new Event('pinlab-save'))");
                await finalSave.WaitAsync(TimeSpan.FromSeconds(2));
            }
            catch(Exception) { /* Черновик также сохраняется в процессе работы. */ }
            flushed=true;
            if(!closing&&!IsDisposed&&IsHandleCreated)BeginInvoke(Close);
            return;
        }
        closing=true;
        host.Dispose();
    }
    void DarkTitle(bool dark)
    {
        int flag=dark?1:0;DwmSetWindowAttribute(Handle,20,ref flag,sizeof(int));
        int color=dark?0x201b17:0xf9f8f6;DwmSetWindowAttribute(Handle,35,ref color,sizeof(int));
    }
    async void Initialize(object? sender,EventArgs args)
    {
        try
        {
            DarkTitle(true);
            Task files=Task.Run(host.Initialize);
            var options=new CoreWebView2EnvironmentOptions("--disable-background-networking");
#if DEBUG
            var debug=Environment.GetEnvironmentVariable("PINLAB_DEBUG_PORT");
            if(int.TryParse(debug,out int port)&&port>1024&&port<65535)options.AdditionalBrowserArguments="--remote-debugging-port="+port+" --remote-debugging-address=127.0.0.1";
#endif
            var profile=Path.Combine(host.Root,"Editor");
#if DEBUG
            profile=Environment.GetEnvironmentVariable("PINLAB_EDITOR")??Path.Combine(host.Root,"EditorTest");
#endif
            var env=await CoreWebView2Environment.CreateAsync(null,profile,options);
            await web.EnsureCoreWebView2Async(env);
            var core=web.CoreWebView2;
            core.Settings.AreDefaultContextMenusEnabled=false;
            core.Settings.AreBrowserAcceleratorKeysEnabled=false;
            core.Settings.IsStatusBarEnabled=false;
            core.Settings.IsZoomControlEnabled=false;
            core.Settings.IsPinchZoomEnabled=false;
            core.Settings.IsPasswordAutosaveEnabled=false;
            core.Settings.IsGeneralAutofillEnabled=false;
            core.Settings.IsBuiltInErrorPageEnabled=false;
#if !DEBUG
            core.Settings.AreDevToolsEnabled=false;
#endif
            core.AddWebResourceRequestedFilter("*",CoreWebView2WebResourceContext.All,CoreWebView2WebResourceRequestSourceKinds.All);
            core.WebResourceRequested+=(_,e)=>{
                var u=new Uri(e.Request.Uri);
                string name=Uri.UnescapeDataString(u.AbsolutePath).TrimStart('/');
                if(name.Length==0)name="index.html";
                if(u.Scheme!="https"||u.Host!="pinlab.local"||!assets.TryGetValue(name,out var id))
                {
                    e.Response=env.CreateWebResourceResponse(null,404,"Not found","Content-Type: text/plain");return;
                }
                var ext=Path.GetExtension(name);
                var mime=ext switch{".css"=>"text/css; charset=utf-8",".html"=>"text/html; charset=utf-8",".js"=>"text/javascript; charset=utf-8",".svg"=>"image/svg+xml",".woff2"=>"font/woff2",".woff"=>"font/woff",_=>"application/octet-stream"};
                var stream=Assembly.GetExecutingAssembly().GetManifestResourceStream(id)!;
                const string policy="default-src 'self'; connect-src 'none'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; worker-src 'self' blob:; object-src 'none'; base-uri 'none'; frame-src 'none'; form-action 'none'";
                e.Response=env.CreateWebResourceResponse(stream,200,"OK","Content-Type: "+mime+"\r\nCache-Control: no-store\r\nX-Content-Type-Options: nosniff\r\nContent-Security-Policy: "+policy);
            };
            core.NavigationStarting+=(_,e)=>{if(!e.Uri.StartsWith(AppSite,StringComparison.OrdinalIgnoreCase))e.Cancel=true;};
            core.NewWindowRequested+=(_,e)=>e.Handled=true;
            core.DownloadStarting+=(_,e)=>e.Cancel=true;
            core.PermissionRequested+=(_,e)=>e.State=e.Uri.StartsWith(AppSite)&&e.PermissionKind==CoreWebView2PermissionKind.ClipboardRead?CoreWebView2PermissionState.Allow:CoreWebView2PermissionState.Deny;
            core.WebMessageReceived+=OnCall;
            core.DocumentTitleChanged+=(_,_)=>Text=core.DocumentTitle;
            core.NavigationCompleted+=(_,e)=>{
                if(!e.IsSuccess){loading.Text="Не удалось загрузить интерфейс. "+e.WebErrorStatus;return;}
                loading.Visible=false;web.Visible=true;web.BringToFront();web.Focus();
            };
            await files;
            if(!closing)core.Navigate(AppSite+"index.html");
        }
        catch(Exception ex)
        {
            loading.Text="PinLab · ошибка запуска";
            MessageBox.Show(this,ex.Message+"\n\nДля запуска нужен Microsoft Edge WebView2 для Windows x64.","PinLab",MessageBoxButtons.OK,MessageBoxIcon.Error);
            Close();
        }
    }
    void Post(object message)
    {
        if(closing||IsDisposed||!IsHandleCreated)return;
        if(InvokeRequired){try{BeginInvoke(()=>Post(message));}catch(InvalidOperationException){}return;}
        try{web.CoreWebView2?.PostWebMessageAsJson(JsonSerializer.Serialize(message,JsonOptions));}catch(InvalidOperationException){}
    }
    void Publish(string ev,object data)=>Post(new {@event=ev,data});
    async void OnCall(object? sender,CoreWebView2WebMessageReceivedEventArgs ev)
    {
        if(!ev.Source.StartsWith(AppSite,StringComparison.Ordinal))return;
        int id=0;
        try
        {
            using var doc=JsonDocument.Parse(ev.WebMessageAsJson);
            var req=doc.RootElement;
            id=req.GetProperty("id").GetInt32();
            var method=req.S("method");
            var arg=req.GetProperty("args");
            object? result;
            switch(method)
            {
                case "open":
#if DEBUG
                    var testOpen=Environment.GetEnvironmentVariable("PINLAB_TEST_FILES");
                    if(!string.IsNullOrEmpty(testOpen))
                    {
                        var input=Path.Combine(testOpen,"open.pinlab");
                        if(!File.Exists(input))input=Path.Combine(testOpen,"open.ino");
                        if(!File.Exists(input))input=Path.Combine(testOpen,"open.zip");
                        result=File.Exists(input)?await ReadFile(input):null;
                        break;
                    }
#endif
                    using(var dialog=new OpenFileDialog{Title="Открыть проект или выбрать исходники одного скетча",Filter="Проекты и скетчи|*.pinlab;*.ino;*.zip;*.h;*.hpp;*.cpp|Проект PinLab|*.pinlab|Исходники Arduino|*.ino;*.h;*.hpp;*.cpp|Архив исходников|*.zip",Multiselect=true,CheckFileExists=true,RestoreDirectory=true})
                    {result=dialog.ShowDialog(this)==DialogResult.OK?dialog.FileNames.Length>1?await SketchIO.Import(dialog.FileNames):await ReadFile(dialog.FileName):null;}
                    break;
                case "initial":result=initialFile!=null&&File.Exists(initialFile)?await ReadFile(initialFile):null;break;
                case "save":result=await SaveFile(arg);break;
                case "theme":DarkTitle(arg.S("theme")!="light");result=true;break;
                case "upload":
                    if(!host.ValidPort(arg.S("port")))throw new Exception("Выберите доступный COM-порт.");
                    if(MessageBox.Show(this,"Заменить программу на подключённой плате?\n\n"+arg.S("fqbn")+"\nПорт "+arg.S("port")+"\n\nСейчас будет собран и записан открытый скетч.","PinLab · подтверждение прошивки",MessageBoxButtons.YesNo,MessageBoxIcon.Question,MessageBoxDefaultButton.Button2)!=DialogResult.Yes){result=null;break;}
                    result=await host.Invoke(method,arg);break;
                default:result=await host.Invoke(method,arg);break;
            }
            Post(new {id,ok=true,result});
        }
        catch(Exception ex){Post(new {id,ok=false,error=ex is OperationCanceledException?"Операция отменена.":ex.Message});}
    }
    async Task<object> ReadFile(string path)
    {
        var ext=Path.GetExtension(path).ToLowerInvariant();
        if(ext==".zip")return await SketchIO.Import([path]);
        if(ext is not (".pinlab" or ".ino"))throw new Exception("Откройте .pinlab, .ino или .zip. Для многофайлового скетча выберите главный .ino и остальные исходники вместе.");
        if(new FileInfo(path).Length>4_000_000)throw new Exception("Файл больше 4 МБ.");
        var text=await File.ReadAllTextAsync(path);
        string token=Guid.NewGuid().ToString("N");grants[token]=path;
        return new {token,text,name=Path.GetFileName(path),kind=ext[1..]};
    }
    async Task<object?> SaveFile(JsonElement a)
    {
        string ext=a.S("kind"),token=a.S("token"),text=a.S("text");
        if(ext=="source"){text=SketchIO.Pack(a);ext="zip";}
        string label=ext switch{"pinlab"=>"Проект PinLab","pinpart"=>"Модуль PinLab","zip"=>"Архив ZIP","ino"=>"Скетч Arduino","csv"=>"Таблица CSV","txt"=>"Текстовый файл","svg"=>"Схема SVG","png"=>"Схема PNG",_=>throw new Exception("Неизвестный формат.")};
        if(!grants.TryGetValue(token,out var path)||Path.GetExtension(path).ToLowerInvariant()!="."+ext)
        {
            string name=Regex.Replace(a.S("name"),@"[\\/:*?""<>|\r\n]","_").Trim().TrimEnd('.');
            if(ext=="ino"){name=Regex.Replace(name,@"[^A-Za-z0-9_]","_").Trim('_');if(name==""||!char.IsAsciiLetter(name[0]))name="PinLabSketch";}
            using var save=new SaveFileDialog{Title="Сохранить · "+label,Filter=label+"|*."+ext,DefaultExt=ext,AddExtension=true,OverwritePrompt=true,RestoreDirectory=true,FileName=(name.Length>0?name:"PinLab")+"."+ext};
#if DEBUG
            var testPath=Environment.GetEnvironmentVariable("PINLAB_TEST_FILES");
            if(!string.IsNullOrEmpty(testPath))
            {
                Directory.CreateDirectory(testPath);
                path=Path.Combine(testPath,"export."+ext);
            }
            else
#endif
            {
                if(save.ShowDialog(this)!=DialogResult.OK)return null;
                path=save.FileName;
            }
            if(Path.GetExtension(path).ToLowerInvariant()!="."+ext)throw new Exception("Расширение файла должно быть ."+ext);
            token=Guid.NewGuid().ToString("N");grants[token]=path;
        }
        if(text.Length>32_000_000)throw new Exception("Файл слишком большой.");
        var tmp=path+"."+Guid.NewGuid().ToString("N")+".tmp";
        try
        {
            if(ext is "png" or "zip")await File.WriteAllBytesAsync(tmp,Convert.FromBase64String(text));
            else await File.WriteAllTextAsync(tmp,text,new UTF8Encoding(ext=="csv"));
            File.Move(tmp,path,true);
        }
        finally{if(File.Exists(tmp))File.Delete(tmp);}
        return new {token,name=Path.GetFileName(path),path};
    }
}

internal static class DataRead
{
    public static string S(this JsonElement a,string key)=>a.TryGetProperty(key,out var s)&&s.ValueKind==JsonValueKind.String?s.GetString()??"":"";
}
