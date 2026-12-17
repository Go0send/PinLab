const {compile,pkg,tests}=require('./compile.cjs'),fs=require('node:fs'),path=require('node:path')
const assert=require('node:assert/strict')
require('esbuild').buildSync({entryPoints:['tests/virtual.ts'],bundle:true,format:'cjs',outfile:tests+'/virtual.cjs'})
const {Circuit,makeVM}=require(tests+'/virtual.cjs')
async function start(name,p,code,check=false){
 const board=pkg.boardFor(p.board),net=pkg.analyze(p)
 if(check&&net.problems.some(r=>r.level==='error'))throw Error(JSON.stringify(net.problems))
 assert(compile(name,p,code))
 const bin=fs.readFileSync(tests+'/wasm/'+name+'/test.wasm')
 const c=new Circuit(board,net.links)
 let ticks=0
 const v=await makeVM(bin,c,async ms=>{c.now+=ms+c.micros;c.micros=0;if(++ticks>5000)throw Error('No yield')})
 await v.init();await v.setup()
 return {c,step:async(n=1)=>{while(n--){ticks=0;await v.loop();c.now+=Math.max(c.micros,1);c.micros=0;c.loops++}return c.frame()}}
}
async function basic(){
 let num=0,fail=0
 for(const m of pkg.catalog){
  const n=m.id
  try{
   const p=pkg.fixture([n],n==='rfid'?'nano':'esp32')
   const {c,step}=await start(n,p)
   const part=p.parts[0],id=part.id
   if(m.driver==='uart')c.input('abc',id)
   if(['switch','button','logic','encoder','keypad','ir','rfid'].includes(m.driver))c.update(id,m.fields.map((v,i)=>i===0?1:1))
   let a=await step(),r=a.visuals[id]
   if(['dht','ds18','sonar','analog','joy','i2c','rtc','logic','switch','button','encoder','hx','rfid','ir','spi'].includes(m.driver)){
    assert(a.text?.length>0,'empty serial')
    assert(!/nan|inf/i.test(a.text),'undefined: '+a.text)
    if(['logic','switch','button'].includes(m.driver))assert(a.text.includes(':1'),a.text)
    if(m.driver==='sonar')assert(a.text.includes('34.00'),a.text)
    if(m.driver==='encoder')assert(a.text.includes('position1:1'),a.text)
   }
   if(m.driver==='keypad')assert(a.text.includes('1'))
   if(m.driver==='uart')assert(a.text.includes('abc'))
   if(m.driver==='oled'||m.driver==='pixel')assert(r?.pixels?.some(x=>x),'no pixels')
   if(['tm','matrix','shift','ledbar','segment'].includes(m.driver))assert(r?.segments?.some(x=>x),'no segments')
   if(m.driver==='tft'){assert(r?.bitmap?.length===r.pw*r.ph);assert(r.bitmap.some(v=>v===65535),'no white pixels')}
   if(m.driver==='lcd')assert(r?.text[0]?.includes('PinLab'))
   if(m.driver==='rgb')assert(r?.rgb.some(x=>x))
   if(['pwm','digital','pump','motor','led'].includes(m.driver)){
    const idle=['relay','fan','pump','motor'].includes(n)
    assert(idle?r.value===0:r?.value>0,'wrong output '+JSON.stringify(r))
   }
   if(m.driver==='multi')assert.equal(r?.gpio?.length,m.gpio.length)
   if(m.driver==='tone')assert(r.tone>0)
   if(m.driver==='servo')assert(r.value===150)
   if(m.driver==='stepper')assert.equal(r.angle,0)
   if(m.driver==='resistor'||m.driver==='probe')assert(!c.links[0].power||c.links[0].driver==='resistor')
   num++
  }catch(e){fail++;console.error('FAIL',n,e.message)}
 }
 console.log('Mock time, individual models',num,fail)
 if(fail)process.exitCode=1
}
async function interactive(){
 const p=pkg.fixture(['button','led'],'nano')
 const {c,step}=await start('click',p,undefined,true)
 const [btn,led]=p.parts
 assert.equal((await step()).visuals[led.id].value,0)
 c.update(btn.id,[1]);assert.equal((await step()).visuals[led.id].value,1)
 c.update(btn.id,[0]);assert.equal((await step()).visuals[led.id].value,0)
 const q=pkg.fixture(['pot','servo','oled'],'nodemcu')
 const x=await start('dial',q,undefined,true)
 x.c.update(q.parts[0].id,[100])
 let r=await x.step(5)
 assert(r.visuals[q.parts[1].id].angle>170)
 assert(r.visuals[q.parts[2].id].pixels?.some(y=>y))
 const echo=pkg.fixture(['led'],'esp32')
 const z=await start('serial',echo,'void setup(){ Serial.begin(9600); } void loop(){ if (Serial.available()) {String inp = Serial.readStringUntil(10); Serial.println(String("Ответ ")+inp);} delay(5); }')
 z.c.input('Привет\n')
 assert((await z.step()).text.includes('Ответ Привет'))
 console.log('OK: button, servo, OLED, UTF-8 serial')
}
module.exports={start}
if(require.main===module)(async()=>{await basic();await interactive()})().catch(e=>{console.error(e);process.exitCode=1})
