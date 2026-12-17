const fs=require('node:fs'),path=require('node:path')
const dir=path.resolve(process.argv[2]||'../runtime/Notices')
fs.mkdirSync(dir,{recursive:true})
const p=require('../package-lock.json')
const text=[]
for(const [folder,meta] of Object.entries(p.packages)){
 if(!folder||meta.dev)continue
 const file=fs.readdirSync(folder).find(n=>/^licen[sc]e/i.test(n))
 if(!file)throw Error('Missing license in '+folder)
 text.push([folder.replace(/^node_modules\//,''),meta.version,meta.license].join('  ')+'\n'+meta.resolved+'\n\n'+fs.readFileSync(path.join(folder,file),'utf8').trim())
}
fs.writeFileSync(dir+'/UI-LICENCES.txt',text.join('\n\n-----------------------------\n\n')+'\n')
fs.writeFileSync(dir+'/COMPONENTS.txt',`PinLab · Third-party components

Arduino CLI 1.6.0 is a separate, unmodified executable distributed under the GNU GPL v3.
License in ../cli/LICENSE.txt
Binary https://github.com/arduino/arduino-cli/releases/download/v1.6.0/arduino-cli_1.6.0_Windows_64bit.zip
Archive SHA-256 2769B9B282CE597DB9679D8EC14D726D57004CA4205EF4D7A795BF36B6CDC9D8
Source https://github.com/arduino/arduino-cli/tree/v1.6.0
The PinLab source package also contains the upstream source archive and original build instructions.

WASI SDK 35.0 for Windows x86_64, selected unmodified compiler binaries, headers,
wasm32-wasip1 libraries and dependencies. See ../wasi/VERSION and the individual notices.
Binary https://github.com/WebAssembly/wasi-sdk/releases/download/wasi-sdk-35/wasi-sdk-35.0-x86_64-windows.tar.gz
Archive SHA-256 1b7b1a913800d15a033e70ec0d2ea5809023e683e08d0d57fd88c752545935ab
WASI SDK https://github.com/WebAssembly/wasi-sdk/tree/wasi-sdk-35
WASI libc https://github.com/WebAssembly/wasi-libc/tree/1b72a152edb3
LLVM https://github.com/llvm/llvm-project/tree/5b10d2d74929
libxml2 https://gitlab.gnome.org/GNOME/libxml2

Microsoft .NET 10 Windows Desktop runtime and Windows Forms, System.IO.Ports.
Microsoft Edge WebView2 SDK 1.0.4402.50 (runtime provided separately by Microsoft).
See Dotnet, Winforms and WebView2 license files, notices and third-party acknowledgments.
JavaScript libraries, icon sets and fonts are listed with license texts in UI-LICENCES.txt.

Arduino board cores, device-specific SDKs, tools and libraries installed separately
through Arduino CLI retain their own licenses in their installed package directories.
PinLab is an independent application. Project names, trademarks and board identifiers
belong to their respective owners.
`)
