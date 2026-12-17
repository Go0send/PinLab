import React,{useState,useEffect,useRef,useMemo} from 'react'
import {Star,Search,Plus,X,ChevronDown,PanelsTopLeft,PanelLeftClose,Layers,Boxes,FolderSearch,SlidersHorizontal,GripVertical,CornerDownLeft,Heart,BookOpen,Trash2,ArrowRight,MapPin,Box,FolderPlus,Component,FilePlus2} from 'lucide-react'
import {catalog,groups,model,byId} from '../data/catalog'
import {IconBtn,Drop,Menu} from './kit'
import {store as s} from '../store'
import {Mini} from '../art/ModuleArt'
import {Model,Part} from '../models/schema'
import {pinText} from '../data/boards'
const Item=React.memo(function Item({m,fav,customIndex=-1}:{m:Model;fav:boolean;customIndex?:number}){
 const custom=customIndex>=0
 return <div className="tile-wrap">
  <button className="tile" onClick={()=>s.add(m.id,undefined,custom?m:undefined)} title={m.name+' · нажмите или перетащите на схему'} aria-label={'Добавить '+m.short} draggable onDragStart={e=>{
   e.dataTransfer.effectAllowed='copy'
   e.dataTransfer.setData('application/x-pinlab',custom?'custom_'+customIndex:m.id)
  }}><Mini type={m.id} custom={custom?m:undefined}/><span>{m.short}</span><Plus className="tile-plus" size={14}/></button>
  {!custom?<button className={'favorite '+(fav?'fav':'')} title={fav?'Убрать из избранного':'В избранное'} aria-label={(fav?'Убрать из избранного ':'В избранное ')+m.short} onClick={()=>s.favorite(m.id)}><Star size={13} fill={fav?'currentColor':'none'}/></button>:
   <button className="favorite" title="Удалить из каталога" onClick={()=>s.ask('Удалить свой модуль?','Экземпляры в сохранённых проектах останутся.','Удалить',()=>{s.customs=s.customs.filter((_,i)=>i!==customIndex);localStorage.setItem('pinlab.custom',JSON.stringify(s.customs));s.repaint()})}><Trash2 size={13}/></button>}
 </div>
})
function Attached({c}:{c:Part}){
 const m=model(c)
 const pins=m.pins.filter(x=>x.mode!=='ground'&&x.mode!=='power').map(x=>s.net.pin[c.id+':'+x.id]).map(n=>n?pinText(s.board,n):'—')
 return <div className={'attached '+(s.selection===c.id?'sel-item':'')}><button className="align-left" onClick={()=>{s.select(c.id);s.revealPart(c.id)}}><Mini part={c}/><span><b>{c.name}</b><small>{pins.join(' · ')}</small></span></button>
 <IconBtn tip="Удалить со схемы" className="red-hover" onClick={()=>s.remove(c.id)}><X/></IconBtn></div>
}
const clean=(q:string)=>q.toLocaleLowerCase('ru').replace(/ё/g,'е').replace(/[\s_.,-]/g,'').replace(/лед(диод)?/g,'led').replace(/дхт/g,'dht')
export function Library(){
 const [query,setQuery]=useState(''),[group,setGroup]=useState('Все модули'),[attached,setAttached]=useState(false)
 const search=useRef<HTMLInputElement>(null),list=useRef<HTMLDivElement>(null)
 useEffect(()=>{
  const key=(e:KeyboardEvent)=>{if((e.ctrlKey&&e.code==='KeyK')||(e.code==='Slash'&&!(e.target as Element)?.closest('input,textarea,[contenteditable=true]'))){
   if(s.modal)return
   e.preventDefault();s.leftHidden=false;s.maximized=false;s.repaint()
   requestAnimationFrame(()=>{setAttached(false);search.current?.focus();search.current?.select()})
  }}
  addEventListener('keydown',key);return ()=>removeEventListener('keydown',key)
 },[])
 const all=[...s.customs,...catalog]
 const items=all.filter(m=>(group==='Все модули'||m.group===group||group==='Избранное'&&s.favorites.includes(m.id)||group==='Мои модули'&&m.id==='custom')&&(!query||clean(m.name+' '+m.short+' '+m.driver+' '+m.keywords+' '+m.id+' '+m.group).includes(clean(query))))
 const parts=s.p.parts.filter(c=>!query||clean(c.name+' '+model(c).name).includes(clean(query)))
 useEffect(()=>{if(list.current)list.current.scrollTop=0},[query,group,attached])
 const change=(name:string)=>{setAttached(false);setGroup(name)}
 return <aside className="library">
  <div className="bar lib-title">
   <h3><Boxes/>Модули</h3><span className="count">{all.length}</span><span className="grow"/>
   <IconBtn tip="Создать свой модуль" onClick={()=>s.show('custom')}><Plus/></IconBtn>
   <IconBtn tip="Скрыть модули" onClick={()=>{s.leftHidden=true;s.repaint()}}><PanelLeftClose/></IconBtn>
  </div>
  <div className="lib-tools">
   <div className="lib-mode"><button className={!attached?'selected':''} onClick={()=>setAttached(false)}>Каталог</button>
    <button className={attached?'selected':''} onClick={()=>setAttached(true)}>В схеме <span>{s.p.parts.length}</span></button>
   </div>
   <div className="search"><Search size={16}/><input ref={search} placeholder="Найти модуль" value={query} onChange={e=>{setQuery(e.target.value);if(!attached)setGroup('Все модули')}} onKeyDown={e=>{
    if(e.key==='Escape'){setQuery('');search.current?.blur()}
    if(e.key==='Enter'&&query&&!attached&&items.length)s.add(items[0].id,undefined,items[0].id==='custom'?items[0]:undefined)
   }}/>{query?<button aria-label="Очистить поиск" onClick={()=>setQuery('')}><X size={15}/></button>:<kbd>Ctrl K</kbd>}</div>
   {!attached&&<div className="row gap">
    <Drop tip="Выбрать категорию" style={{flex:1,minWidth:0}} button="btn full category" trigger={<>{group}<ChevronDown size={14}/></>}>
     {['Все модули',...groups,'Мои модули','Избранное'].map(g=><Menu key={g} active={g===group} action={()=>change(g)}>{g}</Menu>)}
    </Drop>
    <IconBtn tip="Избранное" active={group==='Избранное'} className="fav-filter" onClick={()=>change(group==='Избранное'?'Все модули':'Избранное')}><Star fill={group==='Избранное'?'currentColor':'none'}/></IconBtn>
   </div>}
  </div>
  <div className="library-scroll" ref={list}>
   {attached?parts.length?parts.map(c=><Attached key={c.id} c={c}/>):<div className="empty tiny">На схеме пока нет подходящих модулей.</div>:items.length?<>
    <div className="tile-grid">{items.map((m,i)=><Item key={m.id==='custom'?'c'+i:m.id} m={m} customIndex={s.customs.indexOf(m)} fav={s.favorites.includes(m.id)}/>)}</div>
    <p className="catalog-foot">{items.length} из {all.length}</p></>:<div className="empty tiny"><Box/>{group==='Избранное'?'Нажмите звёздочку на карточке модуля.':'Модулей не найдено.'}<button className="btn small" onClick={()=>{setQuery('');change('Все модули')}}>Показать все</button><button className="btn small" onClick={()=>s.show('custom')}>Добавить свой</button></div>}
  </div>
  <button className="lib-footer" onClick={()=>s.show('custom')}><span><Plus size={16}/></span>Свой модуль<ArrowRight size={14}/></button>
 </aside>
}
