// Connect an isolated preview of the embedded HTML to the actual virtual ESP.
const {chromium}=require('playwright-core')
const {start}=require('./sim.cjs'),{pkg}=require('./compile.cjs')
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path')
const dir=path.resolve('..','uitests')
fs.mkdirSync(dir,{recursive:true})
async function run(){
 const browser=await chromium.launch({channel:'msedge',headless:true})
 try{
  for(const id of ['panel','dualweb','climate-web']){
   const p=pkg.example(id)
   const {c,step}=await start('ex_'+id,p,undefined,true)
   await step(2)
   const ctx=await browser.newContext({viewport:{width:360,height:740},isMobile:true,hasTouch:true,locale:'ru-RU',serviceWorkers:'block'})
   const tab=await ctx.newPage(),errors=[],commands=[]
   tab.on('pageerror',e=>errors.push(String(e.message)))
   let queue=Promise.resolve()
   await ctx.route('**/*',route=>{
    const req=route.request(),url=new URL(req.url())
    if(url.origin!=='http://pinlab.test'||url.pathname==='/favicon.ico')return route.abort()
    queue=queue.then(async()=>{
     const command=req.method()+' '+url.pathname
     commands.push(command)
     c.input(command+'\n','@http')
     const r=(await step()).http
     const pos=r.indexOf('\n'),head=r.slice(0,pos)
     const status=Number(head.slice(0,3)),contentType=head.slice(4).split(';')[0]
     const body=r.slice(pos+1)
     await route.fulfill({status,contentType:contentType+';charset=UTF-8',body})
    }).catch(e=>{errors.push(e.message);return route.abort().catch(()=>{})})
    return queue
   })
   tab.setDefaultTimeout(7500)
   await tab.goto('http://pinlab.test/')
   await tab.locator('article').first().waitFor()
   assert.equal(await tab.locator('#name').innerText(),p.title)
   const buttons=tab.locator('#outputs button')
   assert.equal(await buttons.count(),id==='dualweb'?2:1)
   assert.equal(await tab.locator('section article').count(),id==='dualweb'?3:2)
   assert(await tab.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
   for(let i=await buttons.count()-1;i>=0;i--){
    await buttons.nth(i).tap()
    await tab.waitForFunction(i=>document.querySelectorAll('button')[i].classList.contains('on'),i)
    assert(commands.includes('POST /output/'+i+'/on'))
    if(i===0)await tab.screenshot({path:dir+'/phone-'+id+'.png'})
    const target=p.rules.filter(x=>x.when==='remote')[i].target
    const visual=(await step()).visuals[target]
    assert.equal(id==='dualweb'?visual.gpio[i]:visual.value,1)
    await buttons.nth(i).tap()
    await tab.waitForFunction(i=>!document.querySelectorAll('button')[i].classList.contains('on'),i)
    assert(commands.includes('POST /output/'+i+'/off'))
    const off=(await step()).visuals[target]
    assert.equal(id==='dualweb'?off.gpio[i]:off.value,0)
   }
   if(id==='panel'){
    c.update('m1',[76])
    await tab.waitForFunction(()=>document.querySelector('section article b').innerText.includes('76'))
   }
   assert.deepEqual(errors,[])
   console.log('OK',id,'GET+POST',commands.length)
   await ctx.close()
  }
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
