import React,{useEffect,useMemo,useState} from 'react'
import {ArrowRight,Cpu,Check,ChevronDown,ChevronRight,Download,PanelTop,Package,LibraryBig,HardDrive,Search,Usb,RefreshCw,
  TriangleAlert,X,ArrowLeft,ArrowUpFromLine,Settings2,SquareCheck,BookOpen,Square,ScrollText,CircleAlert,CircleCheck,Info,PlugZap,Microchip} from 'lucide-react'
import {joinedSource} from '../models/files'
import {store as s} from '../store'
import {targetName,targetId,defaultMenu,fqbn,call,err,native,type Option,type Lib} from '../bridge'
import {BoardArt} from '../art/BoardArt'
import {boards,boardFor} from '../data/boards'
import {getLibrary,catalog} from '../data/catalog'
import {libraries} from '../models/generate'
import type {Board,Project} from '../models/schema'
import {Dialog,Busy,IconBtn} from './kit'
import {BuildLines} from './Console'
const families=[['esp32:esp32','ESP32','Серия ESP32 · Espressif Systems'],['esp8266:esp8266','ESP8266','NodeMCU, WeMos и другие ESP8266'],['arduino:avr','Arduino AVR','Классические Nano, Uno, Mega и другие AVR']]
const clean=(s:string)=>s.toLowerCase().replace(/[\s-_.]/g,'')
export function SearchBox({value,placeholder,change,focus=false}:{value:string;placeholder:string;change:(v:string)=>void;focus?:boolean}){
 return <div className="search"><Search size={16}/><input aria-label={placeholder} placeholder={placeholder} value={value} data-focus={focus?'':undefined} onChange={e=>change(e.target.value)}/>{value&&<button aria-label="Очистить" onClick={()=>change('')}><X size={15}/></button>}</div>
}
export const MiniBoard=React.memo(function MiniBoard({b}:{b:Board}){
 return <svg viewBox={`-6 -6 ${b.width+12} ${b.height+14}`} aria-hidden="true" className="mini-board"><BoardArt board={b}/></svg>
})
export function BoardSelect({value,change}:{value:string;change:(v:string)=>void}){
 return <select value={value} aria-label="Модель платы" onChange={e=>change(e.target.value)}>{boards.map(b=><option key={b.id} value={b.id}>{b.name}</option>)}</select>
}
function setHardwareTab(t:typeof s.hwTab){
 s.hwTab=t
 if(s.modal!=='hardware')s.show('hardware')
 else s.repaint()
}
function TargetList({q}:{q:string}){
 const options=s.info.boards.filter(t=>clean(t.name+' '+t.fqbn+' '+(t.chip||'')).includes(clean(q)))
 return !s.info.boards.length?<div className="empty small-empty">Чтобы добавить модели для прошивки, установите пакет плат.<button className="btn" onClick={()=>setHardwareTab('packages')}>К пакетам</button></div>:
  <div className="targets">{options.map(t=><button key={t.fqbn} className={targetId(s.p)===t.fqbn?'current':''} onClick={()=>s.setBoardTarget(t.fqbn,t.name)}>
   <Microchip size={17}/><span><b>{t.name}</b><small>{t.fqbn}</small></span>{targetId(s.p)===t.fqbn?<Check size={16}/>:<ChevronRight size={16}/>}
  </button>)}{!options.length&&<div className="empty small-empty">Плат с таким названием нет в установленных пакетах.</div>}</div>
}
export function BoardDialog({all=false}:{all?:boolean}){
 const [q,setQ]=useState(''),[raw,setRaw]=useState(all)
 const quick=boards.filter(b=>clean(b.name+b.chip+' '+b.note+' '+b.id).includes(clean(q)))
 return <Dialog wide title="Выбор платы" icon={<Cpu/>} subtitle={raw?'Выберите точную модель для сборки и прошивки. В симуляторе останется близкий профиль.':'Профиль определяет контакты схемы, АЦП и плату для прошивки.'}
  footer={<><button className="plain" onClick={()=>setHardwareTab('packages')}><Package/>Пакеты плат</button><span className="grow"/><button className="btn" onClick={()=>s.show(null)}>Закрыть</button></>}>
   <div className="picker-row">
    <div className="lib-mode"><button className={raw?'':'selected'} onClick={()=>setRaw(false)}>Симулятор · {boards.length}</button><button className={raw?'selected':''} onClick={()=>setRaw(true)}>Прошивка · {s.info.boards.length}</button></div>
    <SearchBox placeholder="Название или чип" change={setQ} value={q} focus/>
   </div>
   <div className="scroll dlg-body fixed-body">
    {raw?<TargetList q={q}/>:quick.length?<div className="boards-grid">{quick.map(b=><button key={b.id} className={'board-card '+(s.board.id===b.id&&!s.p.target?'current':'')} onClick={()=>s.setBoard(b.id)}>
     <MiniBoard b={b}/><span><b>{b.name}</b><small>{b.note}</small><em>{b.volts} В · {b.analog.length} вход. АЦП</em></span>
     {s.board.id===b.id&&!s.p.target&&<Check size={16}/>}
    </button>)}</div>:<div className="empty small-empty">Для этой модели нет отдельной схемы.<button className="btn" onClick={()=>setRaw(true)}>Поискать в платах для прошивки</button></div>}
   </div>
 </Dialog>
}
function required(p:Project){
 const libs=new Set(libraries(p))
 const family=boardFor(p.board).family
 const includes=Array.from(joinedSource(s.p,s.code).matchAll(/^\s*#\s*include\s*[<"]([^>"]+)[>"]/gm)).map(m=>m[1])
 const known:Record<string,string>={'Adafruit_GFX.h':'Adafruit GFX Library','Adafruit_Sensor.h':'Adafruit Unified Sensor','OneWire.h':'OneWire','FastLED.h':'FastLED','ESP32Servo.h':'ESP32Servo','NewPing.h':'NewPing','DHTesp.h':'DHT sensor library for ESPx','DHT.h':'DHT sensor library','ArduinoJson.h':'ArduinoJson','PubSubClient.h':'PubSubClient'}
 for(const header of includes){
  const m=catalog.find(c=>c.header===header)
  const name=known[header]||(m&&getLibrary(m,family))
  if(name)libs.add(name)
 }
 return [...libs]
}
function BoardSettings({choose}:{choose:()=>void}){
 const target=targetId(s.p)
 const [options,setOptions]=useState<Option[]>([]),[message,setMessage]=useState('')
 const core=target.split(':').slice(0,2).join(':')
 const platform=s.info.cores.find(c=>c.id===core)
 const extra=target.split(':')[2]
 const values={...defaultMenu(s.p),...s.p.options}
 const missing=required(s.p).filter(name=>!s.info.libs.some(l=>l.name.toLowerCase()===name.toLowerCase()))
 useEffect(()=>{
  let alive=true
  setOptions([]);setMessage('')
  if(native&&platform)call<Option[]>('options',{fqbn:target}).then(v=>{if(alive)setOptions(v)}).catch(e=>{if(alive)setMessage(err(e))})
  return ()=>{alive=false}
 },[target,platform?.version])
 return <div className="board-settings">
  <div className="actual-board">
   <MiniBoard b={s.board}/><div><h3>{targetName(s.p)}</h3><code>{target}</code>
   <small>{platform?platform.name+' · '+platform.version:'Нужен пакет '+core}</small></div>
   <button className="btn" onClick={choose}>Сменить <ChevronDown size={14}/></button>
  </div>
  {['esp32c2','esp32c61'].includes(extra)&&<div className="notice"><Info/>{s.info.extra?.includes(extra)?'Доступен локальный SDK для ESP32 4.0.0. Сборка прошла проверку. Работа на физической плате требует проверки.':'Нужен дополнительный SDK PinLab и пакет ESP32 4.0.0. Симулятор работает без них.'}</div>}
  {s.p.target&&<div className="notice"><Info/>Схема использует профиль {s.board.name}. Проверьте соответствие номеров выводов вашей плате.</div>}
  {!platform&&<div className="notice caution"><CircleAlert/>Для сборки нужен пакет плат.<button className="link" onClick={()=>setHardwareTab('packages')}>Установить</button></div>}
  {!!missing.length&&<div className="notice caution"><CircleAlert/><span>Проверьте библиотеки проекта · {missing.join(', ')}</span><button className="link" onClick={()=>setHardwareTab('libraries')}>Открыть</button></div>}
  <div className="port-row">
   <label>Порт платы</label>
   <select aria-label="COM-порт для прошивки" value={s.port} onChange={e=>{s.port=e.target.value;s.repaint()}}>
    <option value="">{s.info.ports.length?'Выберите порт…':'Нет доступных портов'}</option>
    {s.info.ports.map(port=><option key={port}>{port}</option>)}
   </select>
   <IconBtn tip="Обновить список портов" onClick={()=>s.ports()}><RefreshCw/></IconBtn>
  </div>
  <p className="subtle">Для проверки сборки порт не нужен. Для записи подключите плату по USB и выберите её COM-порт. Перед записью появится подтверждение.</p>
  {options.length>0&&<details className="opt-box" open={options.length<=2}>
   <summary><Settings2 size={16}/>Параметры платы <span className="count">{options.length}</span><ChevronDown size={15}/></summary>
   <div className="opt-grid">{options.map(o=><label key={o.key} title={o.label}>{o.label}
    <select value={values[o.key]??o.values[0]?.id} onChange={e=>s.changeOptions({...s.p.options,[o.key]:e.target.value})}>{o.values.map(v=><option key={v.id} value={v.id}>{v.label}</option>)}</select>
   </label>)}</div>
   <div className="row"><button className="link" onClick={()=>s.changeOptions({})}>Вернуть исходные параметры</button></div>
  </details>}
  {message&&<p className="bad">{message}</p>}
  {s.board.family==='avr'&&target.endsWith(':nano')&&<p className="subtle">Если на классической Nano установлен старый загрузчик, выберите ATmega328P (Old Bootloader).</p>}
 </div>
}
function IndexBtn(){
 return <button className="plain" disabled={!!s.busy} onClick={()=>s.hardware('index')}><RefreshCw size={15}/>Обновить каталоги</button>
}
function Platforms(){
 return <>
  <p className="subtle">Пакеты Arduino CLI содержат компиляторы и инструменты для физических плат. Установка требует интернета и может занять несколько гигабайт.</p>
  <div className="packages">{families.map(([id,name,text])=>{
   const c=s.info.cores.find(t=>t.id===id)
   return <div className="package" key={id}><Cpu/><div><b>{name}</b><small>{text}</small>
   {c&&<em><Check size={13}/> Установлен · {c.version}</em>}</div>
   <button className="btn small" disabled={!!s.busy} onClick={()=>s.hardware('core',id)}>{c?<RefreshCw size={14}/>:<Download size={15}/>}{c?'Обновить':'Установить'}</button></div>
  })}</div>
  <div className="row"><IndexBtn/><span className="grow"/><span className="muted">Arduino CLI {s.info.cli}</span></div>
 </>
}
function LibRow({name,info}:{name:string;info?:Lib}){
 const current=s.info.libs.find(l=>l.name.toLowerCase()===name.toLowerCase())
 const exists=current&&(!info?.version||current.version===info.version)
 return <div className="package lib-row">
  <LibraryBig/><div><b>{name}</b>{(current||info)&&<small>{(info||current)?.description}</small>}{current&&<em><Check size={13}/> {current.version}</em>}</div>
  {!exists&&<button className="btn small" disabled={!!s.busy} onClick={()=>s.hardware('installLib',name)}><Download size={14}/>{current?'Обновить':'Установить'}</button>}
 </div>
}
function Libraries(){
 const [q,setQ]=useState(''),[res,setRes]=useState<Lib[]>([]),[loading,setLoading]=useState(false),[error,setError]=useState('')
 const requiredLibs=required(s.p)
 useEffect(()=>{
  setError('');setRes([])
  if(q.trim().length<2){setLoading(false);return}
  setLoading(true)
  let live=true
  const tm=setTimeout(async()=>{
   try{const libs=await call<Lib[]>('findLib',{query:q.trim()});if(live)setRes(libs)}
   catch(e){if(live)setError(err(e))}
   finally{if(live)setLoading(false)}
  },220)
  return ()=>{live=false;clearTimeout(tm)}
 },[q,s.busy])
 return <>
  <div className="picker-row no-pad"><SearchBox placeholder="Поиск в каталоге Arduino" value={q} change={setQ}/><IndexBtn/></div>
  <p className="subtle">Здесь устанавливаются библиотеки для прошивки. Быстрая симуляция использует встроенные модели и часть методов Arduino.</p>
  {q.trim().length>=2?loading?<div className="empty small-empty"><Busy/>Поиск…</div>:error?<div className="notice caution">{error}</div>:res.length?<div className="packages">{res.map(l=><LibRow key={l.name} name={l.name} info={l}/>)}</div>:<div className="empty small-empty">Ничего не найдено</div>:<>
   <h4>По схеме и коду</h4>
   {requiredLibs.length?<div className="packages">{requiredLibs.map(name=><LibRow key={name} name={name}/>)}</div>:<p className="subtle">Нет известных внешних зависимостей. Ищите другие библиотеки по названию.</p>}
   <h4>Установлено · {s.info.libs.length}</h4>
   <div className="packages">{s.info.libs.map(l=><LibRow key={l.name} name={l.name}/>)}</div>
  </>}
 </>
}
export function HardwareDialog(){
 const [choose,setChoose]=useState(false),[q,setQ]=useState('')
 const tabs=[['board','Плата и порт',Usb],['packages','Пакеты плат',Package],['libraries','Библиотеки',LibraryBig]] as const
 const board=s.hwTab==='board'
 const hasPlatform=s.info.cores.some(c=>targetId(s.p).startsWith(c.id+':'))
 const busy=!!s.busy
 const footer=choose?<button className="btn" onClick={()=>setChoose(false)}><ArrowLeft/>Назад</button>:board?<><button className="plain" title="Открыть монитор последовательного порта" onClick={()=>{s.show(null);s.tab('device')}}><Usb/>Монитор COM</button><span className="grow"/>
   <button className="btn" title="Собрать и сохранить файлы прошивки в ZIP без записи на плату" disabled={!hasPlatform||busy} onClick={()=>s.hardware('firmware')}><Download/>Прошивка ZIP</button>
   <button className="btn" disabled={!hasPlatform||busy} onClick={()=>s.hardware('compile')}><SquareCheck/>Собрать</button>
   <button className="btn primary" title={s.port?'Собрать и записать на плату':'Сначала выберите порт'} disabled={!s.port||!hasPlatform||busy} onClick={()=>s.hardware('upload')}><ArrowUpFromLine/>Загрузить на плату</button></>:<>
    {busy?<button className="btn" onClick={()=>call('cancel').catch(()=>{})}><Square/>Отменить</button>:<button className="plain" onClick={()=>{s.show(null);s.tab('build')}}><ScrollText/>Журнал</button>}
    <span className="grow"/><button className="btn" onClick={()=>setHardwareTab('board')}>К плате<ArrowRight/></button></>
 return <Dialog title="Плата и прошивка" icon={<Usb/>} footer={footer}>
  <div className="bar dialog-tabs tabs">{tabs.map(([k,label,Icon])=><button key={k} className={'tab '+(s.hwTab===k?'selected':'')} onClick={()=>{setChoose(false);setHardwareTab(k)}}><Icon/>{label}</button>)}</div>
  <div className={'scroll dlg-body device-body '+(busy?'with-log':'')} key={s.hwTab}>
   {board?choose?<><SearchBox value={q} change={setQ} placeholder="Модель платы для прошивки"/><p className="subtle">Установленные модели · {s.info.boards.length}. Для других моделей симулятор сохранит близкий профиль.</p><div onClick={e=>{if((e.target as HTMLElement).closest('.targets button'))setChoose(false)}}><TargetList q={q}/></div></>:<BoardSettings choose={()=>setChoose(true)}/>:s.hwTab==='packages'?<Platforms/>:<Libraries/>}
  </div>
  {busy&&<div className="install-log"><div className="row"><Busy/>Выполняется операция…</div><BuildLines/></div>}
 </Dialog>
}
