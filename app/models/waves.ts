import {clamp} from './schema'
import type {Field,Signal,SignalMap,TracePoint,Model} from './schema'
export const canVary=(m:Model)=>['analog','logic','switch','button','joy','i2c','dht','ds18','hx','spi','sonar','multi'].includes(m.driver)
export const quantize=(v:number,f:Field)=>+clamp(f.min+Math.round((v-f.min)/f.step)*f.step,f.min,f.max).toFixed(6)
export const binary=(f:Field)=>f.min===0&&f.max===1&&f.step===1
export const sampleLimit=600
const guard=(n:any,lo:number,hi:number,d:number)=>Number.isFinite(n)?clamp(n,lo,hi):d
export function parseSignals(raw:any,m:Model):SignalMap|undefined{
 if(!canVary(m)||!raw||typeof raw!=='object')return
 const map:SignalMap={}
 m.fields.forEach((f,i)=>{
  const t=raw[i]
  if(!t||!['sine','triangle','pulse','noise','trace'].includes(t.shape))return
  const w:Signal={shape:t.shape,low:guard(t.low,f.min,f.max,f.min),high:guard(t.high,f.min,f.max,f.max),period:Math.round(guard(t.period,40,86400000,4000)),duty:Math.round(guard(t.duty,1,99,50))}
  if(w.shape==='trace'){
   if(!Array.isArray(t.points))return
   let last=-1
   const pts:TracePoint[]=[]
   for(const a of t.points.slice(0,sampleLimit)){
    if(Array.isArray(a)&&Number.isFinite(a[0])&&Number.isFinite(a[1])&&a[0]>last&&a[0]<86400001&&a[0]>=0){
     pts.push([a[0],quantize(a[1],f)]);last=a[0]
    }
   }
   if(pts.length<2)return
   w.points=pts;w.label=String(t.label||'Запись').slice(0,56)
  }
  map[i]=w
 })
 return Object.keys(map).length?map:undefined
}
export function sampleSignal(w:Signal,f:Field,ms:number){
 const phase=(ms%w.period)/w.period
 let a=0
 if(w.shape==='trace'&&w.points?.length){
  const pts=w.points,last=pts.at(-1)!
  const time=phase*last[0]
  let i=0,j=pts.length-1
  while(j>i+1){const k=(i+j)>>1;if(pts[k][0]<=time)i=k;else j=k}
  const [x,y]=pts[i],[x2,y2]=pts[j]
  return binary(f)?y:quantize(y+(y2-y)*clamp((time-x)/(x2-x||1),0,1),f)
 }
 if(w.shape==='sine')a=(1-Math.cos(phase*Math.PI*2))*.5
 if(w.shape==='triangle')a=1-Math.abs(phase*2-1)
 if(w.shape==='pulse')a=phase*100<w.duty?1:0
 if(w.shape==='noise'){
  let n=Math.floor(ms/w.period)+13
  n=Math.imul(n^(n>>>16),0x7feb352d);n=Math.imul(n^(n>>>15),0x846ca68b)
  a=((n^(n>>>16))>>>0)/4294967296
 }
 return quantize(w.low+(w.high-w.low)*a,f)
}
export type Series={label:string;points:TracePoint[]}
function strip(points:TracePoint[]){
 if(points.length<=sampleLimit)return points
 return Array.from({length:sampleLimit},(_,i)=>points[Math.round(i*(points.length-1)/(sampleLimit-1))])
}
export function traceSpec(series:Series,f:Field):Signal{
 const data=strip(series.points)
 if(data.length<2)throw Error('Для записи нужны хотя бы два числа.')
 const first=data[0][0]
 const duration=Math.max(40,Math.min(86400000,Math.round(data.at(-1)![0]-first)))
 const regular=data.at(-1)![0]<=first||data.some(([t],i)=>i&&data[i-1][0]>=t)
 const points:TracePoint[]=data.map(([t,v],i)=>[regular?100*i:Math.round(1000*(t-first)*duration/(data.at(-1)![0]-first))/1000,quantize(v,f)])
 if(regular)points.push([100*points.length,points.at(-1)![1]])
 else {
  const d=points.at(-1)![0]
  const dt=Math.max(1,Math.min(5000,Math.round(d/(points.length-1))))
  if(d+dt<=86400000)points.push([d+dt,points.at(-1)![1]])
 }
 const compact=strip(points).filter(([t],i,arr)=>!i||t>arr[i-1][0])
 if(compact.length<2)throw Error('Не удалось прочитать время записи.')
 return {shape:'trace',label:series.label.slice(0,56),low:f.min,high:f.max,period:Math.round(compact.at(-1)![0]),duty:50,points:compact}
}
function columns(line:string,sep:string){
 const row:string[]=[];let s='',quotes=false
 for(let i=0;i<line.length&&row.length<36;i++){
  const c=line[i]
  if(c==='"'){
   if(quotes&&line[i+1]==='"'){s+='"';i++}else quotes=!quotes
  }else if(c===sep&&!quotes){row.push(s.trim());s=''}
  else s+=c
 }
 row.push(s.trim())
 return row
}
export function decodeCSV(text:string):Series[]{
 const lines=text.replace(/^\uFEFF/,'').trim().split(/\r\n?|\n/).filter(s=>s.trim()!=='')
 if(lines.length<2)throw Error('В таблице слишком мало данных.')
 const sep=lines[0].includes(';')?';':lines[0].includes('\t')?'\t':','
 const first=columns(lines[0],sep)
 const number=(s:string)=>s?.length&&/^[+-]?(?:\d+[.,]?\d*|[.,]\d+)(?:[eE][+-]?\d+)?$/.test(s)?Number(s.replace(',','.')):NaN
 const header=first.some(s=>s!==''&&!Number.isFinite(number(s)))
 const tick=header&&first.length>1&&/^(?:время|time|ms|мс|сек|sec|t$)/i.test(first[0])
 const toMs=tick&&/(?:[ ,(](?:с|s|sec|сек)\)?$|^сек|^sec)/i.test(first[0])?1000:1
 const out:Series[]=first.map((key,i)=>({label:(header&&key?key:'Канал '+(i+1)).slice(0,56),points:[]}))
 for(let i=header?1:0;i<lines.length;i++){
  const row=columns(lines[i],sep)
  const time=tick?number(row[0])*toMs:i*100
  if(!Number.isFinite(time))continue
  for(let k=tick?1:0;k<out.length;k++){
   const v=number(row[k])
   if(Number.isFinite(v))out[k].points.push([time,v])
  }
 }
 const all=out.filter(c=>c.points.length>=2)
 if(!all.length)throw Error('В таблице нет столбца с двумя или более числами.')
 return all.map(({label,points})=>({label,points:strip(points)}))
}
export function fromPort(rows:{time:number;values:Record<string,number>}[]):Series[]{
 const names=Array.from(new Set(rows.flatMap(r=>Object.keys(r.values)))).slice(0,24)
 return names.map(label=>({label,points:rows.filter(r=>Number.isFinite(r.values[label])).map(r=>[r.time,r.values[label]] as TracePoint)})).filter(s=>s.points.length>1)
}
