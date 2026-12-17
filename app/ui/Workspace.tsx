import React,{useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react'
import {ClipboardList,MousePointer2,Hand,Cable,ZoomIn,ZoomOut,Maximize,Scan,Magnet,LayoutGrid,Eye,EyeOff,CircuitBoard,Check,Plus,Minus,RotateCw,Trash2,Copy,SlidersHorizontal,Grid2x2,Download,CircleHelp,Focus,LocateFixed,WandSparkles,PanelLeftOpen,PanelRightOpen,Unplug,ChevronDown,AlertTriangle,Info} from 'lucide-react'
import {model,keypadKeys} from '../data/catalog'
import {boardFor,boardInfo,pinNum} from '../data/boards'
import {Part,Point,Project,Wire,Visual,Frame,size,clamp,fmt} from '../models/schema'
import {wireColor,isBoard,owner,terminal,opposite,modes} from '../models/net'
import {store as s} from '../store'
import {writeFile,err} from '../bridge'
import {useFrame} from '../session'
import {BoardArt} from '../art/BoardArt'
import {ModuleArt} from '../art/ModuleArt'
import {ArtDefs,at} from '../art/shared'
import {Anchor,bounds,route,rounded,anchors,isRight,pointLabel} from '../art/layout'
import {Drop,IconBtn,Menu,Switch} from './kit'
type Camera={x:number;y:number;k:number}
type Drag={kind:'pan'|'part'|'wire'|'joint'|'slider'|'joy'|'press'|'dial';id:string;start:Point;initial:Point;cam:Camera;moving:boolean;index?:number}
const world=(u:Point,c:Camera)=>({x:(u.x-c.x)/c.k,y:(u.y-c.y)/c.k})
const pinHint=(p:Project,key:string)=>{
 if(isBoard(key))return boardInfo(boardFor(p.board),terminal(key))
 const c=p.parts.find(i=>i.id===owner(key))
 const pin=c&&model(c).pins.find(q=>q.id===terminal(key))
 return (pin?pin.id+' · '+modes[pin.mode]:'')
}
function visualText(c:Part,v?:Visual){
 const m=model(c),d=m.driver
 if(c.type==='ads')return ''
 if(d==='keypad')return keypadKeys[c.values[0]-1]||''
 if(d==='rtc')return v?.text?.[0]||''
 if(d==='dht')return fmt(c.values[0])+'°  '+fmt(c.values[1])+'%'
 if(d==='joy')return c.values[0]+' / '+c.values[1]
 if(d==='analog'||d==='encoder'||d==='sonar'||d==='hx'||d==='spi'||d==='ds18'||d==='i2c')return fmt(c.values[0],2)+m.fields[0].unit
 if(!v)return ''
 if(d==='servo'||d==='stepper')return Math.round(v.angle||0)+'°'
 if(d==='tone')return v.tone?v.tone+' Гц':''
 if(d==='digital'||d==='switch'||d==='logic'||d==='pump')return v.value?'Вкл':'Выкл'
 if(d==='motor'||d==='pwm')return Math.round((v.value||0)*100)+'%'
 if(c.type==='res')return (c.resistance||330)+' Ом'
 return ''
}
const Label=React.memo(function Label({c,visual,selected}:{c:Part;visual?:Visual;selected:boolean}){
 const m=model(c),{w,h}=size(c,m),cx=c.x+w/2,y=c.y+h+23
 const v=visualText(c,visual),name=c.name.length>21?c.name.slice(0,20)+'…':c.name,show=c.type!=='ads'&&m.fields.length&&m.fields[0].max>1&&['analog','encoder','sonar','dht','hx','spi','i2c','ds18'].includes(m.driver)
 const f=m.fields[0],fraction=f?clamp((c.values[0]-f.min)/(f.max-f.min),0,1):0
 return <g transform={at(cx,y)} className="component-label">
  <text y={0} textAnchor="middle" fill={selected?'var(--accent)':'var(--label)'} fontWeight={550} fontSize={12.5}>{name}{v&&<tspan fontSize={12} fontWeight={650} fill="var(--readout)" dx="7">{v}</tspan>}</text>
  {!!show&&<g transform="translate(-60 18)" data-slider={c.id} style={{cursor:'ew-resize'}}>
   <rect x={-10} y={-11} width={140} height={22} fill="transparent"/>
   <rect y={-2} width={120} height={4} rx={2} fill="var(--track)"/>
   <rect y={-2} width={120*fraction} height={4} rx={2} fill="var(--accent)"/>
   <circle cx={120*fraction} r={6} fill="var(--accent)" stroke="var(--canvas)" strokeWidth={2}/>
   <title>{f.name} · перетащите ползунок</title>
  </g>}
 </g>
})
function withDrag(p:Project,d:Drag|undefined,delta:Point){
 if(!d?.moving)return p
 const snap=(n:number)=>s.prefs.snapping?Math.round(n/10)*10:Math.round(n)
 if(d.kind==='part'){
  const pos={x:snap(d.initial.x+delta.x),y:snap(d.initial.y+delta.y)}
  if(d.id==='b')return {...p,origin:pos}
  return {...p,parts:p.parts.map(c=>c.id===d.id?{...c,...pos}:c)}
 }
 if(d.kind==='joint'){
  return {...p,wires:p.wires.map(w=>w.id===d.id?{...w,via:w.via?.map((q,i)=>i===d.index?{x:snap(d.initial.x+delta.x),y:snap(d.initial.y+delta.y)}:q)}:w)}
 }
 return p
}
async function exportDiagram(root:SVGSVGElement,p:Project){
 const box=bounds(p),bg=getComputedStyle(root).getPropertyValue('--canvas')
 const svg=root.cloneNode(true) as SVGSVGElement
 svg.querySelectorAll('[data-ui]').forEach(n=>n.remove())
 svg.querySelector('#scene')?.removeAttribute('transform')
 for(const name of ['--label','--accent','--canvas','--readout','--track'])svg.style.setProperty(name,getComputedStyle(root).getPropertyValue(name))
 svg.setAttribute('viewBox',`${box.x-58} ${box.y-58} ${box.w+116} ${box.h+116}`)
 const scale=Math.min(3,4096/Math.max(box.w+116,box.h+116))
 const w=Math.round((box.w+116)*scale),h=Math.round((box.h+116)*scale)
 svg.setAttribute('width',String(w));svg.setAttribute('height',String(h))
 svg.style.fontFamily='Segoe UI, sans-serif'
 const xml=new XMLSerializer().serializeToString(svg)
 const u=URL.createObjectURL(new Blob([xml],{type:'image/svg+xml;charset=utf-8'}))
 try{
  const img=new Image()
  img.src=u;await img.decode()
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h
  const ctx=canvas.getContext('2d')!
  ctx.fillStyle=bg.trim()||'#11151b';ctx.fillRect(0,0,w,h);ctx.drawImage(img,0,0,w,h)
  const f=await writeFile('png',p.title,canvas.toDataURL('image/png').split(',')[1])
  if(f)s.say('Изображение сохранено · '+f.name)
 }catch(e){s.say(err(e),true)}
 finally{URL.revokeObjectURL(u)}
}
export function Workspace(){
 const frame=useFrame(s.sim)
 const [cam,setCam]=useState<Camera>({x:0,y:0,k:1})
 const [pointer,setPointer]=useState<Point>({x:0,y:0})
 const [delta,setDelta]=useState<Point>({x:0,y:0})
 const [hover,setHover]=useState(''),[hotWire,setHotWire]=useState('')
 const [dragging,setDragging]=useState(false),[drop,setDrop]=useState(false)
 const [context,setContext]=useState<Point|null>(null)
 const [space,setSpace]=useState(false)
 const drag=useRef<Drag|undefined>(undefined),stage=useRef<HTMLDivElement>(null),svg=useRef<SVGSVGElement>(null)
 const auto=useRef(true)
 const p=useMemo(()=>withDrag(s.p,drag.current,delta),[s.p,delta]),b=boardFor(p.board)
 const map=useMemo(()=>anchors(p),[p])
 const used=useMemo(()=>new Set(p.wires.flatMap(w=>[w.a,w.b])),[p.wires])
 const boxRef=useRef({width:0,height:0})
 const camRef=useRef(cam);camRef.current=cam
 const fit=()=>{
  const el=stage.current;if(!el?.offsetWidth)return
  const box=bounds(s.p),width=el.clientWidth,height=el.clientHeight
  const k=clamp(Math.min((width-78)/box.w,(height-116)/box.h),.12,1.63)
  auto.current=true
  setCam({x:width/2-(box.x+box.w/2)*k,y:height/2-(box.y+box.h/2)*k+4,k})
 }
 const zoom=(factor:number,at?:Point)=>{
  const el=stage.current;if(!el)return
  auto.current=false
  const pt=at||{x:el.clientWidth/2,y:el.clientHeight/2}
  setCam(old=>{
   const k=clamp(old.k*factor,.1,4.4)
   return {x:pt.x-(pt.x-old.x)*k/old.k,y:pt.y-(pt.y-old.y)*k/old.k,k}
  })
 }
 useLayoutEffect(()=>{fit()},[s.fit,s.viewEpoch])
 useEffect(()=>{
  const el=stage.current!
  const obs=new ResizeObserver(([e])=>{
   const rect=e.contentRect
   if(!rect.width||!rect.height)return
   if(auto.current)fit()
   else {const dx=rect.width-boxRef.current.width,dy=rect.height-boxRef.current.height;setCam(c=>({...c,x:c.x+dx/2,y:c.y+dy/2}))}
   boxRef.current=rect
  })
  obs.observe(el)
  const wheel=(e:WheelEvent)=>{e.preventDefault();const r=el.getBoundingClientRect();zoom(Math.exp(clamp(-e.deltaY*.0012,-.55,.55)),{x:e.clientX-r.left,y:e.clientY-r.top})}
  const keys=(e:KeyboardEvent)=>{
   if(s.modal||e.target instanceof Element&&e.target.closest('input,textarea,[contenteditable=true],select'))return
   if(e.code==='Space'){e.preventDefault();setSpace(e.type==='keydown')}
   if(e.type==='keydown'&&e.key==='Escape'){setContext(null);s.from='';s.tool='move';s.repaint()}
   if(e.type==='keydown'&&e.code==='KeyF'&&!e.ctrlKey&&!e.altKey)fit()
  }
  el.addEventListener('wheel',wheel,{passive:false})
  addEventListener('keydown',keys);addEventListener('keyup',keys)
  const out=()=>{setSpace(false);release()}
  addEventListener('blur',out)
  return ()=>{obs.disconnect();el.removeEventListener('wheel',wheel);removeEventListener('keydown',keys);removeEventListener('keyup',keys);removeEventListener('blur',out)}
 },[])
 s.exported=()=>{if(svg.current)exportDiagram(svg.current,s.p)}
 s.revealPart=(id)=>{
  let pt=s.p.parts.find(v=>v.id===id)
  const el=stage.current;if(!el||!pt)return
  const box=size(pt,model(pt))
  const k=clamp(cam.k,.72,1.75)
  auto.current=false;setCam({x:el.clientWidth/2-(pt.x+box.w/2)*k,y:el.clientHeight/2-(pt.y+box.h/2)*k,k})
 }
 const local=(e:{clientX:number;clientY:number})=>{const r=stage.current!.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top}}
 const changeInput=(d:Drag,pt:Point)=>{
  const part=s.p.parts.find(c=>c.id===d.id);if(!part)return
  const m=model(part),box=size(part,m),x=pt.x-part.x-box.w/2,y=pt.y-part.y-box.h/2
  if(d.kind==='slider'){const f=m.fields[0];s.value(d.id,0,f.min+clamp((x+60)/120,0,1)*(f.max-f.min))}
  if(d.kind==='dial')s.value(d.id,0,d.initial.x+((pt.x-d.start.x)-(pt.y-d.start.y))*.65)
  if(d.kind==='joy')s.values(d.id,[Math.round(clamp(50+1.55*x,0,100)),Math.round(clamp(50+1.55*y,0,100)),part.values[2]])
 }
 const down=(e:React.PointerEvent<SVGSVGElement>)=>{
  if(e.button===2)return
  setContext(null)
  const l=local(e),pt=world(l,cam),el=e.target as Element
  const id=el.closest('[data-part]')?.getAttribute('data-part')||''
  const key=el.closest('[data-pin]')?.getAttribute('data-pin')||''
  const slide=el.closest('[data-slider]')?.getAttribute('data-slider')||''
  const wid=el.closest('[data-wire]')?.getAttribute('data-wire')||''
  const joint=el.closest('[data-joint]')?.getAttribute('data-joint')
  const start=(kind:Drag['kind'],k:string,initial:Point=pt,index?:number)=>{
   drag.current={kind,id:k,start:pt,cam,initial,index,moving:false}
   e.currentTarget.setPointerCapture(e.pointerId)
   return drag.current
  }
  if(space||e.button===1||s.tool==='hand'){start('pan','',l);return}
  if(key){start('wire',key);setPointer(l);return}
  if(s.from){s.from='';s.repaint();return}
  if(slide){changeInput(start('slider',slide),pt);return}
  if(joint!=null&&s.selectedWire?.via){const j=+joint;start('joint',s.selection,s.selectedWire.via[j],j);return}
  if(wid){
   s.select(wid);return
  }
  if(!id){start('pan','',l);return}
  if(id==='b'){start('part',id,p.origin);return}
  const part=p.parts.find(v=>v.id===id)!
  const m=model(part),box=size(part,m),x=pt.x-part.x-box.w/2,y=pt.y-part.y-box.h/2
  const center=Math.abs(x)<box.w*.38&&Math.abs(y)<box.h*.4
  if(!e.altKey&&s.tool!=='wire'&&s.sim.running&&m.gpio){
   const raw=el.closest('[data-channel]')?.getAttribute('data-channel')
   if(raw!=null){
    const i=+raw
    if(m.id==='keys4'){start('press',id,pt,i);s.value(id,i,1)}
    else s.value(id,i,+!(frame.inputs?.[id]?.[i]??part.values[i]))
    return
   }
  }
  if(!e.altKey&&s.tool!=='wire'&&s.sim.running&&(center||m.driver==='keypad')){
   if(m.driver==='button'){start('press',id);s.value(id,0,1);return}
   if(m.driver==='switch'||m.driver==='logic'){s.value(id,0,+!(frame.inputs?.[id]?.[0]??part.values[0]));return}
   if(m.driver==='rfid'){s.value(id,1,+!part.values[1]);return}
   if(m.driver==='ir'){start('press',id,pt,1);s.value(id,1,1);return}
   if(m.driver==='keypad'&&part.rotation===0){
    const col=Math.round((x-(isRight(p,part)?-14:14))/31+1.5),row=Math.round(y/39+1.5)
    if(col>=0&&col<4&&row>=0&&row<4){start('press',id);s.value(id,0,row*4+col+1);return}
   }
   if(m.driver==='joy'){changeInput(start('joy',id),pt);return}
   if(m.art==='pot'||m.art==='encoder'||m.art==='slider'){start('dial',id,{x:part.values[0],y:0});return}
  }
  start('part',id,part)
 }
 function addPoint(id:string,q:Point){
  s.change({...s.p,wires:s.p.wires.map(w=>w.id===id?{...w,via:[...w.via||[],q]}:w)})
  s.select(id)
 }
 const move=(e:React.PointerEvent<SVGSVGElement>)=>{
  const d=drag.current,l=local(e),pt=world(l,d?.cam||cam)
  if(s.from||hover||d?.kind==='wire'||hotWire)setPointer(l)
  if(!d)return
  const change={x:pt.x-d.start.x,y:pt.y-d.start.y}
  if(!d.moving&&Math.hypot(change.x,change.y)*cam.k<3)return
  d.moving=true;setDragging(true)
  if(d.kind==='pan'){auto.current=false;setCam({...d.cam,x:d.cam.x+l.x-d.initial.x,y:d.cam.y+l.y-d.initial.y})}
  else if(d.kind==='part'||d.kind==='joint'){setDelta(change)}
  else if(d.kind==='wire'){
   const k=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-pin]')?.getAttribute('data-pin')
   setHover(k||'')
  }else changeInput(d,pt)
 }
 function release(){
  const d=drag.current
  if(d?.kind==='press')s.value(d.id,d.index||0,0)
  if(d?.kind==='joy'){const v=s.p.parts.find(c=>c.id===d.id)?.values;if(v)s.values(d.id,[50,50,v[2]])}
  drag.current=undefined;setDragging(false);setDelta({x:0,y:0})
 }
 const up=(e:React.PointerEvent<SVGSVGElement>)=>{
  const d=drag.current;if(!d)return
  if(d.kind==='wire'){
   const dest=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-pin]')?.getAttribute('data-pin')||''
   if(d.moving&&dest&&dest!==d.id){s.from=d.id;s.pin(dest)}else s.pin(d.id)
   setHover('')
  }else if(d.kind==='part'||d.kind==='joint'){
   if(d.moving){
    auto.current=false
    const pt=world(local(e),d.cam)
    s.change(withDrag(s.p,d,{x:pt.x-d.start.x,y:pt.y-d.start.y}))
   }else if(d.kind==='part')s.select(d.id)
  }else if(d.kind==='pan'&&!d.moving)s.select('')
  else if(d.kind==='dial'&&!d.moving)s.select(d.id)
  release()
 }
 const from=drag.current?.kind==='wire'?drag.current.id:s.from
 const dest=world(pointer,cam),showPins=s.tool==='wire'||!!from
 const hint=hover&&map[hover]?pinHint(p,hover):hotWire&&p.wires.find(w=>w.id===hotWire)?pointLabel(p,p.wires.find(w=>w.id===hotWire)!.a)+' ↔ '+pointLabel(p,p.wires.find(w=>w.id===hotWire)!.b):''
 const boardLit=!!frame.levels[b.led]!==!!b.invert&&s.sim.running
 return <section className="workspace">
  <div className="bar canvas-bar">
   {s.leftHidden&&<IconBtn tip="Показать модули" onClick={()=>{s.leftHidden=false;s.repaint()}}><PanelLeftOpen/></IconBtn>}
   <h3><CircuitBoard/>Схема</h3><span className="count">{p.parts.length}</span>
   <span className="grow"/>
   <div className="auto"><span onClick={()=>s.pref('auto',!s.prefs.auto)}>Автоподключение</span><Switch label="Подключать новые модули автоматически" value={s.prefs.auto} onChange={v=>s.pref('auto',v)}/></div>
   <span className="divider"/>
   <IconBtn tip="План подключения" onClick={()=>s.show('wiring')}><ClipboardList/></IconBtn>
   <IconBtn tip="Расставить модули" onClick={()=>s.arrange()}><LayoutGrid/></IconBtn>
   <Drop button="icon" tip="Настройки схемы" trigger={<SlidersHorizontal/>} align="right">
    <Menu action={()=>s.pref('labels',!s.prefs.labels)} active={s.prefs.labels}><Eye/>Подписи и регуляторы</Menu>
    <Menu action={()=>s.pref('grid',!s.prefs.grid)} active={s.prefs.grid}><Grid2x2/>Сетка</Menu>
    <Menu action={()=>s.pref('snapping',!s.prefs.snapping)} active={s.prefs.snapping}><Magnet/>Привязка к сетке</Menu>
    <hr/><Menu action={()=>s.autoWire()}><WandSparkles/>Подключить свободные пины</Menu>
    <Menu action={()=>s.ask('Соединить заново?','Провода будут проложены автоматически. Ручные соединения и изгибы можно будет вернуть через отмену.','Соединить',()=>s.autoWire(true))}><Cable/>Пересобрать все соединения</Menu>
    <hr/><Menu action={s.exported}><Download/>Сохранить схему в PNG</Menu>
   </Drop>
   {s.rightHidden&&<IconBtn tip="Показать редактор" onClick={()=>{s.rightHidden=false;s.repaint()}}><PanelRightOpen/></IconBtn>}
  </div>
  <div ref={stage} className={'stage '+(drop?'dropping ':'')+(s.prefs.grid?'dotted ':'')+(dragging?'dragging ':'')+(space?'hand':s.tool)} style={{backgroundSize:`${24*cam.k}px ${24*cam.k}px`,backgroundPosition:`${cam.x}px ${cam.y}px`}}
    onDragOver={e=>{if(e.dataTransfer.types.includes('application/x-pinlab')){e.preventDefault();e.dataTransfer.dropEffect='copy';setDrop(true)}}} onDragLeave={e=>{if(!e.currentTarget.contains(e.relatedTarget as Node))setDrop(false)}} onDrop={e=>{
     e.preventDefault();setDrop(false);const type=e.dataTransfer.getData('application/x-pinlab')
     if(!type)return
     const m=type.startsWith('custom_')?s.customs[+type.substring(7)]:undefined
     const pt=world(local(e),cam)
     s.add(m?'custom':type,{x:Math.round(pt.x-(m?.w??116)/2),y:Math.round(pt.y-(m?.h??105)/2)},m)
    }}>
   <svg ref={svg} className="canvas" aria-label="Интерактивная схема" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={release}
    onPointerLeave={()=>{setHover('');setHotWire('')}} onContextMenu={e=>{
     e.preventDefault();s.from='';const el=e.target as Element,id=el.closest('[data-part]')?.getAttribute('data-part')||el.closest('[data-wire]')?.getAttribute('data-wire')||''
     if(id){s.select(id,false);setContext(local(e))}else{setContext(null);s.repaint()}
    }} onDoubleClick={e=>{
     const el=e.target as Element,wire=el.closest('[data-wire]')?.getAttribute('data-wire'),joint=el.closest('[data-joint]')?.getAttribute('data-joint')
     if(wire)addPoint(wire,world(local(e),cam))
     else if(joint!=null&&s.selectedWire)s.change({...s.p,wires:s.p.wires.map(w=>w.id!==s.selection?w:{...w,via:w.via?.filter((_,i)=>i!==+joint)})})
    }}>
    <ArtDefs/>
    <g id="scene" transform={`translate(${cam.x} ${cam.y}) scale(${cam.k})`}>
     {p.wires.map((w,i)=>{
      const d=rounded(route(p,map,w,i)),col=wireColor(w,p),highlight=w.id===s.selection||hotWire===w.id||w.a===hover||w.b===hover
      return <g key={w.id} className="lead" data-wire={w.id} strokeLinecap="round" fill="none" onPointerEnter={e=>{setHotWire(w.id);setPointer(local(e))}} onPointerLeave={()=>setHotWire('')}>
       {highlight&&<path d={d} stroke={col} opacity=".35" strokeWidth="10"/>}
       <path d={d} stroke="#05080e" opacity=".8" strokeWidth="6"/>
       <path d={d} stroke={col} strokeWidth={highlight?4.6:3.5}/>
       <path d={d} stroke="#fff" opacity=".25" strokeWidth=".85" transform="translate(0 -.65)"/>
       <path data-ui="" d={d} stroke="transparent" strokeWidth={Math.max(10,11/cam.k)}><title>Двойной щелчок добавит точку изгиба</title></path>
      </g>
     })}
     {s.selectedWire?.via?.map((q,i)=><circle key={i} data-joint={i} data-ui="" cx={q.x} cy={q.y} r={6} stroke="#1b2031" fill="#fff" strokeWidth={2} style={{cursor:'move'}}><title>Перетащите точку. Двойной щелчок удалит её.</title></circle>)}
     <g transform={at(p.origin.x,p.origin.y)} data-part="b" className="component">
      {s.selection==='b'&&<rect data-ui="" className="sel" x={-6} y={-6} width={b.width+12} height={b.height+16} rx="13"/>}
      <BoardArt board={b} on={s.sim.running} led={boardLit}/>
     </g>
     {p.parts.map(original=>{
      const c=frame.inputs?.[original.id]?{...original,values:frame.inputs[original.id]}:original
      const m=model(c),{w,h}=size(c,m),selected=s.selection===c.id,visual=frame.visuals[c.id],issue=s.net.problems.find(a=>a.part===c.id&&a.level!=='info')
      return <g key={c.id} data-part={c.id} className={'component '+(m.fields.length&&s.sim.running?'reactive':'')}>
       {selected&&<rect data-ui="" className="sel" x={c.x-7} y={c.y-7} width={w+14} height={h+17} rx="12"/>}
       <g transform={`translate(${c.x+w/2} ${c.y+h/2}) rotate(${c.rotation}) translate(${-m.w/2} ${-m.h/2})`}>
        <rect width={m.w} height={m.h} fill="transparent"/>
        <ModuleArt part={c} visual={visual} right={isRight(p,c)} on={s.sim.running&&!!s.net.links.find(l=>l.id===c.id)?.power}/>
       </g>
       {s.prefs.labels&&<Label c={c} visual={visual} selected={selected}/>}
       {issue&&<g data-ui="" transform={at(c.x+w,c.y)}><circle r={10} fill={issue.level==='error'?'var(--bad)':'var(--yellow)'}/><text textAnchor="middle" y={5} fontWeight={800} fontSize={14} fill="#222">!</text><title>{issue.text}</title></g>}
      </g>
     })}
     {from&&map[from]&&<path data-ui="" d={rounded([map[from],{x:map[from].x+map[from].dx*26,y:map[from].y+map[from].dy*26},{x:dest.x,y:map[from].y},dest])} fill="none" stroke="var(--accent)" strokeWidth={3} strokeDasharray="7 4" pointerEvents="none"/>}
     {Object.values(map).map(a=>{
      const linked=used.has(a.ref),h=hover===a.ref||from===a.ref
      const cable=linked?p.wires.find(w=>w.a===a.ref||w.b===a.ref):null
      const color=cable?wireColor(cable,p):'#76fbd0'
      return <g key={a.ref} data-pin={a.ref} transform={at(a.x,a.y)} style={{cursor:'crosshair'}} onPointerEnter={e=>{if(!drag.current||drag.current.kind==='wire'){setHover(a.ref);setPointer(local(e))}}} onPointerLeave={()=>setHover('')}>
       {linked&&<><path d={`M0 0l${a.dx*13} ${a.dy*13}`} stroke={color} strokeWidth="3.7" strokeLinecap="round"/><circle r={5} fill={color} stroke="#1a2433" strokeWidth="1.4"/><circle r={2.2} fill="#eafff8"/></>}
       {(h||showPins)&&<circle data-ui="" r={h?9:7.3} fill={color} fillOpacity={.26} stroke={h?'#fff':color} strokeWidth={h?2.3:1.2}/>}
       <circle data-ui="" r={clamp(10/cam.k,7,10)} fill="transparent"/>
      </g>
     })}
    </g>
   </svg>
   <div className="float-tools toolrow">
    <IconBtn tip="Выбор и перемещение (V)" active={s.tool==='move'&&!space} onClick={()=>{s.tool='move';s.from='';s.repaint()}}><MousePointer2/></IconBtn>
    <IconBtn tip="Перемещение схемы (H или пробел)" active={space||s.tool==='hand'} onClick={()=>{s.tool='hand';s.from='';s.repaint()}}><Hand/></IconBtn>
    <IconBtn tip="Соединить контакты (W)" active={s.tool==='wire'} onClick={()=>{s.tool='wire';s.from='';s.repaint()}}><Cable/></IconBtn>
   </div>
   {from?<div className="connecting">Выберите второй контакт · Esc для отмены</div>:s.sim.changed?<button onClick={()=>s.run()} className="connecting">Код изменён · Перезапустить</button>:null}
   <div className="float-tools zoom">
    <IconBtn tip="Уменьшить" onClick={()=>zoom(.82)}><Minus/></IconBtn>
    <button className="zoom-number" title="Масштаб 100 %" onClick={()=>zoom(1/cam.k)}>{Math.round(cam.k*100)}%</button>
    <IconBtn tip="Увеличить" onClick={()=>zoom(1.22)}><Plus/></IconBtn><span className="divider"/>
    <IconBtn tip="Вписать схему (F)" onClick={fit}><Scan/></IconBtn>
   </div>
   <button className="board-tag" onClick={()=>s.show('boards')} title="Выбрать плату">{b.name}<ChevronDown size={13}/></button>
   {hover||hotWire?hint&&!dragging&&<div className="pin-tip" style={{left:clamp(pointer.x+13,5,Math.max(6,(stage.current?.clientWidth||0)-246)),top:Math.max(4,pointer.y-46)}}>{hint}</div>:null}
   {context&&<div className="ctx-shade" onPointerDown={()=>setContext(null)} onContextMenu={e=>{e.preventDefault();setContext(null)}}>
    <div className="popup left" style={{left:Math.min(context.x,stage.current!.clientWidth-210),top:Math.min(context.y,stage.current!.clientHeight-202)}} onPointerDown={e=>e.stopPropagation()} onClick={()=>setContext(null)}>
     <Menu action={()=>s.select(s.selection)}><SlidersHorizontal/>Свойства</Menu>
     {s.part&&<><Menu action={()=>s.rotate()} keys="R"><RotateCw/>Повернуть</Menu><Menu action={()=>s.duplicate()} keys="Ctrl+D"><Copy/>Дублировать</Menu></>}
     {s.selectedWire&&<Menu action={()=>addPoint(s.selection,world(context,cam))}><Plus/>Точка изгиба</Menu>}
     {s.selection!=='b'&&<Menu action={()=>s.remove()} keys="Del"><Trash2/>Удалить</Menu>}
    </div>
   </div>}
  </div>
 </section>
}
