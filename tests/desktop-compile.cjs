const {open,sleep,dir}=require('./window.cjs')
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
async function test(){
 const {page:p,browser,errs,resize,check,snap,close}=await open()
 const l=v=>p.locator(v),hit=async v=>{await l(v).first().click()},button=v=>p.getByRole('button',{name:v,exact:true}).first(),btn=v=>button(v).click(),key=v=>p.keyboard.press(v)
 const result={},archive=!!process.env.TEST_FIRMWARE
 const ids=process.argv.slice(2)
 if(!ids.length)ids.push('nano','nano-old','esp32','nodemcu','c2','c61')
 try{
 for(const id of ids){
  const t=Date.now()
  try{
   if(id!=='current'){
    await key('Control+n')
    await l('.project-form input').fill('Контроль '+id)
    await l('.project-form select').selectOption(id)
    await hit('.dlg-foot .primary');await btn('Добавить Кнопка');await btn('Добавить Светодиод')
   }
   await hit('.hardware-btn')
   await l('.board-settings').waitFor()
   await sleep(500)
   const board=await l('.actual-board').first().innerText()
   const upload=button('Загрузить на плату')
   assert(await upload.isDisabled())
   await snap('build-board-'+id)
   await btn(archive?'Прошивка ZIP':'Собрать');await l('.dialog').waitFor({state:'hidden',timeout:15000})
   await p.waitForFunction(()=>!document.querySelector('.hardware-btn')?.innerText.includes('Сборка'),undefined,{timeout:420000})
   const logs=await l('.rows').innerText()
   fs.writeFileSync(dir+'/build-'+id+'.log',logs)
   if(archive){
    assert(logs.includes('Прошивка сохранена'),logs.slice(-640))
    const {unzipSync}=require('fflate'),crypto=require('node:crypto')
    const data=unzipSync(fs.readFileSync(dir+'/files/export.zip'))
    const text=Buffer.from(data['board.txt']).toString('utf8')
    assert(text.includes('FQBN '))
    const files=Object.keys(data).filter(k=>k!=='board.txt')
    assert(files.some(k=>k.endsWith(id.startsWith('nano')?'.hex':'.bin')))
    for(const k of files){
     assert(/\.(eep|hex|bin|uf2)$/.test(k))
     const digest=crypto.createHash('sha256').update(data[k]).digest('hex').toUpperCase()
     assert(text.includes(digest+'  '+k))
    }
    fs.writeFileSync(dir+'/firmware-'+id+'.txt',text)
    console.log(files.join(' '))
   }else assert(logs.includes('Скетч для платы собран.'),logs.slice(-640))
   const time=(Date.now()-t)/1000
   console.log('OK',id,time,board.split('\n')[0])
   result[id]={ok:true,time,board}
  }catch(e){console.error('FAIL',id,e.message.slice(0,800));await snap('build-fail-'+id);result[id]={ok:false,error:e.message.slice(0,850)};await key('Escape')}
  fs.writeFileSync(dir+(archive?'/firmware-result.json':'/hardware-result.json'),JSON.stringify({result,errs},null,2))
 }
 }finally{await close()}
 if(errs.length||Object.values(result).some(x=>!x.ok))process.exitCode=1
}
test().catch(e=>{console.error(e);process.exit(1)})
