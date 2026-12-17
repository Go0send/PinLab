const {chromium}=require('playwright-core')
const child=require('node:child_process'),path=require('node:path'),fs=require('node:fs')
const dir=path.resolve('..','uitests')
fs.mkdirSync(dir,{recursive:true})
const port=+(process.env.TEST_APP_PORT||41786)
const host='http://127.0.0.1:'+port
const sleep=ms=>new Promise(r=>setTimeout(r,ms))
async function open(launch=false,choice={}){
 const t=Date.now()
 const debug=choice.release!==true
 const binary=path.resolve(choice.exe||'native/bin/Debug/net10.0-windows/win-x64/PinLab.exe')
 if(launch){
  const extra=debug?{PINLAB_RUNTIME:path.resolve('../runtime'),PINLAB_DEBUG_PORT:String(port),PINLAB_EDITOR:path.resolve(dir,choice.profile||'profile')}:
   {WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS:'--remote-debugging-port='+port+' --remote-debugging-address=127.0.0.1',WEBVIEW2_USER_DATA_FOLDER:path.resolve(dir,choice.profile||'releaseProfile')}
  const p=child.spawn(binary,choice.args||[],{windowsHide:true,env:{...process.env,...extra,...choice.env},detached:true,stdio:'ignore'})
  p.unref()
  fs.writeFileSync(dir+'/app-pid-'+port+'.json',JSON.stringify({binary,pid:p.pid}))
 }
 let ready=false
 while(Date.now()-t<45000){
  try{const r=await fetch(host+'/json/list');const pages=await r.json();if(pages.some(x=>x.url?.startsWith('https://pinlab.local/'))){ready=true;break}}catch{}
  await sleep(250)
 }
 if(!ready)throw Error('Local PinLab test page unavailable')
 const browser=await chromium.connectOverCDP(host)
 let page
 for(let i=0;i<60&&!page;i++){
  page=browser.contexts().flatMap(c=>c.pages()).find(x=>x.url().startsWith('https://pinlab.local/'))
  if(!page)await sleep(100)
 }
 if(!page)throw Error('PinLab not found')
 page.setDefaultTimeout(7500)
 const errs=[]
 page.on('pageerror',e=>{errs.push(e.message);console.log('Page error',e.message)})
 page.on('console',e=>{if(['warning','error'].includes(e.type())){errs.push(e.text());console.log(e.type(),e.text().slice(0,350))}})
 page.on('response',x=>{if(x.status()>=400)console.log(x.status(),x.url())})
 const cdp=await page.context().newCDPSession(page)
 const resize=async(w,h)=>{if(!w)await cdp.send('Emulation.clearDeviceMetricsOverride');else await cdp.send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:false});await sleep(420)}
 const snap=async(name)=>{await page.evaluate(()=>document.fonts.ready);await sleep(140);await page.screenshot({path:dir+'/'+name+'.png',timeout:15000})}
 const check=async()=>console.log(await page.evaluate(()=>({w:innerWidth,h:innerHeight,url:location.href,root:!!document.querySelector('.desktop'),phase:document.querySelector('.phase')?.innerText,notice:document.querySelector('.toast')?.innerText,serial:document.querySelector('.rows')?.innerText.slice(-200),issue:document.querySelector('.issues')?.innerText,errors:document.body.innerText.slice(0,155),jspi:typeof WebAssembly.Suspending,webView:!!window.chrome?.webview})))
 const close=async()=>{await browser.close()}
 return {browser,page,cdp,errs,resize,snap,check,close,sleep,dir}
}
function end(){
 const {binary,pid}=JSON.parse(fs.readFileSync(dir+'/app-pid-'+port+'.json','utf8'))
 const cmd='$app=Get-Process -Id '+Number(pid)+' -ErrorAction SilentlyContinue; if($app -and $app.Path -eq $env:PINLAB_TEST_BINARY){$app.CloseMainWindow();$app.WaitForExit(9000)}'
 child.execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-Command',cmd],{env:{...process.env,PINLAB_TEST_BINARY:binary},windowsHide:true,stdio:'inherit'})
}
module.exports={open,end,sleep,dir}
if(!module.parent)(async()=>{
 if(process.argv[2]==='close')return end()
 const {page,check,snap,close}=await open(process.argv[2]==='go')
 if(process.argv[2]==='reload')await page.reload()
 await sleep(2300);await check();await snap(process.argv[3]||'first');await close()
})().catch(e=>{console.error(e);process.exit(1)})
