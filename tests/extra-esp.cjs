const path=require('node:path'),fs=require('node:fs'),cp=require('node:child_process'),esbuild=require('esbuild')
const work=path.resolve('..'),tests=path.join(work,'tests')
esbuild.buildSync({entryPoints:['tests/fixtures.ts'],bundle:true,format:'cjs',outfile:tests+'/extras.cjs'})
const data=require(tests+'/extras.cjs')
const cli=path.join(work,'runtime/cli/arduino-cli.exe'),config=process.env.PINLAB_CONFIG||path.join(process.env.LOCALAPPDATA,'PinLab/arduino-cli.yaml')
const dir=work+'/logs/check-extra'
fs.mkdirSync(dir,{recursive:true})
const done=fs.existsSync(dir+'/result.json')?JSON.parse(fs.readFileSync(dir+'/result.json','utf8')):{}
for(const chip of ['esp32c2','esp32c61']){
 const id=chip.slice(5)
 const sdk=path.join(process.env.LOCALAPPDATA,'PinLab/SDK/4.0.0',chip)
 const base=chip==='esp32c2'?60:80
 for(const [mode,freq] of [['qio',base],['dio',base],['qio',base/2],['dio',base/2]]){
  const key=chip+'-'+mode+freq,dirname='pin_test_'+id,sk=path.join(tests,dirname)
  const f='esp32:esp32:'+chip+':FlashMode='+mode+',FlashFreq='+freq
  const proj=data.fixture(['led'],id)
  const s=data.sketch(proj).replace('void setup() {','#include <WiFi.h>\n#include <WebServer.h>\nWebServer server(80);\nvoid setup() {\n  WiFi.mode(WIFI_STA);\n  server.on("/", [](){server.send(200, "text/plain", "OK");});\n  server.begin();').replace('void loop() {','void loop() {\n  server.handleClient();')
  if(done[key]?.ok&&done[key].code===s)continue
  fs.mkdirSync(sk,{recursive:true})
  fs.writeFileSync(sk+'/'+dirname+'.ino',s)
  const result=cp.spawnSync(cli,['--config-file',config,'--no-color','compile','--jobs','4','--fqbn',f,'--build-property','runtime.tools.'+chip+'-libs.path='+sdk,sk],{windowsHide:true,maxBuffer:40e6,timeout:480000,encoding:'utf8'})
  const msg=result.stdout+'\n'+result.stderr
  fs.writeFileSync(dir+'/'+key+'.log',msg)
  done[key]={fqbn:f,code:s,ok:result.status===0}
  fs.writeFileSync(dir+'/result.json',JSON.stringify(done,null,2))
  console.log(key,done[key].ok?msg.split('\n')[0]:msg.slice(-580))
  if(!done[key].ok)break
 }
}
if(Object.values(done).some(v=>!v.ok))process.exitCode=1
