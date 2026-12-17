import {validateFiles} from './files'
import {parseSignals} from './waves'
import {boardFor,boards} from '../data/boards'
import {byId,makePart,model,isInput,isOutput,customModule,gpioModule,registerModule} from '../data/catalog'
import {rewireAll,autoConnect,opposite,owner,terminal,wire} from './net'
import {syncRules,makeRule,portsFor} from './generate'
import type {Part,Point,Project,Model,Rule,Wire} from './schema'
import {clamp,uid,size} from './schema'
export function empty(board='esp32',title='Новый проект'):Project{
 return {version:1,title,board,origin:{x:0,y:0},parts:[],wires:[],rules:[],mode:'rules',code:'void setup() {\n  Serial.begin(115200);\n}\n\nvoid loop() {\n  delay(100);\n}\n',interval:100,log:true}
}
export function arrange(p:Project):Project{
 const b=boardFor(p.board),parts=p.parts.map(c=>({...c})),left:Part[]=[],right:Part[]=[]
 for(const c of parts){
  const m=model(c)
  let side=isInput(m)?left:isOutput(m)?right:left.length<right.length?left:right
  if(side.length>(side===left?right:left).length+1)side=side===left?right:left
  side.push(c)
 }
 for(const [i,side] of [left,right].entries()){
  const per=Math.max(2,Math.ceil(Math.sqrt(side.length*1.6)))
  let x=i?b.width+86:-86
  for(let n=0;n<side.length;n+=per){
   const col=side.slice(n,n+per),dims=col.map(c=>size(c,model(c))),w=Math.max(...dims.map(d=>d.w))
   const total=dims.reduce((s,d)=>s+d.h,0)
   const gap=col.length===1?0:clamp((b.height-18-total)/(col.length-1),72,109)
   let y=(b.height-total-gap*(col.length-1))/2
   col.forEach((c,j)=>{
    c.x=Math.round(x+(i?0:-w)+(w-dims[j].w)/2);c.y=Math.round(y);y+=dims[j].h+gap
   })
   x+=(i?1:-1)*(w+92)
  }
 }
 return {...p,origin:{x:0,y:0},parts,wires:p.wires.map(w=>({...w,via:undefined}))}
}
export function setup(board:string,title:string,types:string[]):Project{
 const parts=types.map((s,i)=>({...makePart(s),id:'m'+(i+1)}))
 const attached=rewireAll(arrange({...empty(board,title),parts}))
 return syncRules(attached.parts.length===parts.length?attached:arrange(attached))
}
export function changeBoard(p:Project,id:string,keepTarget=false):Project{
 const board=boardFor(id),same=board.id===p.board
 const next={...p,board:board.id,target:keepTarget?p.target:undefined,targetName:keepTarget?p.targetName:undefined,options:undefined}
 if(same)return next
 const result=rewireAll({...next,origin:{x:p.origin.x,y:p.origin.y}},true)
 return result.parts.length!==next.parts.length?arrange(result):result
}
export function addPart(p:Project,type:string,point?:Point,withWires=true,custom?:Model):Project{
 let c=makePart(type,point?.x||0,point?.y||0,custom)
 const count=p.parts.filter(x=>x.type===type).length
 if(count)c.name+=' '+(count+1)
 const orig={...p,parts:[...p.parts,c]}
 if(!point){
  const b=boardFor(p.board),w=model(c).w,h=model(c).h
  const side=isOutput(model(c))||!isInput(model(c))&&p.parts.length%2===0
  const free=(x:number,y:number)=>p.parts.every(k=>{
   const d=size(k,model(k))
   return k.x>=x+w+38||x>=k.x+d.w+38||k.y>=y+h+65||y>=k.y+d.h+65
  })
  let found=false
  for(let col=0;col<24&&!found;col++){
   for(const toRight of [side,!side]){
    const x=toRight?p.origin.x+b.width+87+col*265:p.origin.x-w-87-col*265
    for(const delta of [0,1,-1,2,-2]){
     const y=Math.round(p.origin.y+(b.height-h)/2+delta*192)
     if(free(x,y)){c.x=x;c.y=y;found=true;break}
    }
    if(found)break
   }
  }
 }
 let out=withWires?autoConnect(orig,c.id):orig
 if(out.parts.length>orig.parts.length)out=arrange(out)
 return syncRules(out,!p.parts.some(x=>isInput(model(x)))&&isInput(model(c)))
}
export function deleteItem(p:Project,id:string){
 const parts=p.parts.filter(c=>c.id!==id)
 const wires=p.wires.filter(w=>w.id!==id&&owner(w.a)!==id&&owner(w.b)!==id)
 return syncRules({...p,parts,wires})
}
export function patchPart(p:Project,id:string,edit:Partial<Part>){
 return {...p,parts:p.parts.map(c=>c.id===id?{...c,...edit}:c)}
}
export function assignPin(p:Project,id:string,pin:string,boardPin:string){
 const key=id+':'+pin
 const wires=p.wires.filter(w=>!opposite(w,key))
 if(boardPin)wires.push(wire(key,boardPin.includes(':')?boardPin:'b:'+boardPin))
 return {...p,wires}
}
const pos=(n:any)=>clamp(Number(n)||0,-50000,50000)
const point=(p:any)=>({x:pos(p?.x),y:pos(p?.y)})
const rgb=(s:any)=>typeof s==='string'&&/^#[a-f0-9]{6}$/i.test(s)?s:undefined
const goodId=(s:any)=>typeof s==='string'&&/^[a-zA-Z0-9_-]{1,60}$/.test(s)&&!Object.hasOwn(Object.prototype,s)
const integer=(s:any,lo:number,hi:number,def:number)=>Number.isFinite(s)?clamp(Math.round(s),lo,hi):def
export function parseProject(text:string):Project{
 let o:any
 try{o=JSON.parse(text)}catch{throw Error('Не удалось прочитать проект. Проверьте содержимое файла .pinlab.')}
 if(!o||o.version!==1||!Array.isArray(o.parts)||!Array.isArray(o.wires)||!boards.find(b=>b.id===o.board))throw Error('Это не проект PinLab версии 1.')
 if(o.parts.length>150||o.wires.length>1500||typeof o.code!=='string'||o.code.length>800000)throw Error('Проект слишком большой для редактора.')
 const p=empty(o.board,String(o.title||'Проект').slice(0,100))
 p.mode=o.mode==='code'?'code':'rules';p.origin=point(o.origin);p.code=o.code;p.log=o.log!==false
 if(o.files)p.files=validateFiles(o.files,p.code)
 if(o.web&&typeof o.web.name==='string'&&typeof o.web.password==='string')p.web={name:o.web.name.slice(0,40),password:o.web.password.slice(0,48)}
 p.interval=integer(o.interval,1,60000,100)
 if(typeof o.target==='string'&&/^[\w.-]+:[\w.-]+:[\w.-]+$/.test(o.target)){
  p.target=o.target;p.targetName=String(o.targetName||o.target).slice(0,120)
 }
 if(o.options&&typeof o.options==='object')p.options=Object.fromEntries(Object.entries(o.options).filter(([k,v])=>goodId(k)&&typeof v==='string'&&/^[a-zA-Z0-9_.+-]+$/.test(v)).slice(0,80)) as Record<string,string>
 const ids=new Set(['b'])
 for(const part of o.parts){
  const x=part?.custom
  let custom:Model|undefined
  if(x&&part.type==='custom'&&x.driver==='multi')custom=gpioModule(x.name,x.gpio,x.voltage)
  else if(x&&part.type==='custom'&&x.driver==='i2c')custom=registerModule(x.name,x.address,x.registers,x.voltage)
  else if(x&&part.type==='custom'&&['analog','logic','digital','pwm'].includes(x.driver)){
   const fld=x.fields?.[0]
   const low=clamp(Number(fld?.min)||0,-1000000,999999.999)
   custom=customModule(String(x.name||'Модуль').slice(0,34),x.driver,String(fld?.unit||'').slice(0,10),low,clamp(Number.isFinite(fld?.max)?fld.max:100,low+0.001,1000000))
  }else if(!Object.hasOwn(byId,part?.type))throw Error('Неизвестный модуль в проекте.')
  if(!goodId(part.id)||ids.has(part.id))throw Error('Ошибочный идентификатор модуля.')
  ids.add(part.id)
  const pt=point(part),c=makePart(part.type,pt.x,pt.y,custom),m=model(c)
  c.id=part.id;c.name=String(part.name||c.name).slice(0,60);c.rotation=integer(part.rotation/90,0,3,0)*90
  c.signals=parseSignals(part.signals,m)
  c.values=m.fields.map((f,i)=>clamp(Number.isFinite(part.values?.[i])?part.values[i]:f.initial,f.min,f.max))
  if(c.address!==undefined)c.address=integer(part.address,1,126,c.address)
  if(c.count!==undefined)c.count=integer(part.count,1,64,c.count)
  if(c.resistance!==undefined)c.resistance=integer(part.resistance,1,1e7,c.resistance)
  if(rgb(part.color))c.color=part.color
  if(typeof part.activeLow==='boolean')c.activeLow=part.activeLow
  p.parts.push(c)
 }
 const pins=new Set([...boardFor(p.board).rows.flat().map(n=>'b:'+n),...p.parts.flatMap(c=>model(c).pins.map(t=>c.id+':'+t.id))])
 for(const w of o.wires){
  if(w&&pins.has(w.a)&&pins.has(w.b)&&w.a!==w.b&&goodId(w.id)&&!ids.has(w.id)){
   p.wires.push({id:w.id,a:w.a,b:w.b,color:rgb(w.color),via:Array.isArray(w.via)?w.via.slice(0,24).map(point):undefined})
   ids.add(w.id)
  }
 }
 if(Array.isArray(o.rules))for(const r of o.rules.slice(0,1200)){
  const c=p.parts.find(i=>i.id===r?.target)
  if(!c)continue
  const port=portsFor(model(c)).find(t=>t===r.port)
  if(model(c).gpio&&!port)continue
  const base=makeRule(p,c,port)
  const criteria=Array.isArray(r.criteria)?r.criteria.slice(0,5).filter((t:any)=>t&&goodId(t.source)).map((t:any)=>({source:t.source,field:integer(t.field,0,16,0),op:['>','<','==','!=','>=','<='].includes(t.op)?t.op:'>',value:Number.isFinite(t.value)?clamp(t.value,-10000000,10000000):0})):undefined
  p.rules.push({...base,criteria,join:r.join==='or'?'or':'and',hysteresis:Number.isFinite(r.hysteresis)?clamp(r.hysteresis,0,1000000):0,id:goodId(r.id)?r.id:uid(),source:goodId(r.source)?r.source:'',field:integer(r.field,0,16,0),when:['always','follow','blink','compare','toggle','pulse','remote'].includes(r.when)?r.when:'always',
   op:['>','<','==','!=','>=','<='].includes(r.op)?r.op:'>',value:Number.isFinite(r.value)?clamp(r.value,-10000000,10000000):0,on:integer(r.on,-99999,99999,base.on),off:integer(r.off,-99999,99999,base.off),period:integer(r.period,2,500000,1200),text:String(r.text??'').slice(0,36),color:rgb(r.color)||base.color})
 }
 return syncRules(p)
}
