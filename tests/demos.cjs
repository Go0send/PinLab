const {start}=require('./sim.cjs'),{pkg}=require('./compile.cjs'),assert=require('node:assert/strict')
async function demos(){
 let fail=0
 for(const e of pkg.examples){
  try{
   const p=e.make()
   const copy=pkg.parseProject(JSON.stringify(p))
   assert.equal(pkg.sketch(copy),pkg.sketch(p),'reopen changed code')
   const {c,step}=await start('ex_'+e.id,p,undefined,true)
   const f=await step(3)
   const vis=i=>f.visuals['m'+i]
   if(e.id==='night'){
    assert(vis(4).value&&vis(3).pixels.some(x=>x))
    c.update('m1',[90]);assert.equal((await step()).visuals.m4.value,0)
    c.update('m2',[1]);assert.equal((await step()).visuals.m4.value,1)
   }
   if(e.id==='divider')assert(f.text.includes('2.50')&&vis(3).value===2.5)
   if(e.id==='web'){
    c.input('GET /on\n','@http')
    const r=await step()
    assert.equal(r.http,'200 text/plain\nLED ON')
    assert.equal(r.visuals.m2.value,1)
   }
   if(p.web&&e.id!=='dualweb'){
    const req=async path=>{c.input(path+'\n','@http');return (await step()).http}
    const data=async()=>JSON.parse((await req('GET /data')).split('\n')[1])
    assert((await req('GET /')).includes('<title>PinLab</title>'))
    const init=await data()
    assert.equal(init.name,p.title);assert.equal(init.sensors.length,2)
    assert.equal(init.outputs[0][1],0)
    assert.equal(await req('POST /output/0/on'),'200 text/plain\nOK')
    assert.equal((await data()).outputs[0][1],1)
    assert.equal((await step()).visuals.m3.value,1)
    c.update('m1',[33,50]);assert(Math.abs(parseFloat((await data()).sensors[0][1])-33)<1)
    assert.equal(await req('POST /output/0/off'),'200 text/plain\nOK')
    assert.equal((await step()).visuals.m3.value,0)
   }
   if(e.id==='axes'){
    c.update('m1',[80,20,1]);const reading=await step(10)
    assert(reading.text.includes('axisX1:80  axisY1:20  pressed1:1'))
    assert.equal(reading.visuals.m3.angle,144)
   }
   if(e.id==='logic-light'){
    c.update('m2',[1]);c.update('m1',[32]);assert.equal((await step()).visuals.m3.value,1)
    c.update('m1',[42]);assert.equal((await step()).visuals.m3.value,1)
    c.update('m1',[55]);assert.equal((await step()).visuals.m3.value,0)
    c.update('m2',[0]);c.update('m1',[10]);assert.equal((await step()).visuals.m3.value,0)
   }
   if(e.id==='toggle'||e.id==='pulse'){
    c.update('m1',[1]);assert.equal((await step(7)).visuals.m2.value,1)
    c.update('m1',[0]);assert.equal((await step()).visuals.m2.value,1)
    if(e.id==='toggle')c.update('m1',[1])
    assert.equal((await step(130)).visuals.m2.value,0)
   }
   if(e.id==='four'){
    assert.deepEqual(vis(2).gpio,[0,0,0,0])
    c.update('m1',[1,0,1,0]);assert.deepEqual((await step(10)).visuals.m2.gpio,[1,0,1,0])
    c.update('m1',[0,0,0,0]);await step()
    c.update('m1',[1,1,0,0]);assert.deepEqual((await step(3)).visuals.m2.gpio,[0,1,1,0])
   }
   if(e.id==='dualweb'){
    c.input('POST /output/1/on\n','@http');await step()
    c.input('GET /data\n','@http');const r=await step()
    assert.deepEqual(r.visuals.m2.gpio,[0,1])
    const data=JSON.parse(r.http.split('\n')[1])
    assert.equal(data.sensors.length,3);assert.equal(data.outputs[1][1],1)
   }
   if(e.id==='tft'){
    assert.equal(vis(2).pw,160)
    assert.equal(vis(2).ph,128)
    assert(vis(2).bitmap.some(x=>x===0x4F17))
    c.update('m1',[91])
    const screen=(await step()).visuals.m2.bitmap
    assert(screen.some(x=>x===0xFAB2));assert(!screen.some(x=>x===0x4F17))
   }
   if(e.id==='sun'){
    assert.equal(vis(2).value,1)
    assert.equal((await step(42)).visuals.m2.value,0)
    assert.equal((await step(45)).visuals.m2.value,1)
   }
   if(e.id==='scan'){
    assert.match(f.text,/Devices: 3/)
    assert.match(f.text,/0x3[cC]/);assert.match(f.text,/0x40/);assert.match(f.text,/0x48/)
   }
   if(e.id==='files'){
    assert.equal(p.files.length,2)
    assert.equal(vis(2).value,0)
    c.update('m1',[1]);const mid=(await step(15)).visuals.m2.value
    assert(mid>0&&mid<1)
    assert.equal((await step(40)).visuals.m2.value,1)
    c.update('m1',[0]);assert.equal((await step(50)).visuals.m2.value,0)
   }
   if(e.id==='esp-bare'){
    assert(p.parts.some(k=>k.type==='supply')&&p.parts.some(k=>k.type==='ads'))
    c.update('m1',[90])
    assert((await step(10)).visuals.m2.angle>=159)
   }
   if(e.id==='test-servo'){
    assert(vis(2).angle<35)
    assert((await step(66)).visuals.m2.angle>142)
   }
   if(e.id==='matrix')assert(vis(2).segments.some(x=>x))
   if(e.id==='keys'){c.update('m1',[1]);assert.equal((await step()).visuals.m2.tone,262)}
   if(e.id==='dial')assert(vis(3).segments.some(x=>x)&&vis(2).angle>0)
   if(e.id==='clock')assert(vis(2).segments.some(x=>x))
   if(e.id==='serial'){c.input('1\n');assert.equal((await step()).visuals.m1.value,1)}
   if(e.id==='rainbow')assert(vis(1).pixels.some(x=>x))
   if(e.id==='weather')assert(vis(2).text[0].includes('23.5'))
   if(e.id==='garden')assert.equal(vis(2).value,1)
   console.log('OK',e.id)
  }catch(err){console.error('FAIL',e.id,err);fail++}
 }
 if(fail)process.exitCode=1
}
demos()
