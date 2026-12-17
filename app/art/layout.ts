import {boardFor,pinText} from '../data/boards'
import {model} from '../data/catalog'
import type {Part,Point,Project,Wire} from '../models/schema'
import {size,clamp} from '../models/schema'
import {owner,terminal,isBoard} from '../models/net'
import {boardPads} from './BoardArt'
import {partPads} from './ModuleArt'
export type Anchor=Point&{dx:number;dy:number;ref:string;label:string}
export type Bounds={x:number;y:number;w:number;h:number}
export const isRight=(p:Project,c:Part)=>c.x+size(c,model(c)).w/2<p.origin.x+boardFor(p.board).width/2
export function bounds(p:Project):Bounds{
 const b=boardFor(p.board)
 const items:Bounds[]=[{...p.origin,w:b.width,h:b.height+16},...p.parts.map(c=>{
  const m=model(c),{w,h}=size(c,m)
  return {x:c.x-(Math.max(w,136)-w)/2,y:c.y,w:Math.max(w,136),h:h+(m.fields.length&&m.fields[0].max>1?55:33)}
 })]
 for(const w of p.wires)for(const pt of w.via||[])items.push({...pt,w:1,h:1})
 const x=Math.min(...items.map(i=>i.x)),y=Math.min(...items.map(i=>i.y))
 return {x,y,w:Math.max(...items.map(i=>i.x+i.w))-x,h:Math.max(...items.map(i=>i.y+i.h))-y}
}
export function anchors(p:Project){
 const b=boardFor(p.board),out:Record<string,Anchor>={}
 for(const a of boardPads(b)){const ref='b:'+a.pin;out[ref]={ref,label:pinText(b,a.pin),x:p.origin.x+a.x,y:p.origin.y+a.y,dx:a.dir,dy:0}}
 for(const c of p.parts){
  const m=model(c),{w,h}=size(c,m),rot=c.rotation*Math.PI/180,cs=Math.round(Math.cos(rot)),sn=Math.round(Math.sin(rot))
  for(const a of partPads(m,isRight(p,c))){
   const ref=c.id+':'+a.pin,px=a.x-m.w/2,py=a.y-m.h/2
   out[ref]={ref,label:a.pin,x:c.x+w/2+px*cs-py*sn,y:c.y+h/2+px*sn+py*cs,dx:a.dir*cs,dy:a.dir*sn}
  }
 }
 return out
}
export function rounded(points:Point[],r=9){
 const pts=points.filter((p,i)=>!i||Math.abs(p.x-points[i-1].x)+Math.abs(p.y-points[i-1].y)>0.1)
 if(!pts.length)return ''
 const xy=(p:Point)=>Math.round(p.x*10)/10+' '+Math.round(p.y*10)/10
 let s='M'+xy(pts[0])
 for(let i=1;i<pts.length-1;i++){
  const a=pts[i-1],b=pts[i],c=pts[i+1],d1=Math.hypot(a.x-b.x,a.y-b.y),d2=Math.hypot(c.x-b.x,c.y-b.y),k=Math.min(r,d1/2,d2/2)
  const interp=(v:Point,d:number)=>({x:b.x+(v.x-b.x)*k/d,y:b.y+(v.y-b.y)*k/d})
  s+='L'+xy(interp(a,d1))+'Q'+xy(b)+' '+xy(interp(c,d2))
 }
 if(pts.length>1)s+='L'+xy(pts.at(-1)!)
 return s
}
const offset=(a:Anchor,d:number)=>({x:a.x+a.dx*d,y:a.y+a.dy*d})
export function route(p:Project,map:Record<string,Anchor>,wire:Wire,index:number):Point[]{
 let a=map[wire.a],b=map[wire.b]
 if(!a||!b)return []
 if(wire.via?.length)return [a,offset(a,13),...wire.via,offset(b,13),b]
 if(isBoard(a.ref))[a,b]=[b,a]
 const k=index%5,board=boardFor(p.board),gap=22+9*k
 if(a.dy||b.dy){
  const f=offset(a,25),g=offset(b,25)
  return [a,f,a.dy?{x:g.x,y:f.y}:{x:f.x,y:g.y},g,b]
 }
 if(a.dx!==b.dx&&(b.x-a.x)*a.dx>30){
  const d=clamp(Math.abs(a.x-b.x)*.5+(k-2)*10,18,Math.max(20,Math.abs(a.x-b.x)-19))
  const x=a.x+a.dx*d
  return [a,{x,y:a.y},{x,y:b.y},b]
 }
 if(a.dx===b.dx&&isBoard(b.ref)&&(a.x-b.x)*b.dx<0){
  const y=b.y>p.origin.y+board.height*.5?p.origin.y+board.height+21+k*7:p.origin.y-24-k*7
  const f=offset(a,gap),g=offset(b,22+(k%4)*9)
  return [a,f,{x:f.x,y},{x:g.x,y},g,b]
 }
 if(a.dx===b.dx){
  const x=a.dx>0?Math.max(a.x,b.x)+gap:Math.min(a.x,b.x)-gap
  return [a,{x,y:a.y},{x,y:b.y},b]
 }
 const f=offset(a,gap),g=offset(b,20),y=(a.y+b.y)*.5
 return [a,f,{x:f.x,y},{x:g.x,y},g,b]
}
export const pointLabel=(p:Project,key:string)=>{
 const t=terminal(key)
 return owner(key)==='b'?pinText(boardFor(p.board),t):(p.parts.find(x=>x.id===owner(key))?.name||'')+' · '+t
}
