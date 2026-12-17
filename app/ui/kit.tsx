import React,{useEffect,useRef,useState} from 'react'
import {ChevronDown,Check,LoaderCircle,X,TextCursorInput} from 'lucide-react'
import {store as s} from '../store'
type BtnProps=React.ButtonHTMLAttributes<HTMLButtonElement>&{tip:string;active?:boolean}
export function IconBtn({tip,active,className='',...rest}:BtnProps){
 return <button type="button" className={'icon '+(active?'active ':'')+className} title={tip} aria-label={tip} {...rest}/>
}
export function Switch({value,onChange,label,disabled=false}:{value:boolean;onChange:(b:boolean)=>void;label:string;disabled?:boolean}){
 return <button className={'switch '+(value?'yes':'')} type="button" role="switch" aria-label={label} aria-checked={value} title={label} disabled={disabled} onClick={()=>onChange(!value)}><i/></button>
}
export function Busy(){return <LoaderCircle className="spin" size={16}/>}
export function Drop({trigger,children,align='left',tip,style,button='btn',side='bottom',disabled=false}:{trigger:React.ReactNode;children:React.ReactNode;align?:'left'|'right';tip:string;style?:React.CSSProperties;button?:string;side?:'bottom'|'top';disabled?:boolean}){
 const ref=useRef<HTMLDivElement>(null)
 const [open,set]=useState(false)
 useEffect(()=>{
  if(!open)return
  const out=(e:PointerEvent)=>{if(!ref.current?.contains(e.target as Node))set(false)}
  const key=(e:KeyboardEvent)=>{if(e.key==='Escape')set(false)}
  addEventListener('pointerdown',out,true);addEventListener('keydown',key)
  return ()=>{removeEventListener('pointerdown',out,true);removeEventListener('keydown',key)}
 },[open])
 return <div ref={ref} className="drop" style={style}><button disabled={disabled} type="button" className={button+(open?' open':'')} onClick={()=>set(x=>!x)} title={tip} aria-expanded={open} aria-label={tip}>{trigger}</button>
 {open&&<div className={'popup '+align+' '+side} onClick={e=>{if((e.target as HTMLElement).closest('button'))set(false)}}>{children}</div>}</div>
}
export function Menu({children,keys,action,active=false,disabled=false}:{children:React.ReactNode;keys?:string;action:()=>void;active?:boolean;disabled?:boolean}){
 return <button className={'menu '+(active?'chosen':'')} disabled={disabled} onClick={action}>{children}{keys&&<kbd>{keys}</kbd>}{active&&<Check size={15}/>}</button>
}
export function Dialog({title,subtitle,children,wide=false,narrow=false,footer,icon}:{title:string;subtitle?:string;children:React.ReactNode;wide?:boolean;narrow?:boolean;footer?:React.ReactNode;icon?:React.ReactNode}){
 const root=useRef<HTMLDivElement>(null)
 useEffect(()=>{
  const prev=document.activeElement as HTMLElement
  const el=root.current
  const focus=el?.querySelector<HTMLElement>('[data-focus]')
  ;(focus||el)?.focus()
  if(focus instanceof HTMLInputElement)focus.select()
  const key=(e:KeyboardEvent)=>{
   if(e.key==='Escape'){s.show(null);return}
   if(e.key!=='Tab'||!el)return
   const items=[...el.querySelectorAll<HTMLElement>('button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea,[tabindex="0"]')].filter(k=>k.offsetParent!==null)
   if(e.shiftKey&&document.activeElement===items[0]){e.preventDefault();items.at(-1)?.focus()}
   else if(!e.shiftKey&&document.activeElement===items.at(-1)){e.preventDefault();items[0]?.focus()}
  }
  addEventListener('keydown',key)
  return ()=>{removeEventListener('keydown',key);if(prev?.isConnected)prev.focus()}
 },[])
 return <div className="overlay" onPointerDown={e=>{if(e.target===e.currentTarget)s.show(null)}}>
  <div ref={root} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title} className={'dialog '+(wide?'wide':'')+(narrow?' narrow':'')}>
   <div className="dlg-head">{icon&&<span className="dlg-icon">{icon}</span>}<div><h2>{title}</h2>{subtitle&&<p>{subtitle}</p>}</div><span className="grow"/><IconBtn tip="Закрыть" onClick={()=>s.show(null)}><X/></IconBtn></div>
   {children}{footer&&<footer className="dlg-foot">{footer}</footer>}
  </div>
 </div>
}
export function NumberBox({value,on,min,max,step=1,label,unit=''}:{value:number;on:(n:number)=>void;min:number;max:number;step?:number;label:string;unit?:string}){
 const [text,set]=useState(String(value));const focus=useRef(false)
 useEffect(()=>{if(!focus.current)set(String(value))},[value])
 return <div className="number"><input aria-label={label} type="number" step={step} min={min} max={max} value={text} onFocus={()=>focus.current=true} onChange={e=>{
  set(e.target.value);if(e.target.value!==''&&e.target.validity.valid)on(+e.target.value)
 }} onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur()}} onBlur={e=>{focus.current=false;const n=e.target.value===''?value:Math.max(min,Math.min(max,+e.target.value));on(n);set(String(n))}}/>{unit&&<span>{unit}</span>}</div>
}
export function FieldRow({children,label,help}:{children:React.ReactNode;label:string;help?:string}){
 return <div className="fieldrow"><div><strong>{label}</strong>{help&&<p>{help}</p>}</div>{children}</div>
}
