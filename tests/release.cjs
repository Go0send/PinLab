// Release build smoke test, isolated WebView profile and local test instance only.
const {open,sleep,dir,end}=require('./window.cjs')
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const profile='reltest-'+Date.now()
const choice={profile,release:true,exe:process.argv[2]||'../publish/PinLab.exe'}
async function test(){
 const {page:p,browser,errs,resize,check,snap,close}=await open(true,choice)
 const l=v=>p.locator(v),hit=async v=>{await l(v).first().click()},button=v=>p.getByRole('button',{name:v,exact:true}).first(),btn=v=>button(v).click(),key=v=>p.keyboard.press(v)
 const run=async()=>{await key('F5');await p.waitForSelector('.phase.running',{timeout:35000})}
 const stop=async()=>{await key('Shift+F5');await p.waitForSelector('.phase.idle')}
 const until=async (v,text,timeout=9000)=>p.waitForFunction(([s,t])=>document.querySelector(s)?.textContent.includes(t),[v,text],{timeout})
 const dismiss=async()=>{if(await l('.toast .icon').count())await hit('.toast .icon')}
 const example=async name=>{await hit('.examples-trigger');await l('.example').filter({has:p.getByText(name,{exact:true})}).first().click();await dismiss()}
 try{
  await p.waitForSelector('.phase.running',{timeout:50000})
  await until('.rows','led:100')
  console.log('OK automatic first project, modules',await l('.library .tile').count())
  assert.equal(await l('.library .tile').count(),120)
  await sleep(900);await snap('release-main')
  await stop()
  await example('Два условия');await run();await btn('Логика');await btn('График');await sleep(2100);await snap('release-logic');await stop()
  await example('Скетч из трёх файлов');await run();await until('.rows','light:0')
  await hit('.hardware-btn');await p.waitForSelector('.board-settings')
  assert(await button('Загрузить на плату').isDisabled())
  await sleep(650);await snap('release-board')
  await btn('Собрать');await until('.rows','Скетч для платы собран.',200000)
  console.log('OK release real CLI and virtual multi-file sketch')
  await stop()
  await example('Два канала по Wi-Fi');await run()
  const b=l('.web-action').nth(1)
  await b.waitFor({timeout:18000});await b.click()
  await p.waitForSelector('.web-action.on')
  await stop()
  console.log('OK release web controls')
  await example('Цветной индикатор');await run();await until('.rows','knob:',16000);await sleep(380);await snap('release-tft');await stop()
  await example('Скетч из трёх файлов')
  assert.deepEqual(errs,[])
  await hit('.cm-content');await key('Control+End');await p.keyboard.insertText('\n// Закрытие окна 5729')
 }catch(e){await check();await snap('release-fail');throw e}
 finally{await close();end()}
 const x=await open(true,choice)
 try{
  await x.page.waitForFunction(()=>document.querySelector('.project-button span')?.innerText==='Скетч из трёх файлов')
  await x.page.waitForFunction(()=>document.querySelector('.cm-content')?.innerText.includes('Закрытие окна 5729'))
  assert.equal(await x.page.locator('.source-tabs button').count(),3)
  assert.equal(await x.page.locator('.phase.idle').count(),1)
  await x.page.keyboard.press('F5')
  await x.page.waitForSelector('.phase.running',{timeout:20000})
  assert.deepEqual(x.errs,[])
  console.log('OK immediate close and restored file without autorun')
 }catch(e){await x.check();await x.snap('release-reopen-fail');throw e}
 finally{await x.close();end()}
}
test().catch(e=>{console.error(e);process.exit(1)})
