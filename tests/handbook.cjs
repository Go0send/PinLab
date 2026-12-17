const {chromium}=require('playwright-core'),assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url'),path=require('node:path')
const {pkg}=require('./compile.cjs'),fs=require('node:fs')
const guide=path.resolve(process.argv[2]||'../../outputs/Руководство.html')
async function test(){
 const browser=await chromium.launch({channel:'msedge',headless:true})
 const ctx=await browser.newContext({locale:'ru-RU',acceptDownloads:true,viewport:{width:1366,height:840}})
 const tab=await ctx.newPage(),errors=[]
 tab.setDefaultTimeout(5000)
 tab.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
 tab.on('console',e=>{if(e.type()==='error')console.error(e.text().slice(0,200))})
 try{
  await tab.goto(pathToFileURL(guide).href)
  const l=q=>tab.locator(q)
  assert.equal(await l('main section').count(),12)
  assert.equal(await l('#parts tbody tr').count(),120)
  assert.equal(await l('#examples tbody tr').count(),37)
  assert.equal(await l('#boards tbody tr').count(),27)
  for(const name of ['parts','examples','boards','wifi','start'])await tab.evaluate(n=>document.getElementById(n).scrollIntoView(),name)
  await tab.evaluate(()=>Promise.all(Array.from(document.querySelectorAll('main img')).map(i=>i.decode())))
  assert(await tab.evaluate(()=>Array.from(document.querySelectorAll('main img')).every(q=>q.naturalWidth>0)))
  await tab.screenshot({path:'../uitests/handbook.png'})
  await l('.capture').first().click();assert(await l('#zoom').isVisible())
  await tab.keyboard.press('Escape')
  await l('#parts input').fill('dht22');assert.equal(await l('#parts tbody tr:visible').count(),1)
  await l('#parts input').fill('');assert.equal(await l('#parts tbody tr:visible').count(),120)
  await l('#parts select').selectOption({label:'Связь'});assert(await l('#parts tbody tr:visible').count()>0)
  const buttons=l('[data-show]')
  for(let i=0;i<37;i++){
   await tab.waitForTimeout(420)
   console.log('Open',i+1)
   const [file]=await Promise.all([tab.waitForEvent('download'),buttons.nth(i).click()])
   const raw=fs.readFileSync(await file.path(),'utf8')
   const p=pkg.parseProject(raw)
   assert.equal(p.title,pkg.examples[i].name)
   assert.equal(file.suggestedFilename(),p.title+'.pinlab')
   if(p.web)assert(p.web.password.length===16&&p.web.password!=='Change-Example')
   await file.delete()
  }
  console.log('OK search, images, 37 downloaded projects parsed')
  for(const width of [360,820,1440]){
   await tab.setViewportSize({width,height:780})
   const w=await tab.evaluate(()=>document.documentElement.scrollWidth)
   assert(w<=width,'layout '+width+' actual '+w)
  }
  assert.deepEqual(errors,[]);console.log('OK mobile, laptop and desktop sizes')
 }finally{await browser.close()}
}
test().catch(e=>{console.error(e);process.exit(1)})
