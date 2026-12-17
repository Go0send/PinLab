/* Build a private Arduino SDK from the user's ESP-IDF project. Run in work/src after idf-project.ps1. */
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process')
const work=path.resolve('..')
const app=path.join(process.env.LOCALAPPDATA,'PinLab')
const rv=path.join(app,'data/packages/esp32/tools/esp-rv32/2512/bin')
const read=file=>fs.readFileSync(file,'utf8')
function put(file,data){fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,data)}
function copy(file,dest){fs.mkdirSync(path.dirname(dest),{recursive:true});fs.copyFileSync(file,dest)}
const tokens=s=>s.trim().split(/\s+/).filter(Boolean)
function response(s){return tokens(s).flatMap(k=>k[0]==='@'?tokens(read(k.slice(1).replaceAll('"',''))).map(t=>t.includes('nano.specs')?'--specs=nano.specs':t):[k])}
for(const chip of ['esp32c2','esp32c61']){
 if(process.argv[2]&&process.argv[2]!==chip)continue
 const src=path.join(work,chip),build=src+'/build',out=path.join(app,'SDK/4.0.0',chip),freq=chip==='esp32c2'?'60m':'80m',low=chip==='esp32c2'?'30m':'40m'
 const ninja=read(build+'/build.ninja')
 const config=(name)=>ninja.match(new RegExp('^  '+name+' = (.*)','m'))[1]
 const commands=JSON.parse(read(build+'/compile_commands.json'))
 const getCompile=s=>{const args=response(commands.find(c=>c.file.endsWith('arduino-lib-builder-'+s)).command);return args.slice(1,args.indexOf('-o'))}
 const gcc=getCompile('gcc.c')
 const makeFlags=(name,args)=>put(out+'/flags/'+name,args.join(' ')+' ')
 const strip=path.join(rv,'riscv32-esp-elf-strip.exe')
 function archive(f,to){if(!fs.existsSync(to)||process.argv.includes('--rebuild')){copy(f,to);try{cp.execFileSync(strip,['-g',to],{windowsHide:true})}catch(e){copy(f,to);console.warn('strip',e.message)}}}
 const options=['-Wno-error=uninitialized','-Wno-error=maybe-uninitialized','-Wno-missing-field-initializers','-Wno-error=array-bounds','-Wno-write-strings']
 const compilerFlags=a=>a.filter(k=>!/^-([DI]|O|Wall$|Werror=all$|Wextra$|mfix-esp32-psram-cache|fmacro-prefix-map|fdiagnostics-color|fdebug-prefix-map)/.test(k)).concat(options)
 makeFlags('defines',gcc.filter(k=>k.startsWith('-D')&&!k.startsWith('-DARDUINO')&&k!=='-DESP32=ESP32'))
 makeFlags('c_flags',compilerFlags(gcc))
 makeFlags('cpp_flags',compilerFlags(getCompile('cpp.cpp')))
 makeFlags('S_flags',compilerFlags(getCompile('as.S')))
 const incs=[],seen=new Set(),pending=[]
 const short=x=>x.replaceAll('\\','/')
 const routes=new Set()
 function add(f,dest){
  const key=path.resolve(dest)
  if(seen.has(key)||!fs.existsSync(f))return
  seen.add(key)
  copy(f,key);pending.push([f,key])
 }
 function headers(file,folder){
  const full=path.resolve(file)
  if(routes.has(full))return
  routes.add(full)
  for(const entry of fs.readdirSync(file,{withFileTypes:true})){
   const f=path.join(file,entry.name),to=path.join(folder,entry.name)
   if(entry.isDirectory()&&!['.git','test_apps','examples'].includes(entry.name))headers(f,to)
   if(entry.isFile()&&/\.(h|hpp|hh|inl|inc|def|tpp)$/i.test(f))add(f,to)
  }
 }
 for(const v of gcc.filter(x=>x.startsWith('-I'))){
  const x=v.slice(2)
  const rel=short(path.resolve(build,x)).match(/\/(?:components|managed_components|build)\/(.+)$/)?.[1]
  if(!rel||rel==='config'||rel.startsWith('arduino/'))continue
  if(!fs.existsSync(x))continue
  headers(x,path.join(out,'include',rel))
  incs.push('-iwithprefixbefore',rel)
 }
 for(let i=0;i<pending.length;i++){
  const [f,d]=pending[i]
  for(const m of read(f).matchAll(/^\s*#\s*include\s*["<]([.][.\/][^">]+)[">]/gm)){
   const from=path.join(path.dirname(f),m[1]),to=path.join(path.dirname(d),m[1])
   if(!path.resolve(to).startsWith(path.resolve(out,'include')+path.sep))continue
   if(fs.existsSync(from)&&fs.statSync(from).isFile())add(from,to)
   else{
    const root=short(f).match(/^(.*?\/(?:components|managed_components)\/[^/]+)/)?.[1]
    if(!root)continue
    const here=path.join(root,m[1].replace(/^(\.\.\/)+/,''))
    if(fs.existsSync(here)&&fs.statSync(here).isFile())add(here,to)
   }
  }
 }
 makeFlags('includes',incs)
 const libs=[],flags=gcc.filter(v=>v.startsWith('-march=')||v.startsWith('-mtune=')||v.startsWith('-mabi=')),scripts=[],dirs=[]
 const all=response(config('LINK_FLAGS')+' '+config('LINK_LIBRARIES')+' '+config('LINK_PATH'))
 const visited=new Set()
 for(let i=0;i<all.length;i++){
  const arg=all[i]
  if(arg==='-T'){scripts.push(arg,all[++i]);continue}
  if(arg==='-u'){flags.push(arg,all[++i]);continue}
  if(arg.startsWith('-L')){dirs.push(path.resolve(build,arg.slice(2)||all[++i]));continue}
  if(arg.startsWith('-l')){libs.push(arg);continue}
  if(arg.startsWith('-')){if(!/^-Wl,--(Map=|start-group|end-group)/.test(arg))flags.push(arg);continue}
  if(!arg.endsWith('.a')){console.warn('unrecognized',arg);continue}
  const name=path.basename(arg).replace(/^lib(.*)\.a$/,'$1'),from=path.resolve(build,arg)
  if(['main','arduino'].includes(name)||visited.has(from)||fs.statSync(from).size<=8)continue
  let key=name
  for(let n=2;libs.includes('-l'+key);n++)key=name+'_'+n
  visited.add(from)
  libs.push('-l'+key)
  archive(from,path.join(out,key==='spi_flash'?'qio_qspi':'lib','lib'+key+'.a'))
 }
 for(const dir of dirs){
  for(const name of fs.readdirSync(dir))if(name.endsWith('.ld')){
   const f=path.join(dir,name)
   put(out+'/ld/'+name,read(f).replaceAll(work,'$WORK').replaceAll(short(work),'$WORK'))
  }
 }
 for(const n of scripts)if(n!=='-T'&&!fs.existsSync(out+'/ld/'+n))throw Error('Missing ld '+n)
 makeFlags('ld_scripts',scripts)
 makeFlags('ld_flags',flags)
 makeFlags('ld_libs',libs)
 copy(src+'/sdkconfig',out+'/sdkconfig')
 put(out+'/versions.txt','ESP-IDF v6.1.1\nArduino-ESP32 4.0.0\nBuilder 1088015c61d6a2e24c1e32e1d88640ec95e4507e\nLocal PinLab SDK\n')
 copy(src+'/dependencies.lock',out+'/dependencies.lock')
 const idfMacros='\n#define CONFIG_ARDUINO_IDF_COMMIT "051e4c4eb20"\n#define CONFIG_ARDUINO_IDF_BRANCH "v6.1.1"\n'
 for(const mode of ['qio','dio']){
  for(const fr of [freq,low]){
   const b=mode==='qio'&&fr===freq?build:src+'/b_'+mode+'_'+fr
   if(fs.existsSync(b+'/bootloader/bootloader.elf'))copy(b+'/bootloader/bootloader.elf',out+'/bin/bootloader_'+mode+'_'+fr+'.elf')
   if(fr===freq&&fs.existsSync(b+'/config/sdkconfig.h')){
    put(out+'/'+mode+'_qspi/include/sdkconfig.h',read(b+'/config/sdkconfig.h')+idfMacros)
    const spi=b+'/esp-idf/spi_flash/libspi_flash.a'
    if(mode==='dio'&&fs.existsSync(spi))archive(spi,out+'/dio_qspi/libspi_flash.a')
   }
  }
 }
 console.log(chip,seen.size,'headers',libs.length,'libs',scripts.length/2,'scripts',fs.readdirSync(out+'/bin'))
}
