import React from 'react'
export const seq=(n:number)=>Array.from({length:n},(_,i)=>i)
export const color=(n:number)=>'#'+(n&0xffffff).toString(16).padStart(6,'0')
export const at=(x:number,y:number,a=0)=>`translate(${x} ${y}) rotate(${a})`
export function ArtDefs(){
 const gradients:Record<string,string[]>={
  metal:['#88959e','#eff3f5','#bbc4cb','#f3f5f4','#929eaa'],can:['#bcc4c8','#f1f3f4','#aebac4'],darkmetal:['#475158','#151b22','#353f49','#11161e'],
  gold:['#9f6929','#f3c26b','#fff5a8','#dda23c','#966124'],header:['#363d46','#161a22','#090b10'],chip:['#414852','#242830','#12161d'],
  board:['#2e3742','#1b232d','#101820'],navy:['#15537b','#12365c','#0a2645'],pcb:['#096d76','#085364','#0b3346'],
  nano:['#277ec5','#1153a0','#114683'],green:['#088868','#0c614e','#06433d'],crimson:['#d3434c','#a9283c','#762438'],indigo:['#685bc2','#49358c','#322c68'],
  ceramic:['#ddb174','#fbdd94','#b7814c'],screen:['#08141f','#08131e','#0f202c'],glass:['#ffffffaa','#ffffff25','#ffffff00'],
  body:['#d9e3ed','#aaafbc','#7c8b9b'],blue:['#319be9','#1776c4','#145499']
 }
 return <defs id="art-defs">
  {Object.entries(gradients).map(([id,stops])=><linearGradient key={id} id={'pl-'+id} x1="0%" y1="0%" x2="95%" y2={['metal','gold','darkmetal','ceramic'].includes(id)?'0%':'100%'}>{stops.map((s,i)=><stop key={i} offset={i/(stops.length-1)} stopColor={s}/>)}</linearGradient>)}
  <radialGradient id="pl-knob" fx="25%" fy="20%"><stop stopColor="#525b66"/><stop offset=".45" stopColor="#272e39"/><stop offset=".83" stopColor="#131921"/><stop offset=".95" stopColor="#303a48"/><stop offset="1" stopColor="#090c11"/></radialGradient>
  <radialGradient id="pl-pearl" fx="30%" fy="25%"><stop stopColor="#fff"/><stop offset=".6" stopColor="#cbd5e1"/><stop offset="1" stopColor="#818e99"/></radialGradient>
  <linearGradient id="pl-copper"><stop stopColor="#b87032"/><stop offset=".48" stopColor="#ffe4a8"/><stop offset=".72" stopColor="#da8e43"/><stop offset="1" stopColor="#955721"/></linearGradient>
  <pattern id="pl-vent" width="5" height="4" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="1" fill="#121924"/><circle cx="3.5" cy="3" r="1" fill="#121924"/></pattern>
 </defs>
}
export const paint=(name:string)=>'url(#pl-'+name+')'
export function Mark({x,y,v,s=8,c='#e1eced',bold=false,anchor='middle',rotate=0,space=0}:{x:number;y:number;v:string|number;s?:number;c?:string;bold?:boolean;anchor?:'middle'|'start'|'end';rotate?:number;space?:number}){
 return <text x={x} y={y} textAnchor={anchor} fontWeight={bold?700:500} fontFamily="JetBrains Mono,Consolas,monospace" fontSize={s} fill={c} letterSpacing={space} transform={rotate?`rotate(${rotate} ${x} ${y})`:undefined}>{v}</text>
}
export function Hole({x,y,r=5}:{x:number;y:number;r?:number}){
 return <g transform={at(x,y)}><circle r={r+1} fill="#07101b"/><circle r={r} fill={paint('metal')}/><circle r={r*.65} fill="#0b1017"/><path d={`M${-r*.4} ${-r*.82}l${r*.63} 0`} stroke="#fff" opacity=".8" strokeWidth=".8"/></g>
}
export function Pad({x,y,r=6,connected=false,square=false}:{x:number;y:number;r?:number;connected?:boolean;square?:boolean}){
 return <g transform={at(x,y)}>
  <rect x={-r-1} y={-r-1} width={r*2+2} height={r*2+2} rx={2} fill="#0c1016" stroke="#424c55" strokeWidth=".75"/>
  <rect x={-r+.5} y={-r+.5} width={r*2-1} height={r*2-1} rx={square?1:r} fill={paint('gold')}/>
  <rect x={-r*.56} y={-r*.56} width={r*1.12} height={r*1.12} rx={square?1:r} fill={connected?'#fff5b4':'#0d1218'} stroke="#78512b" strokeWidth=".8"/>
 </g>
}
export function Smd({x,y,w=10,h=5,a=0,cap=false,label}:{x:number;y:number;w?:number;h?:number;a?:number;cap?:boolean;label?:string}){
 return <g transform={at(x,y,a)}><rect x={-w/2-1} y={-h/2-1} width={w+2} height={h+2} rx="1" fill="#06090d" opacity=".75"/><rect x={-w/2} y={-h/2} width={w} height={h} rx=".6" fill={paint('metal')}/><rect x={-w*.32} y={-h/2} width={w*.64} height={h} fill={cap?'#c29863':'#151820'}/>{label&&<Mark x={0} y={h*.25} s={h*.6} v={label} c="#ccc"/>}</g>
}
export function Chip({x,y,w=30,h=30,pins=6,quad=false,label='',a=0}:{x:number;y:number;w?:number;h?:number;pins?:number;quad?:boolean;label?:string;a?:number}){
 return <g transform={at(x,y,a)}>
  {[0,180,...(quad?[90,270]:[])].map(rot=><g key={rot} transform={`rotate(${rot})`}>{seq(pins).map(i=>{
   const dx=rot%180?h:w,dy=rot%180?w:h
   return <rect key={i} x={dx/2-1} y={-dy*.44+dy*.88*i/pins} width={5} height={dy*.52/pins} fill={paint('metal')}/>
  })}</g>)}
  <rect x={-w/2} y={-h/2} width={w} height={h} rx="2" fill={paint('chip')} stroke="#070a0d" strokeWidth="1.5"/>
  <path d={`M${-w/2+1} ${h/2-2}v${-h+4}h${w-3}`} fill="none" stroke="#616c76" opacity=".6" strokeWidth=".8"/>
  <circle cx={-w*.35} cy={-h*.35} r={Math.min(1.7,w*.07)} fill="#0e1116"/>
  {label&&<Mark x={0} y={2} v={label} c="#a7b0bb" s={Math.min(w/(label.length*.65),7)}/>}
 </g>
}
export function Usb({x,y,w=43,h=35,flip=false}:{x:number;y:number;w?:number;h?:number;flip?:boolean}){
 return <g transform={at(x,y,flip?180:0)}>
  {seq(5).map(i=><rect key={i} x={-11+i*5} y={-h/2-5} width="2.7" height="10" fill={paint('gold')}/>)}
  <rect x={-w/2-3} y={-h/2+5} width={w+6} height={h*.5} rx="2" fill="#aab4bf"/>
  <rect x={-w/2} y={-h/2} width={w} height={h} rx="4" stroke="#444f56" fill={paint('metal')}/>
  <path d={`M${-w*.36} ${-h*.44}h${w*.72}M${-w*.38} ${h*.2}h${w*.76}`} fill="none" stroke="#fff" strokeWidth="1.2"/>
  {[-1,1].map(s=><rect key={s} x={s*w*.25-3} y={-h*.26} width={6} height={8} rx={1} fill="#44505b"/>)}
  <rect x={-w/2} y={h/2-9} width={w} height={10} rx="3" fill="#dae0e5" stroke="#8995a2"/>
  <rect x={-w/2+3} y={h/2-7.5} width={w-6} height={7} rx="2.5" fill="#212b37"/>
  <path d={`M${-w*.29} ${h/2-4}h${w*.58}`} stroke="#718291" strokeWidth="2"/>
 </g>
}
export function Tact({x,y,c='#1b222e',s=1,pressed=false}:{x:number;y:number;c?:string;s?:number;pressed?:boolean}){
 return <g transform={`translate(${x} ${y}) scale(${s})`}>
  {[-1,1].map(i=><rect key={i} x="-20" y={i*10-3} width="40" height="6" rx="1" fill={paint('metal')}/>)}
  <rect x="-16" y="-15" width="32" height="32" rx="4" fill="#0a1016"/>
  <rect x="-15" y="-16" width="30" height="30" rx="4" fill={paint('can')} stroke="#101720"/>
  {[-1,1].flatMap(i=>[-1,1].map(j=><circle key={i+':'+j} cx={i*10.8} cy={j*10.8-1} r="1.9" fill="#303941"/>))}
  <circle cy="-1" r="10.6" fill="#1c2531"/><circle cy="-1" r="9" fill={c} opacity=".7"/>
  <g transform={at(0,pressed?-1:-3.3)}><circle r="8.7" fill={c} stroke="#161c22" strokeWidth=".65"/><circle r="8.2" fill={paint('glass')} opacity=".39"/><path d="M-6 -4 Q-2 -10 6 -4" fill="none" stroke="#fff" opacity=".42" strokeWidth=".9"/></g>
 </g>
}
export function Indicator({x,y,on=true,color='#4cf8a7',r=3}:{x:number;y:number;on?:boolean;color?:string;r?:number}){
 return <g transform={at(x,y)}>
  <rect x={-r-1.6} y={-r*1.3} width={r*2+3.2} height={r*2.6} rx="1.1" fill="#0e131e" stroke="#889299" strokeWidth=".75"/>
  <rect x={-r} y={-r*1.1} width={r*2} height={r*2.2} rx=".6" fill={color} opacity={on?1:.27}/>
  {on&&<><circle r={r*2.6} fill={color} opacity=".15"/><circle r={r*1.8} fill={color} opacity=".29"/><circle r={r*.6} fill="white" opacity=".9"/></>}
 </g>
}
