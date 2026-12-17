using System.IO.Compression;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace PinLab;

internal sealed record SourceFile(string Name,string Text);
internal static class SketchIO
{
    const int Budget=800000;
    static readonly HashSet<string> reserved=new(StringComparer.OrdinalIgnoreCase){
        "sketch.ino","PinLabSketch.ino","sketch.cpp","sketch.ino.cpp","PinLabSketch.ino.cpp","PinLab.h","runtime.cpp","Graphics.h","Network.h"
    };
    public static SourceFile[] GetFiles(JsonElement args,int length)
    {
        if(!args.TryGetProperty("files",out var files)||files.ValueKind==JsonValueKind.Null)return [];
        if(files.ValueKind!=JsonValueKind.Array||files.GetArrayLength()>24)throw new Exception("Допускается до 24 дополнительных файлов.");
        var used=new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var list=new List<SourceFile>();
        foreach(var f in files.EnumerateArray()){
            var name=f.S("name");var text=f.S("text");
            if(!Regex.IsMatch(name,@"\A[A-Za-z0-9_][A-Za-z0-9_.-]{0,47}\.(?:ino|h|hpp|cpp)\z")
                ||Regex.IsMatch(name,@"^(?:con|nul|prn|aux|com\d|lpt\d)\.",RegexOptions.IgnoreCase)
                ||name.Contains("..")||reserved.Contains(name)||!used.Add(name))
                throw new Exception("Проверьте имена дополнительных файлов.");
            length+=text.Length;
            if(length>Budget+16000||text.Contains('\0'))throw new Exception("Слишком большой скетч или неверная кодировка файла.");
            list.Add(new(name,text));
        }
        return list.ToArray();
    }
    public static string Pack(JsonElement args)
    {
        var main=args.S("code");
        var files=GetFiles(args,main.Length);
        using var buffer=new MemoryStream();
        using(var archive=new ZipArchive(buffer,ZipArchiveMode.Create,true)){
            foreach(var file in files.Prepend(new SourceFile("PinLabSketch.ino",main))){
                using var writer=new StreamWriter(archive.CreateEntry("PinLabSketch/"+file.Name).Open(),new UTF8Encoding(false));
                writer.Write(file.Text);
            }
        }
        return Convert.ToBase64String(buffer.ToArray());
    }
    static bool IsSource(string name)=>Regex.IsMatch(name,@"\.(?:ino|h|hpp|cpp)\z");
    public static async Task<object> Import(string[] files)
    {
        var entries=new List<(string folder,SourceFile file)>();
        int budget=4_000_000;
        if(files.Length==1&&Path.GetExtension(files[0]).Equals(".zip",StringComparison.OrdinalIgnoreCase)){
            if(new FileInfo(files[0]).Length>8_000_000)throw new Exception("Архив исходников больше 8 МБ.");
            using var zip=ZipFile.OpenRead(files[0]);
            if(zip.Entries.Count>120)throw new Exception("Выберите архив с одной папкой скетча.");
            foreach(var e in zip.Entries){
                if(!IsSource(e.Name))continue;
                if(e.Length>budget||entries.Count>=25)throw new Exception("Слишком много данных в архиве скетча.");
                if(e.FullName.Contains('\\')||e.FullName.Contains("..")||e.FullName.StartsWith('/'))throw new Exception("Проверьте структуру ZIP.");
                // Read text from the archive only. Entry paths are never used as local paths.
                using var stream=e.Open();
                byte[] raw=new byte[(int)e.Length];
                await stream.ReadExactlyAsync(raw);
                if(stream.ReadByte()!=-1)throw new Exception("Неверный размер файла в архиве.");
                budget-=raw.Length;
                entries.Add((Path.GetDirectoryName(e.FullName)??"",new(e.Name,new UTF8Encoding(false,true).GetString(raw).TrimStart('\uFEFF'))));
            }
        }else{
            if(files.Length>25)throw new Exception("Можно открыть основной скетч и до 24 дополнительных файлов.");
            foreach(var file in files){
                var info=new FileInfo(file);
                if(!IsSource(info.Name)||info.Length>budget)throw new Exception("Выберите исходные файлы одного проекта Arduino.");
                budget-=(int)info.Length;
                entries.Add((info.DirectoryName??"",new(info.Name,await File.ReadAllTextAsync(file))));
            }
        }
        var sketches=entries.Where(q=>q.file.Name.EndsWith(".ino",StringComparison.OrdinalIgnoreCase)).ToList();
        if(sketches.Count==0)throw new Exception("В комплект нужно включить основной файл .ino.");
        if(entries.Select(v=>v.folder).Distinct(StringComparer.OrdinalIgnoreCase).Count()>1)
            throw new Exception("Поддерживаются исходники в одной папке, без подкаталогов.");
        var selected=sketches.FindIndex(f=>string.Equals(Path.GetFileNameWithoutExtension(f.file.Name),Path.GetFileName(f.folder),StringComparison.OrdinalIgnoreCase));
        if(selected<0)selected=sketches.FindIndex(f=>f.file.Name.Equals("sketch.ino",StringComparison.OrdinalIgnoreCase));
        if(selected<0&&sketches.Count>1)throw new Exception("Для проекта с несколькими .ino дайте главному файлу имя папки скетча.");
        var main=sketches[Math.Max(0,selected)].file;
        var extra=entries.Select(v=>v.file).Where(v=>!ReferenceEquals(v,main)).ToArray();
        if(main.Text.Length+extra.Sum(v=>v.Text.Length)>Budget)throw new Exception("Скетч превышает 800 000 символов.");
        return new{kind="ino",text=main.Text,name=main.Name,files=extra,token=""};
    }
}
