import React,{useState,useRef} from 'react'
import {FileCode2,FilePlus2,Files,FolderOpen,FilePenLine,Trash2,ArrowRight} from 'lucide-react'
import {store as s} from '../store'
import {Dialog,IconBtn} from '../ui/kit'
import {mainName,templateFor,validateFiles} from '../models/files'
import {err} from '../bridge'

export function SketchFiles(){
 const [name,setName]=useState(''),[edit,setEdit]=useState(''),[error,setError]=useState('')
 const input=useRef<HTMLInputElement>(null),file=useRef<HTMLInputElement>(null)
 const files=s.p.files||[]
 function message(a:unknown){setError(err(a));input.current?.focus()}
 function apply(){
  try{
   const next=name.trim()
   if(!next)throw Error('Введите имя с расширением, например button.h.')
   const updated=edit?files.map(q=>q.name===edit?{...q,name:next}:q):[...files,{name:next,text:templateFor(next,files)}]
   s.updateTabs(updated,next,edit)
  }catch(e){message(e)}
 }
 function rename(n=''){
  setEdit(n);setName(n);setError('');input.current?.focus()
  requestAnimationFrame(()=>input.current?.select())
 }
 function remove(n:string){
  s.ask('Удалить «'+n+'»?','В остальных файлах ссылки на него сохранятся. Действие можно отменить сочетанием Ctrl+Z.','Удалить',()=>s.updateTabs(files.filter(v=>v.name!==n),n===s.tabName?'':s.tabName))
 }
 async function include(list:FileList|null){
  if(!list?.length)return
  try{
   const add=Array.from(list)
   if(add.length+files.length>24||add.reduce((n,f)=>n+f.size,0)>4000000)throw Error('Слишком много данных для одного скетча.')
   const extra=await Promise.all(add.map(async f=>({name:f.name,text:await f.text()})))
   s.updateTabs(validateFiles([...files,...extra],s.code),extra[0].name)
  }catch(e){message(e)}
  finally{if(file.current)file.current.value=''}
 }
 return <Dialog title="Файлы скетча" subtitle="Общий проект для симулятора и платы" icon={<Files/>}
  footer={<><button className="plain" onClick={()=>file.current?.click()}><FolderOpen/>Добавить с диска</button>
   <span className="grow"/><button className="btn" onClick={()=>edit?rename():s.show(null)}>Отмена</button>
   <button className="btn primary" onClick={apply}>{edit?<><FilePenLine/>Переименовать</>:<><FilePlus2/>Создать файл</>}</button></>}>
  <div className="scroll dlg-body sketch-body">
   <div className="source-list">
    <div><button onClick={()=>{s.chooseTab();s.show(null)}}><FileCode2/>{mainName}<small>Основной файл</small></button></div>
    {files.map(q=><div key={q.name} className={edit===q.name?'marked':''}>
     <button title="Открыть файл" onClick={()=>{if(s.p.mode==='rules')s.manual();s.chooseTab(q.name);s.show(null)}}><FileCode2/>{q.name}</button>
     <IconBtn tip={'Переименовать '+q.name} onClick={()=>rename(q.name)}><FilePenLine/></IconBtn>
     <IconBtn tip={'Удалить '+q.name} onClick={()=>remove(q.name)}><Trash2/></IconBtn>
    </div>)}
   </div>
   <label htmlFor="file-title">{edit?'Новое имя файла':'Имя нового файла'}</label>
   <input ref={input} id="file-title" autoFocus autoComplete="off" spellCheck={false} placeholder="Например, sensor.h" value={name} onChange={e=>{setName(e.target.value);setError('')}} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();apply()}}}/>
   <div className="file-types">{['.h','.cpp','.ino','.hpp'].map(ext=><button key={ext} onClick={()=>{const stem=name.replace(/\.(h|hpp|cpp|ino)$/,'')||'sensor';setName(stem+ext);setError('');input.current?.focus();requestAnimationFrame(()=>input.current?.setSelectionRange(0,stem.length))}}>{ext}</button>)}</div>
   {error&&<div className="notice caution" role="alert">{error}</div>}
   {s.p.mode==='rules'&&<div className="notice"><ArrowRight/>Добавление файлов включит ручное редактирование. Код из правил останется в основном файле.</div>}
   <p className="subtle">Дополнительные .ino подключаются автоматически в алфавитном порядке. Заголовок подключите строкой <code>#include "sensor.h"</code>. Для .cpp создайте заголовок с объявлениями функций.</p>
   <input hidden ref={file} type="file" multiple accept=".ino,.h,.hpp,.cpp" onChange={e=>include(e.target.files)}/>
  </div>
 </Dialog>
}
