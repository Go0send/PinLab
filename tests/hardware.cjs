const path=require('node:path'),fs=require('node:fs'),cp=require('node:child_process'),esbuild=require('esbuild')
const work=path.resolve('..'),tests=path.join(work,'tests')
esbuild.buildSync({entryPoints:['tests/fixtures.ts'],bundle:true,format:'cjs',outfile:tests+'/fixtures.cjs'})
const pack=require(tests+'/fixtures.cjs')
const cli=path.join(work,'runtime/cli/arduino-cli.exe'),config=process.env.PINLAB_CONFIG||path.join(process.env.LOCALAPPDATA,'PinLab/arduino-cli.yaml')
const kind=process.argv[2]||'avr', log=work+'/logs/check-'+kind
fs.mkdirSync(log,{recursive:true})
const done=fs.existsSync(log+'/result.json')?JSON.parse(fs.readFileSync(log+'/result.json')):{}
const list=kind==='x32'||kind==='x66'?pack.catalog.map(x=>pack.fixture([x.id],kind==='x32'?'esp32':'nodemcu')).filter(p=>{const n=pack.analyze(p);return n.links.every(l=>l.power)||['res','meter'].includes(p.parts[0].type)}):kind==='avr'?pack.catalog.map(x=>pack.fixture([x.id],'nano')):kind==='esp'?pack.catalog.filter(x=>['led','ssd','dht22','mpu','oled','servo','strip','motor','rfid','hc05','keypad','rtc','encoder','matrix','tm','ds18','sonar','pixel','lcd','ir','pot'].includes(x.id)).map(x=>pack.fixture([x.id])):kind==='e6'?pack.catalog.filter(x=>['servo','pot','lcd','bme','oled','dht11','strip','button','hc05','sonar','ir'].includes(x.id)).map(x=>pack.fixture([x.id],'nodemcu')):kind==='all'?pack.boards.map(b=>pack.fixture(['led'],b.id)):pack.examples.map(e=>e.make())
const run=(file,args,opt)=>new Promise(resolve=>cp.execFile(file,args,{windowsHide:true,maxBuffer:40e6,timeout:360000,...opt},(error,stdout,stderr)=>resolve({status:error?.code||0,stdout,stderr})))
async function main(){
for(const proj of list){
 const b=pack.boardFor(proj.board),name=kind==='all'?b.id:kind==='demos'?proj.title:proj.parts[0].type
 if(process.argv[3]&&!process.argv.slice(3).includes(name))continue
 const src=pack.sketch(proj),hash=require('node:crypto').createHash('sha1').update(src+b.fqbn+(proj.files?JSON.stringify(proj.files):'')).digest('hex')
 const occupied=pack.analyze(proj).problems.filter(p=>p.level==='error'||p.level==='warning')
 if(occupied.length)console.log('net',name,occupied)
 if(done[name]?.hash===hash&&done[name]?.ok)continue
 if(kind==='x32'||kind==='x66'){const file=work+'/logs/check-'+(kind==='x32'?'esp':'e6')+'/result.json';const prev=fs.existsSync(file)?JSON.parse(fs.readFileSync(file)):{};if(prev[name]?.hash===hash&&prev[name]?.ok){done[name]=prev[name];fs.writeFileSync(log+'/result.json',JSON.stringify(done,null,2));continue}}
 const project='test_'+kind+(proj.files?'_files':'')
 const sk=path.join(tests,project)
 fs.mkdirSync(sk,{recursive:true})
 for(const f of proj.files||[])fs.writeFileSync(sk+'/'+f.name,f.text)
 fs.writeFileSync(sk+'/'+project+'.ino',src)
 fs.writeFileSync(log+'/'+name+'.ino',src)
 const start=Date.now(),args=['--config-file',config,'compile','--jobs','3','--fqbn',b.fqbn,sk]
 if(['c2','c61'].includes(b.id)){const chip='esp32'+b.id;const sdk=path.join(process.env.LOCALAPPDATA,'PinLab/SDK/4.0.0',chip);args.splice(-1,0,'--build-property','runtime.tools.'+chip+'-libs.path='+sdk)}
 const out=await run(cli,args)
 const ok=out.status===0
 const msg=out.stdout+'\n'+out.stderr
 fs.writeFileSync(log+'/'+name+'.log',msg)
 const sec=Number(((Date.now()-start)/1000).toFixed(2))
 done[name]={ok,hash,sec,board:b.id}
 fs.writeFileSync(log+'/result.json',JSON.stringify(done,null,2))
 console.log(ok?'OK':'ERROR',name,sec,ok?msg.split('\n')[0]:msg.slice(-950))
}}
main().catch(e=>{console.error(e);process.exitCode=1})
