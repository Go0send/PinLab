import React from 'react'
import {seq,paint,at,Chip,Smd,Hole,Tact,Indicator,Mark,Pad,color} from './shared'
import type {Part,Model,Visual} from '../models/schema'
import {clamp} from '../models/schema'

export function Grouped({m,c,r,x,preview}:{m:Model;c:Part;r:Visual;x:number;preview:boolean}){
 const y=m.h/2,ports=m.gpio!
 const value=(i:number)=>{
  const port=ports[i]
  if(port.index!==undefined){
   const f=m.fields[port.index]
   return clamp((c.values[port.index]-f.min)/(f.max-f.min),0,1)
  }
  return r.gpio?.[i]??(preview?+(i===0):0)
 }
 if(m.art==='lights')return <g transform={at(x,y)}>
  <rect x={-23} y={-73} width={46} height={146} fill="#111a24" stroke="#304753" rx={8}/>
  {['#ff3e47','#ffbf24','#42ef8d'].map((col,i)=>{
   const level=value(i)
   const op=preview?.75:.22+.78*level
   return <g transform={at(0,(i-1)*46)} key={i}>
    <circle r={20} fill="#12151b" stroke="#869aaa" strokeWidth="1.1"/>
    <circle r={17} fill={col} opacity={op}/>
    <circle r={13.5} fill={col} opacity={op} stroke="#ffffff50"/>
    {!!level&&<><circle r={28} fill={col} opacity={.12*level}/><circle r={10} fill="#fff" opacity={level*.38}/></>}
    <path d="M-11 -7A14 14 0 0 1 4 -12" fill="none" stroke="#ffffff8a" strokeWidth={2.5} strokeLinecap="round"/>
   </g>
  })}
 </g>
 if(m.art==='relays')return <g transform={at(x,y)}>
  {ports.map((p,i)=><g key={i} transform={at(0,(i-(ports.length-1)/2)*45)}>
   <rect x="-41" y="-20" width="57" height="40" fill={paint('blue')} rx="3" stroke="#73b3df"/>
   <Mark x={-13} y={-4} s={7.8} v="5V DC" bold/><Mark x={-13} y={8} v={value(i)?'ON':'OFF'} s={9} bold/>
   <Smd x={-53} y={9} w={14} h={6}/><Indicator x={-53} y={-5} on={!!value(i)} r={3}/>
   <rect x={22} y={-21} width={31} height={42} rx={3} fill={paint('green')} stroke="#468f72"/>
   {seq(3).map(k=><g key={k} transform={at(37,(k-1)*13)}><circle r={5.6} fill={paint('metal')}/><path d="M-4 3L4 -3" stroke="#2a3d4d" strokeWidth="1.5"/></g>)}
  </g>)}
 </g>
 if(m.art==='keys4')return <g transform={at(x,y)}>
  {ports.map((q,i)=><g transform={at((i%2-.5)*47,(Math.floor(i/2)-.5)*55)} data-channel={q.index} key={i}>
   <rect x="-21" y="-22" width="42" height="48" fill="transparent"/>
   <Tact x={0} y={-3} s={1.04} c={['#e74b42','#428def','#57ba88','#f0b345'][i]} pressed={!!value(i)}/>
   <Mark v={q.id} x={0} y={23} s={8} bold/>
  </g>)}
 </g>
 if(m.art==='dip')return <g transform={at(x,y)}>
  <rect x="-39" y="-79" width="78" height="158" fill={paint('crimson')} rx="4" stroke="#fa888c"/>
  <Mark v="ON" x={16} y={-69} s={8} bold/>
  {ports.map((q,i)=><g key={i} transform={at(1,(i-3.5)*17+4)} data-channel={q.index}>
   <rect x="-32" y="-8" width="64" height="16" fill="transparent"/>
   <Mark v={String(i+1)} x={-27} y={3} s={9} bold/>
   <rect x="-17" y="-7" width="43" height="14" fill="#621e2e" stroke="#a83143" rx="1"/>
   <rect x={value(i)?6:-16} y="-6" width="19" height="12" rx="2" fill={paint('pearl')}/>
   {seq(4).map(n=><path key={n} d={`M${(value(i)?11:-11)+3*n} -4v8`} stroke="#929da7" strokeWidth=".9"/>)}
  </g>)}
 </g>
 return <g transform={at(x+4,y)}>
  <rect x="-60" y={-m.h/2+15} width="120" height={m.h-26} rx={5} stroke="#5d7180" fill="#111c27"/>
  <Mark x={0} y={-m.h/2+11} v={m.id==='custom'?'GPIO':m.short.slice(0,18)} s={7.8} bold/>
  {ports.map((q,i)=>{
   const z=value(i),binary=q.mode==='button'||q.mode==='in',input=q.index!==undefined
   return <g key={i} transform={at(0,(i-(ports.length-1)/2)*20+2)} data-channel={binary?q.index:undefined}>
    <rect x="-56" y="-9" width="112" height="18" fill="#253442" rx="2"/>
    <Mark x={-51} y={3} v={q.id} s={8} anchor="start" bold/>
    <rect x="-15" y="-2.5" width="49" height="5" rx="2" fill="#09121a"/>
    <rect x="-15" y="-2.5" width={49*z} height="5" rx="2" fill={input?'#58d8ba':'#f6ba62'}/>
    <Indicator x={45} y={0} r={3.7} color={input?'#58d8ba':'#ffb545'} on={!!z}/>
   </g>
  })}
 </g>
}
