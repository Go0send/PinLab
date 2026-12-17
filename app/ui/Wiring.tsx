import React,{useState} from 'react'
import {ArrowRight,Cable,CheckCircle2,Download,PackageOpen,TriangleAlert,ChevronRight,ClipboardList} from 'lucide-react'
import {store as s} from '../store'
import {assembly} from '../models/wiring'
import {writeFile,err} from '../bridge'
import {Dialog} from './kit'
import {SearchBox,MiniBoard} from './Hardware'
import {Mini} from '../art/ModuleArt'

export function Wiring(){
 const {endpoints,parts,notes,wireCsv,partCsv}=assembly(s.p,s.net)
 const [bom,setBom]=useState(false),[search,setSearch]=useState('')
 const match=(...v:string[])=>v.join(' ').toLowerCase().includes(search.trim().toLowerCase())
 const wires=endpoints.filter(q=>match(q.x.device,q.x.pin,q.y.device,q.y.pin,q.purpose,q.name))
 const devices=parts.filter(q=>match(q.label,q.detail,q.lib))
 const inspect=(id:string)=>{
  s.show(null);s.maximized=false;s.consoleMax=false;s.select(id)
  if(bom&&id!=='b')requestAnimationFrame(()=>s.revealPart(id))
  else{s.fit++;s.repaint()}
 }
 const save=async()=>{
  try{
   const file=await writeFile('csv',s.p.title+(bom?' — комплектующие':' — провода'),bom?partCsv():wireCsv())
   if(file)s.say('Таблица сохранена · '+file.name)
  }catch(e){s.say(err(e),true)}
 }
 return <Dialog wide title="План подключения" icon={<ClipboardList/>} subtitle={s.p.title+'  ·  '+s.board.name} footer={<>
  {notes.length?<button className="btn small" onClick={()=>{s.show(null);s.tab('issues')}}><TriangleAlert/>Проверка · {notes.length}</button>:<span className="subtle row gap"><CheckCircle2 size={16}/>Конфликтов не найдено</span>}
  <span className="grow"/>
  <button className="btn" onClick={()=>s.show(null)}>Закрыть</button>
  <button className="btn primary" disabled={!bom&&!endpoints.length} onClick={save}><Download/>{bom?'Список деталей':'Все соединения'} .csv</button>
 </>}>
  <div className="picker-row plan-bar">
   <button className={'btn small '+(!bom?'accent':'')} aria-pressed={!bom} onClick={()=>{setBom(false);setSearch('')}}><Cable/>Соединения · {endpoints.length}</button>
   <button className={'btn small '+(bom?'accent':'')} aria-pressed={bom} onClick={()=>{setBom(true);setSearch('')}}><PackageOpen/>Комплектующие · {parts.length}</button>
   <SearchBox placeholder={bom?'Название или библиотека':'Модуль, контакт или цвет'} value={search} change={setSearch} focus/>
  </div>
  <div className="scroll dlg-body fixed-body plan-list">
   <p className="subtle">Нажмите на строку, чтобы найти {bom?'деталь':'провод'} на схеме. Перед сборкой сверьте маркировку, уровни сигналов и питание с документацией своей платы и модулей.</p>
   {!bom&&wires.map(q=><button type="button" className="wire-plan" key={q.id} onClick={()=>inspect(q.id)}>
    <small>{q.index}</small><i style={{background:q.color}} title={q.name+' '+q.color}/>
    <span>{q.x.device} <code>{q.x.pin}</code></span><ArrowRight size={15}/>
    <span>{q.y.device} <code>{q.y.pin}</code></span><small>{q.purpose}</small><ChevronRight size={15}/>
   </button>)}
   {bom&&devices.map(q=><button type="button" className="part-plan" key={q.id} onClick={()=>inspect(q.id)}>
    {q.id==='b'?<MiniBoard b={s.board}/>:<Mini part={s.p.parts.find(c=>c.id===q.id)!}/>}
    <span><b>{q.label}</b><small>{q.detail}</small></span><small>{q.lib}</small>
    <small className={q.ready?'':'warn-text'}>{q.ready?'На схеме':'Проверьте контакты'}</small><ChevronRight size={15}/>
   </button>)}
   {(bom?!devices.length:!wires.length)&&<div className="empty small-empty">{search?'Совпадений нет':'В проекте ещё нет соединений'}</div>}
  </div>
 </Dialog>
}
