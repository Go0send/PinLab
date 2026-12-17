const {open,sleep,dir}=require('./window.cjs')
const fs=require('node:fs'),path=require('node:path'),esbuild=require('esbuild'),assert=require('node:assert/strict')
esbuild.buildSync({entryPoints:['tests/fixtures.ts'],bundle:true,format:'cjs',outfile:dir+'/data.cjs'})
const {examples}=require(dir+'/data.cjs')
async function test(){
 const {page:p,browser,errs,resize,check,snap,close}=await open()
 const l=v=>p.locator(v),hit=async v=>{await l(v).first().click()},button=v=>p.getByRole('button',{name:v,exact:true}).first(),btn=v=>button(v).click(),key=v=>p.keyboard.press(v)
 const result={}
 const run=async()=>{await hit('.run');await p.waitForSelector('.phase.running',{timeout:40000})}
 async function log(v){
  await p.waitForFunction(text=>document.querySelector('.rows')?.textContent.includes(text),v,{timeout:3500})
 }
 async function drag(sel,x,y,xx,yy){
  const r=await l(sel).first().boundingBox();await p.mouse.move(r.x+x*r.width,r.y+y*r.height);await p.mouse.down();await p.mouse.move(r.x+xx*r.width,r.y+yy*r.height,{steps:10});await p.mouse.up()
 }
 try{
 await key('Escape')
 await resize(1440,840)
 for(const ex of examples){
  const name=ex.name
  if(process.argv[2]&&!process.argv.slice(2).includes(ex.id))continue
  try{
   await hit('.examples-trigger')
   await l('.example').filter({has:l('b').getByText(name,{exact:true})}).or(l('.example').filter({has:p.getByText(name,{exact:true})})).first().click()
   await p.waitForFunction(t=>document.querySelector('.project-button span')?.innerText===t,name)
   const expected=ex.make()
   assert.equal(await l('.canvas [data-part]').count(),expected.parts.length+1)
   assert.equal(await l('.canvas [data-wire]').count(),expected.wires.length)
   await run()
   await sleep(350)
   if(ex.id==='night'){
    await log('led:100')
    await drag('[data-slider=m1]',.3,.5,.88,.5);await log('led:0')
    const r=await l('[data-part=m2]').boundingBox();await p.mouse.move(r.x+r.width*.47,r.y+r.height*.40);await p.mouse.down();await sleep(295);assert.match(await l('.rows .log-row').last().innerText(),/led:100/);await p.mouse.up();await sleep(295);assert.match(await l('.rows .log-row').last().innerText(),/led:0/)
    await btn('График');assert.ok(await l('.plot polyline').count()>=2);await snap('desktop-plot')
    await btn('Пины');assert.ok(await l('.signal').count()>=3)
    await key('F5');await p.waitForSelector('.phase.paused');await key('F10');await p.waitForSelector('.phase.paused')
    await btn('Монитор');await key('F5');await p.waitForSelector('.phase.running')
   }
   if(ex.id==='web'){
    await l('.http-head .btn').filter({hasText:'/on'}).click({timeout:4000})
    await log('200')
    await snap('desktop-web')
   }
   if(expected.web){
    const sw=l('.web-action').first()
    await sw.waitFor({timeout:8000});assert.equal(await sw.getAttribute('aria-pressed'),'false')
    await sw.click()
    await p.waitForSelector('.web-action.on',{timeout:5000})
    assert.equal(await l('.web-value').count(),ex.id==='dualweb'?5:3)
    await snap('desktop-'+ex.id)
    await sw.click();await p.waitForFunction(()=>document.querySelector('.web-action')?.getAttribute('aria-pressed')==='false')
    await btn('Запросы');await l('.http-head .btn').filter({hasText:'/data'}).click();await log('200')
    await l('.http-head .btn').filter({hasText:'Панель'}).click()
   }
   if(ex.id==='serial'){
    await l('.terminal-input input').fill('1');await btn('Отправить');await sleep(300)
    await btn('Пины');await p.waitForFunction(()=>document.querySelector('.signals')?.innerText.includes('HIGH'))
    await btn('Монитор');await l('.terminal-input input').fill('0');await btn('Отправить');await sleep(260);await btn('Пины');await p.waitForFunction(()=>document.querySelector('.signals')?.innerText.includes('LOW'))
   }
   if(['weather','dial','drive','divider','rainbow','traffic','keys','matrix'].includes(ex.id)){await snap('desktop-'+ex.id)}
   assert.ok(await l('.phase.running').isVisible())
   await hit('.stop');await p.waitForSelector('.phase.idle')
   result[ex.id]={ok:true,board:ex.board,name,parts:expected.parts.length}
   console.log('OK',name)
  }catch(e){await p.mouse.up().catch(()=>{});console.error('FAIL',name,e.message.slice(0,350));await check();await snap('fail-'+ex.id);result[ex.id]={ok:false,error:e.message.slice(0,550)};await key('Escape');if(await l('.phase.running,.phase.building,.phase.paused').count())await hit('.stop')}
  fs.writeFileSync(dir+'/examples-result.json',JSON.stringify({result,errs},null,2))
 }
 }finally{await resize(0);await close()}
 if(errs.length||Object.values(result).some(x=>!x.ok))process.exitCode=1
}
test().catch(e=>{console.error(e);process.exit(1)})
