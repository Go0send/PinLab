import {useSyncExternalStore} from 'react'
import {Project,Part,Signal,SignalMap,Model,Point,Rule,Flag,Net,uid} from './models/schema'
import {empty,setup,arrange,addPart,changeBoard,deleteItem,patchPart,assignPin,parseProject} from './models/project'
import {examples,example} from './data/examples'
import {boards,boardFor} from './data/boards'
import {byId,model} from './data/catalog'
import {analyze,autoConnect,rewireAll,connect} from './models/net'
import {webEnabled,makeNetwork} from './models/dashboard'
import {sketch,generate,syncRules,libraries} from './models/generate'
import {call,event,err,readPref,savePref,Inventory,FileData,writeFile,Result,fqbn,targetName,targetId,defaultMenu,native} from './bridge'
import {Session,avrSupported} from './session'
import {errors,prepare} from './sim/compiler'
import {activeFiles,validateFiles,renameInclude} from './models/files'
export type Panel='code'|'logic'|'pins'
export type Bottom='monitor'|'plot'|'issues'|'build'|'http'|'device'|'signals'
export type Modal='examples'|'new'|'boards'|'hardware'|'help'|'settings'|'custom'|'name'|'recent'|'confirm'|'guide'|'wiring'|'builder'|'files'|null
type EditOpts={struct?:boolean;group?:string;track?:boolean;fit?:boolean;manual?:boolean;silent?:boolean}
type Saved={token:string;name:string}
type Prefs={theme:'light'|'dark';font:number;labels:boolean;auto:boolean;grid:boolean;wrap:boolean;scale:number;snapping:boolean;timestamps:boolean;consoleHeight:number;left:number;right:number;defaultBoard:string}
type History={time:number;p:Project;file?:Saved}
type Intent={title:string;text:string;accept:string;action:()=>void}
const defaults:Prefs={theme:'dark',font:14,labels:true,auto:true,grid:true,wrap:false,scale:1,snapping:false,timestamps:true,consoleHeight:196,left:254,right:514,defaultBoard:'esp32'}
export class Studio{
 revision=0
 listeners=new Set<()=>void>()
 sim=new Session()
 p:Project
 net:Net
 code:string
 prefs:Prefs={...defaults,...readPref('settings',{})}
 favorites:string[]=readPref('favorites',[])
 template?:Model
 customs:Model[]=readPref('custom',[])
 recent:History[]=readPref('recent',[])
 isNew=false
 selection=''
 tabName=''
 panel:Panel='code'
 bottom:Bottom='monitor'
 modal:Modal=null
 intent?:Intent
 port=''
 connected=''
 baud=115200
 ending='\n'
 info:Inventory={boards:[],cores:[],libs:[],ports:[],version:'1.0.0',cli:'1.6.0'}
 busy=''
 hwTab:'board'|'packages'|'libraries'='board'
 panelBefore:'code'|'logic'='code'
 tool:'move'|'hand'|'wire'='move'
 from=''
 fit=1
 dirty=false
 file?:Saved
 saved=''
 rightHidden=false
 leftHidden=false
 minimized=false
 maximized=false
 consoleMax=false
 focusCode?:{line:number;key:number}
 toast?:{text:string;bad:boolean;action?:()=>void;label?:string}
 noticeTimer=0
 onlyCode=false
 exported=()=>{}
 revealPart=(id:string)=>{}
 viewEpoch=0
 ready=false
 disabledAuto=false
 private history:Project[]=[]
 private future:Project[]=[]
 private lastEdit=0
 private group=''
 private persistTimer=0
 private prevFrame=0
 private didInit=false
 private prevBoard=''
 private isChecking=false
 private noticeId=0
 constructor(){
  const initial=readPref<any>('draft',null)
  try{if(!initial)throw 0;this.p=parseProject(JSON.stringify(initial.p));this.dirty=true}
  catch{this.p=example('night');this.isNew=true}
  this.net=analyze(this.p);this.code=sketch(this.p,this.net)
  if(this.p.mode==='rules')this.panel=this.panelBefore='logic'
  if(this.p.mode==='rules'?webEnabled(this.p):this.p.code.includes('WebServer'))this.bottom='http'
  this.sim.notify=this.repaint
  this.sim.onError=(text)=>{this.bottom='issues';this.minimized=false;this.say(text,true)}
  event<string>('build',s=>this.sim.appendBuild(s))
  event<string>('serial',s=>this.sim.receive(s,true))
  event<string>('serialError',s=>{this.say(s,true);this.closePort()})
  event('disconnected',()=>{this.connected='';this.repaint()})
  window.addEventListener('beforeunload',()=>this.persist())
  window.addEventListener('pinlab-save',this.persist)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)this.persist()})
 }
 subscribe=(f:()=>void)=>{this.listeners.add(f);return ()=>{this.listeners.delete(f)}}
 snapshot=()=>this.revision
 repaint=()=>{this.revision++;this.listeners.forEach(f=>f())}
 get tabs(){return activeFiles(this.p)}
 get document(){return this.tabs?.find(f=>f.name===this.tabName)?.text??this.code}
 get board(){return boardFor(this.p.board)}
 get part(){return this.p.parts.find(p=>p.id===this.selection)}
 get selectedWire(){return this.p.wires.find(w=>w.id===this.selection)}
 get problems(){return [...this.net.problems,...this.sim.faults]}
 get canUndo(){return this.history.length>0}
 get canRedo(){return this.future.length>0}
 get checking(){return this.isChecking}
 get currentExample(){return examples.find(e=>e.name===this.p.title)}
 async init(){
  if(this.didInit)return
  this.didInit=true
  await this.refresh()
  if(native){
   try{
    const file=await call<FileData|null>('initial')
    if(file){this.fromFile(file);this.isNew=false}
   }catch(e){this.say(err(e),true)}
  }
  this.ready=true;this.repaint()
  if(this.isNew&&native&&this.p.title===examples[0].name&&!this.dirty&&!this.sim.active)this.run()
 }
 async refresh(){if(!native)return;try{this.info=await call<Inventory>('info');this.repaint()}catch(e){this.say(err(e),true)}}
 async ports(){try{this.info.ports=await call<string[]>('ports');if(!this.info.ports.includes(this.port))this.port='';this.repaint()}catch(e){this.say(err(e),true)}}
 pref<K extends keyof Prefs>(k:K,v:Prefs[K]){
  this.prefs={...this.prefs,[k]:v};savePref('settings',this.prefs)
  if(k==='theme')call('theme',{theme:v}).catch(()=>{})
  this.repaint()
 }
 favorite(type:string){this.favorites=this.favorites.includes(type)?this.favorites.filter(t=>t!==type):[...this.favorites,type];savePref('favorites',this.favorites);this.repaint()}
 persist=()=>{
  clearTimeout(this.persistTimer)
  if(!savePref('draft',{p:this.p,time:Date.now()}))this.say('Хранилище заполнено. Сохраните проект в файл.',true)
 }
 checkpoint(){
  this.recent=[{p:this.p,time:Date.now()},...this.recent.filter(x=>x.p.title!==this.p.title)].slice(0,12)
  while(this.recent.length>1&&!savePref('recent',this.recent))this.recent.pop()
  savePref('recent',this.recent)
 }
 change(next:Project,opts:EditOpts={}){
  if(next===this.p)return
  const now=Date.now()
  if(opts.track!==false){
   if(!opts.group||this.group!==opts.group||now-this.lastEdit>850){this.history.push(this.p);if(this.history.length>90)this.history.shift()}
   this.future=[];this.lastEdit=now;this.group=opts.group||''
  }
  const old=this.p
  this.p=next
  this.dirty=true
  if(opts.struct&&this.sim.active){this.sim.finish(false);if(!opts.silent)this.say('Схема изменилась. Запустите симуляцию заново.')}
  if(opts.struct||next.parts!==old.parts||next.wires!==old.wires||next.board!==old.board||next.web!==old.web||next.rules!==old.rules||next.mode!==old.mode||next.code!==old.code&&/WiFi\b/.test(next.code)!==/WiFi\b/.test(old.code))this.net=analyze(next)
  if(opts.fit)this.fit++
  const code=sketch(next,this.net)
  if(code!==this.code||opts.struct||activeFiles(next)!==activeFiles(old)){this.sim.faults=[];if(this.sim.active)this.sim.changed=code!==this.sim.source||activeFiles(next)!==this.sim.activeTabs}
  if(this.tabName&&!activeFiles(next)?.some(v=>v.name===this.tabName))this.tabName=''
  this.code=code
  if(this.sim.mode==='avr'&&!avrSupported(next))this.sim.mode='wasm'
  if(this.selection&&!this.part&&!this.selectedWire&&this.selection!=='b')this.selection=''
  clearTimeout(this.persistTimer);this.persistTimer=window.setTimeout(this.persist,250)
  this.repaint()
 }
 undo(redo=false){
  const next=(redo?this.future:this.history).pop();if(!next)return
  ;(redo?this.history:this.future).push(this.p)
  this.group='';this.from=''
  const struct=next.board!==this.p.board||next.parts!==this.p.parts||next.wires!==this.p.wires
  this.change(next,{struct,fit:next.board!==this.p.board,track:false,silent:true})
 }
 setProject(p:Project,file?:Saved){
  this.checkpoint()
  this.sim.finish(false);this.sim.faults=[];this.sim.stream.set([]);this.sim.samples.set([]);this.sim.http.set([]);this.sim.pinSamples.set([]);this.sim.heldPlot=undefined;this.sim.plotSource='sim'
  this.file=file;this.tabName='';this.selection='';this.from='';this.tool='move';this.history=[];this.future=[]
  this.panel=p.mode==='rules'?'logic':'code';this.panelBefore=this.panel;this.bottom=(p.mode==='rules'?webEnabled(p):p.code.includes('WebServer'))?'http':'monitor';this.minimized=false
  this.modal=null;this.isNew=false;this.fit++;this.viewEpoch++;this.maximized=false;this.rightHidden=false
  this.change(p,{struct:true,track:false});this.dirty=!file
  this.persist();this.repaint()
 }
 create(board:string,name:string){this.pref('defaultBoard',board);this.setProject(empty(board,name.trim()||'Новый проект'));this.panel='logic';this.repaint()}
 openExample(id:string){const ex=examples.find(e=>e.id===id);if(!ex)return;const p=ex.make();if(p.web)p.web=makeNetwork();this.setProject(p);this.say(ex.description)}
 setPanel(panel:Panel){
  if(panel!=='pins')this.panelBefore=panel
  this.panel=panel;this.rightHidden=false;this.repaint()
 }
 select(id:string,inspect=true){
  this.selection=id
  if(id&&inspect)this.setPanel('pins')
  else if(!id&&this.panel==='pins')this.setPanel(this.panelBefore)
  else this.repaint()
 }
 tab(bot:Bottom){this.bottom=bot;this.minimized=false;this.repaint()}
 builder(m?:Model){this.template=m;this.show('builder')}
 show(name:Modal){
  this.modal=name;this.from='';if(name)this.toast=undefined
  if(name==='hardware'||name==='boards')this.refresh()
  this.repaint()
 }
 ask(title:string,text:string,accept:string,action:()=>void){this.intent={title,text,accept,action};this.show('confirm')}
 say(text:string,bad=false,label?:string,action?:()=>void){
  this.toast={text:text.slice(0,300),bad,label,action}
  clearTimeout(this.noticeTimer);this.noticeTimer=window.setTimeout(()=>{this.toast=undefined;this.repaint()},bad?6300:4700);this.repaint()
 }
 setBoard(id:string){
  if(this.p.board===id&&!this.p.target){this.show(null);return}
  const go=()=>{
   const before=this.p.board
   this.change(changeBoard(this.p,id),{struct:true,fit:true,silent:true});this.show(null)
   this.pref('defaultBoard',id)
   if(this.p.mode==='code'&&before!==id)this.say('Провода подобраны для новой платы. Проверьте номера выводов в своём коде.',false,'Выводы',()=>this.setPanel('pins'))
  }
  if(id!==this.p.board&&this.p.parts.length)this.ask('Сменить плату?','Контакты будут подобраны заново. Ручной код сохранится. Изменение можно отменить.','Сменить плату',go)
  else go()
 }
 setBoardTarget(fqbn:string,name:string){
  if(targetId(this.p)===fqbn){this.hwTab='board';this.show('hardware');return}
  const sim=this.board
  const family=fqbn.split(':')[0]
  const matched=boards.find(b=>(b.fqbn===fqbn||b.fqbn.split(':').slice(0,3).join(':')===fqbn)&&!b.id.endsWith('-old'))
  const fallback=family==='arduino'?'nano':family==='esp8266'?'nodemcu':'esp32'
  const chip=this.info.boards.find(b=>b.fqbn===fqbn)?.chip||''
  const near=({esp32:'devkitc',esp32c3:'c3kit',esp32s3:'s3',esp32s2:'s2',esp32c2:'c2',esp32c6:'c6',esp32c5:'c5',esp32h2:'h2',esp32p4:'p4',esp32s31:'s31',esp32c61:'c61',atmega2560:'mega',atmega328p:'nano'} as Record<string,string>)[chip]
  const id=matched?.id||near||((sim.family==='avr'?'arduino':sim.family)===family?sim.id:fallback)
  const apply=()=>{
   let p=changeBoard(this.p,id)
   if(!matched||matched.fqbn!==fqbn)p={...p,target:fqbn,targetName:name}
   this.change(p,{struct:id!==sim.id,fit:id!==sim.id})
   this.hwTab='board';this.show('hardware')
   if(id!==sim.id&&p.mode==='code')this.say('Сверьте номера выводов в коде с новой платой.')
  }
  if(id!==sim.id&&this.p.parts.length)this.ask('Подобрать контакты заново?','Для симуляции будет использован профиль «'+boardFor(id).name+'». Для сборки выбрана плата «'+name+'». Сверьте выводы с документацией своей модели.','Сменить плату',apply)
  else apply()
 }
 changeOptions(values:Record<string,string>){this.change({...this.p,options:values})}
 patch(id:string,fields:Partial<Part>,struct=false,group?:string){this.change(patchPart(this.p,id,fields),{struct,group})}
 signal(id:string,index:number,w:Signal|undefined){
  const c=this.p.parts.find(c=>c.id===id);if(!c)return
  const map:SignalMap={...c.signals}
  if(w)map[index]=w;else delete map[index]
  const signals=Object.keys(map).length?map:undefined,values=c.values.slice()
  if(!w)values[index]=this.sim.frame.inputs?.[id]?.[index]??values[index]
  this.sim.update(id,values,signals)
  this.change(patchPart(this.p,id,{signals,values}),{group:'signal-'+id+'-'+index})
 }
 values(id:string,values:number[],manual?:number){
  const part=this.p.parts.find(c=>c.id===id);if(!part)return
  const other:SignalMap={...part.signals}
  if(manual!==undefined)delete other[manual]
  const signals=manual!==undefined&&Object.keys(other).length?other:undefined
  if(part.values.every((v,i)=>v===values[i])&&(!part.signals||manual!==undefined&&!part.signals[manual]))return
  this.sim.update(id,values,signals)
  this.change(patchPart(this.p,id,{values,signals}),{group:'values-'+id,track:false})
 }
 value(id:string,index:number,v:number){
  const c=this.p.parts.find(c=>c.id===id);if(!c)return
  const f=model(c).fields[index];if(!f||!Number.isFinite(v))return
  const values=c.values.slice()
  values[index]=+Math.max(f.min,Math.min(f.max,Math.round((v-f.min)/f.step)*f.step+f.min)).toFixed(5)
  this.values(id,values,index)
 }
 add(type:string,point?:Point,custom?:Model){
  if(this.p.parts.length>145){this.say('Достигнут предел размера схемы.',true);return}
  const out=addPart(this.p,type,point,this.prefs.auto,custom)
  const c=out.parts[this.p.parts.length],extras=out.parts.slice(this.p.parts.length+1)
  this.change(out,{struct:true,fit:!point,silent:true})
  this.from='';this.select(c.id)
  if(extras.length)this.say('В схему добавлено дополнительное оборудование · '+extras.map(v=>v.name).join(', ')+'. Проверьте план подключения.')
  else if(this.p.mode==='code')this.say('Модуль добавлен. Ручной скетч сохранён.',false,'Логика',()=>this.setPanel('logic'))
  else if(!this.net.links.find(l=>l.id===c.id)?.power)this.say('Выберите свободные выводы в свойствах модуля.',false,'Подключения',()=>this.select(c.id))
 }
 remove(id=this.selection){
  if(!id||id==='b')return
  this.change(deleteItem(this.p,id),{struct:true});this.from='';this.select('')
 }
 duplicate(){
  const part=this.part;if(!part)return
  this.add(part.type,undefined,part.custom)
  if(this.part)this.patch(this.part.id,{color:part.color,signals:part.signals,values:[...part.values],activeLow:part.activeLow,count:part.count})
 }
 rotate(){if(this.part)this.patch(this.part.id,{rotation:(this.part.rotation+90)%360})}
 autoWire(all=false){
  const next=rewireAll(this.p,all)
  this.change(next,{struct:true,fit:next.parts.length!==this.p.parts.length,silent:true})
  this.say(this.net.problems.some(r=>r.level!=='info')?'Проверьте свободные выводы и предупреждения.':'Соединения подобраны.',false,'Проверка',()=>this.tab('issues'))
 }
 wirePart(id:string){this.change(autoConnect(this.p,id),{struct:true,silent:true})}
 pin(key:string){
  if(!this.from){this.from=key;this.repaint();return}
  const a=this.from;this.from=''
  if(a!==key){const p=connect(this.p,a,key);this.change(p,{struct:true});if(this.net.problems.some(f=>f.level==='error'))this.tab('issues')}
  this.repaint()
 }
 assign(id:string,k:string,board:string){this.change(assignPin(this.p,id,k,board),{struct:true})}
 arrange(){this.change(arrange(this.p),{fit:true})}
 rule(id:string,patch:Partial<Rule>){this.change({...this.p,rules:this.p.rules.map(r=>r.id===id?{...r,...patch}:r)},{group:'rule-'+id})}
 chooseTab(name=''){
  this.tabName=this.tabs?.some(f=>f.name===name)?name:''
  this.group=''
  this.setPanel('code')
 }
 updateTabs(files:NonNullable<Project['files']>,open:string,rename=''){
  const code=rename?renameInclude(this.code,rename,open):this.code
  if(rename)files=files.map(v=>({...v,text:renameInclude(v.text,rename,open)}))
  this.change({...this.p,files:validateFiles(files,code),mode:'code',code})
  this.chooseTab(open);this.show(null)
 }
 edit(code:string){
  if(this.document===code)return
  if(this.tabName){
   const files=this.tabs?.map(f=>f.name===this.tabName?{...f,text:code}:f)
   this.change({...this.p,files},{group:'file-'+this.tabName})
  }else this.change({...this.p,code,mode:'code'},{group:'code'})
 }
 activateRules(){
  const activate=()=>{this.change(syncRules({...this.p,mode:'rules',code:this.code}));this.setPanel('logic')}
  if(this.p.mode==='code'&&this.code!==generate(this.p,this.net)&&this.code.trim()){
   this.ask('Включить конструктор?','Он создаст скетч по схеме и правилам. Текущий ручной код останется в резервной копии этого проекта.','Создать код',activate)
  }else activate()
 }
 manual(){
  this.change({...this.p,mode:'code',code:this.code})
  this.setPanel('code')
 }
 recoverCode(){this.change({...this.p,mode:'code'});this.setPanel('code')}
 line(n:number,name=''){this.chooseTab(name);this.focusCode={line:n,key:Date.now()};this.repaint()}
 run(){
  if(this.busy&&this.sim.mode==='avr'){this.say('Дождитесь завершения сборки.',true);return}
  if(this.sim.phase==='building')return
  if(this.p.mode==='rules'&&webEnabled(this.p)&&!['plot','signals'].includes(this.bottom))this.tab('http')
  else if(['issues','build','device'].includes(this.bottom))this.tab('monitor')
  this.sim.run(this.p,this.code,this.net);this.repaint()
 }
 play(){if(this.sim.running&&!this.sim.changed)this.sim.pause();else this.run()}
 async verify(){
  if(this.isChecking||this.sim.phase==='building')return
  const original=this.code,tabs=this.tabs,board=this.board
  this.isChecking=true;this.sim.faults=[];this.repaint()
  try{
   const r=await call<Result>('wasm',prepare(board,original,tabs))
   if(this.code!==original||this.tabs!==tabs||this.board!==board)return
   if(r.ok){this.say('Скетч готов к запуску в симуляторе.');return}
   this.sim.faults=errors(r.log);this.sim.record(r.log,'error');this.tab('issues')
  }catch(e){this.say(err(e),true)}
  finally{this.isChecking=false;this.repaint()}
 }
 async save(as=false){
  try{
   validateFiles(this.p.files,this.p.code)
   const data=JSON.stringify(this.p,null,2)
   if(new Blob([data]).size>4_000_000)throw Error('Размер проекта превышает 4 МБ. Удалите часть записей или сократите скетч.')
   const file=await writeFile('pinlab',this.p.title,data,as?undefined:this.file?.token)
   if(file){this.file=file;this.dirty=false;this.persist();this.checkpoint();this.say('Сохранено · '+file.name)}
  }catch(e){this.say(err(e),true)}
 }
 async exportCode(){
  try{
   const file=this.tabs?.length?await call('save',{kind:'source',name:this.p.title,code:this.code,files:this.tabs}):await writeFile('ino',this.p.title,this.code)
   if(file)this.say('Скетч сохранён · '+file.name)
  }catch(e){this.say(err(e),true)}
 }
 fromFile(file:FileData){
  if(file.kind==='ino'){
   const name=file.name.replace(/\.ino$/i,'')
   if(file.text.length>800000||file.text.includes('\0'))throw Error('Проверьте скетч. Допустимо до 800 000 символов.')
   this.setProject({...empty(this.p.board,name),mode:'code',code:file.text,files:validateFiles(file.files,file.text)})
   this.say('Импортирован скетч. Выберите плату и добавьте модули для симуляции.')
  }else this.setProject(parseProject(file.text),file)
 }
 async open(){try{const file=await call<FileData|null>('open');if(file)this.fromFile(file)}catch(e){this.say(err(e),true)}}
 async hardware(mode:'compile'|'firmware'|'upload'|'core'|'installLib'|'index',value=''){
  if(this.busy||this.sim.mode==='avr'&&this.sim.phase==='building'){this.say('Уже выполняется сборка.',true);return}
  const isBuild=mode==='upload'||mode==='compile'||mode==='firmware'
  const snapshot=this.p,code=this.code,port=this.port,target=fqbn(snapshot)
  const unchanged=()=>target===fqbn(this.p)&&code===this.code&&activeFiles(snapshot)===this.tabs
  if(mode==='upload'&&!this.port){this.say('Выберите COM-порт платы.',true);return}
  if(isBuild&&this.net.problems.some(f=>f.level==='error')&&this.p.mode==='rules'){this.show(null);this.tab('issues');return}
  this.busy=mode
  this.sim.clearBuild()
  if(isBuild){this.show(null);this.tab('build');this.sim.appendBuild('Подготовка · '+targetName(this.p)+' · '+fqbn(this.p))}
  this.repaint()
  try{
   if(mode==='upload'&&this.connected===this.port)await this.closePort()
   const r=await call<Result|null>(mode,{value,port,fqbn:target,code,files:activeFiles(snapshot)})
   if(!r){this.sim.appendBuild('Запись отменена.');return}
   if(!r.ok){
    if(isBuild&&unchanged())this.sim.faults=errors(r.log)
    this.say('Операция не завершена. Подробности в журнале.',true,'Журнал',()=>{this.show(null);this.tab('build')})
   }else{
    if(isBuild&&unchanged())this.sim.faults=[]
    if(mode==='firmware'){
     if(!r.bytes)throw Error('Сборка не вернула файлы прошивки.')
     const file=await writeFile('zip',snapshot.title+' — '+targetName(snapshot),r.bytes)
     const label=file?'Прошивка сохранена · '+file.name:'Сохранение прошивки отменено.'
     this.sim.appendBuild(label);this.say(label);return
    }
    if(isBuild&&!unchanged())this.sim.appendBuild('Собран предыдущий вариант · '+snapshot.title+' · '+targetName(snapshot))
    const label=mode==='upload'?'Скетч записан на плату.':mode==='compile'?'Скетч для платы собран.':mode==='index'?'Каталоги обновлены.':'Установка завершена.'
    this.sim.appendBuild(label);this.say(label)
    if(!isBuild)await this.refresh()
   }
  }catch(e){this.sim.appendBuild(err(e));this.say(err(e),true)}
  finally{this.busy='';this.repaint()}
 }
 async openPort(){
  try{
   if(!this.port)throw Error('Выберите порт подключённой платы.')
   this.sim.beginPort()
   await call('openSerial',{port:this.port,baud:this.baud})
   this.connected=this.port;this.sim.selectPlot('device');this.sim.record('Открыт '+this.connected+' · '+this.baud,'system',this.sim.monitor);this.repaint()
  }catch(e){this.say(err(e),true)}
 }
 async closePort(){
  try{await call('closeSerial');this.connected='';this.repaint()}catch(e){this.say(err(e),true)}
 }
 async serial(text:string,device=false){
  const value=text+this.ending
  if(device){try{await call('writeSerial',{value});this.sim.record(text,'in',this.sim.monitor)}catch(e){this.say(err(e),true)}}
  else this.sim.send(value)
 }
}
export const store=new Studio()
export const useStudio=()=>{useSyncExternalStore(store.subscribe,store.snapshot);return store}
