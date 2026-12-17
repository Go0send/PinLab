import React from 'react'
import {seq,paint,at,Chip,Smd,Hole,Tact,Indicator,Mark,Pad,color} from './shared'
import {Grouped} from './Grouped'
import {model,keypadKeys} from '../data/catalog'
import type {Part,Model,Visual} from '../models/schema'
import {clamp} from '../models/schema'
export function partPads(m:Model,right=false){
 const gap=Math.min(19,(m.h-22)/Math.max(1,m.pins.length-1))
 return m.pins.map((q,i)=>({
  x:m.art==='res'?i?m.w-6:6:right?m.w-8:8,
  y:m.art==='res'?m.h/2:m.h/2+gap*(i-(m.pins.length-1)/2),
  pin:q.id,dir:m.art==='res'?i?1:-1:right?1:-1
 }))
}
function Bulb({x,y,c,power,s=1}:{x:number;y:number;c:string;power:number;s?:number}){
 const on=power>0
 return <g transform={`translate(${x} ${y}) scale(${s})`}>
  {on&&seq(7).map(i=><circle key={i} r={25+i*5} fill={c} opacity={Math.min(1,power)*.057}/>)}
  <path d="M-8 12V37H-4V13M7 10V36H11V10" fill={paint('metal')} stroke="#2d3136"/>
  <path d="M-22 14V-5A22 22 0 0 1 22 -5V14Z" fill="#12171e" stroke="#131d28" strokeWidth="2"/>
  <path d="M-22 16V-5A22 22 0 0 1 22 -5V16Z" fill={c} opacity={.59+.41*power}/>
  <path d="M-10 14V-5L-2 2H10V14M11 0V-8" stroke="#ffe8b5" strokeWidth="2.6" fill="none" opacity={on?.55:.39}/>
  <rect x="-24.5" y="12" width="49" height="9" rx="3" fill={c} stroke="#161c22" strokeWidth=".7"/>
  <rect x="-22" y="14" width="44" height="1.7" rx="1" fill="#fff" opacity=".38"/>
  <path d="M-18 10V-6A18 18 0 0 1 14 -17L-8 5Z" fill={paint('glass')} opacity=".8"/>
  {on&&<><circle cy="-3" r={18} fill="#fff8d7" opacity={power*.42}/><circle cy="-3" r={10} fill="#fff" opacity={power*.74}/></>}
  <ellipse cx="-11" cy="-14" rx="4" ry="7" transform="rotate(36 -11 -14)" fill="#fff" opacity=".75"/>
 </g>
}
function Dial({x,y,v,encoder=false}:{x:number;y:number;v:number;encoder?:boolean}){
 return <g transform={at(x,y)}>
  <rect x="-32" y="-32" width={64} height={64} rx="7" fill={paint('metal')} stroke="#20252c"/>
  {[-1,1].flatMap(a=>[-1,1].map(b=><Hole key={a+':'+b} x={a*26} y={b*26} r={3}/>))}
  <circle r={30} fill="#e1e4dc" stroke="#090f17" strokeWidth={2}/>
  {seq(11).map(i=><path key={i} transform={`rotate(${-140+i*28})`} d="M0 -29V-24" stroke={i===5?'#f55432':'#1b2432'} strokeWidth={2}/>)}
  <g transform={`rotate(${encoder?v*15:-140+v*2.8})`}>
   <circle r={24} fill={paint(encoder?'metal':'knob')} stroke="#141a20" strokeWidth="2"/>
   {seq(22).map(i=><path key={i} d="M0 -22V-19" transform={`rotate(${i*360/22})`} stroke={encoder?'#687585':'#59616b'} strokeWidth="1.4"/>)}
   <circle r={17} fill={paint(encoder?'can':'darkmetal')} stroke="#101720" strokeWidth="1.2"/>
   <path d="M0 -21V-9" stroke={encoder?'#202934':'#f6fbf9'} strokeWidth="3.3" strokeLinecap="round"/>
  </g>
 </g>
}
function LedDigit({x,y,v,w=28,h=52,level=1}:{x:number;y:number;v:number;w?:number;h?:number;level?:number}){
 return <g transform={`translate(${x} ${y}) scale(${w/28} ${h/52}) skewX(-5)`}>
  {['M-8 -22H8','M11 -19V-3','M11 3V19','M-8 22H8','M-11 19V3','M-11 -3V-19','M-8 0H8'].map((d,i)=><path key={i} d={d} stroke={v&(1<<i)?'#ff453d':'#3e252a'} opacity={v&(1<<i)?.25+.75*level:1} strokeWidth="4.4" strokeLinecap="round"/>)}
  <circle cx="16" cy="21" r="2" fill={v&128?'#ff4834':'#40242a'}/>
 </g>
}
function Pixels({a}:{a?:number[]}){
 const data=React.useMemo(()=>{
  if(!a)return ''
  let d=''
  for(let i=0;i<Math.min(1024,a.length);i++){
   const k=a[i]
   if(!k)continue
   const x=i%128,y=(i>>7)*8
   for(let j=0;j<8;j++)if(k&(1<<j))d+='M'+x+' '+(y+j)+'h1v1h-1Z'
  }
  return d
 },[a])
 return <path fill="#8feaff" d={data}/>
}
function ColorPanel({m,r,x,w,h}:{m:Model;r:Visual;x:number;w:number;h:number}){
 const url=React.useMemo(()=>{
  const {bitmap,pw,ph}=r
  if(!bitmap||!pw||!ph)return ''
  const canvas=document.createElement('canvas')
  canvas.width=pw;canvas.height=ph
  const ctx=canvas.getContext('2d')!,frame=ctx.createImageData(pw,ph)
  for(let i=0;i<bitmap.length;i++){
   const k=bitmap[i]
   frame.data[i*4]=(k>>11)*255/31;frame.data[i*4+1]=((k>>5)&63)*255/63
   frame.data[i*4+2]=(k&31)*255/31;frame.data[i*4+3]=255
  }
  ctx.putImageData(frame,0,0)
  return canvas.toDataURL('image/png')
 },[r.bitmap,r.pw,r.ph])
 const dx=w-19,dy=h-38
 return <g transform={at(x-dx/2,19)}>
  <rect x={-5} y={-5} width={dx+10} height={dy+10} fill={paint('chip')} stroke="#06111c" strokeWidth={2} rx="4"/>
  <rect x={-1} y={-1} width={dx+2} height={dy+2} fill="#010a10" stroke="#394a60" rx="1"/>
  {url&&<image href={url} x="0" y="0" width={dx} height={dy} preserveAspectRatio="xMidYMid meet" style={{imageRendering:'pixelated'}}/>}
  <path d={`M0 0H${dx*.47}L0 ${dy*.61}Z`} fill="#d2ebff" opacity=".038"/>
  <Mark x={dx/2} y={-9} v={m.chip+'    ·    SPI'} s={7.8} bold space={.45}/>
  <rect x={dx/2-31} y={dy+6} width={62} height={11} fill="#ae6925" rx="1"/>
  {seq(20).map(i=><path key={i} d={`M${dx/2-29+i*3} ${dy+7}v9`} stroke="#fbba4c" strokeWidth="1.3"/>)}
 </g>
}
function Display({m,r,x,w,h}:{m:Model;r:Visual;x:number;w:number;h:number}){
 const y=h/2
 if(m.art==='tft')return <ColorPanel m={m} r={r} x={x} w={w} h={h}/>
 if(m.id==='oled32')return <>
  <rect x={x-69} y={y-25} width={138} height={50} rx={3} fill="#00060b" stroke="#556779" strokeWidth="1.4"/>
  <rect x={x-65} y={y-17} width="130" height="34" fill="#02111c"/>
  <g transform={at(x-64,y-16)}><Pixels a={r.pixels?.slice(0,512)}/></g>
  <Mark x={x} y={14} v="0.91    OLED     I²C" s={7.8} bold/>
  <rect x={x-23} y={h-19} width="46" height="13" rx="1" fill="#bc7e32"/>
 </> 
 if(m.art==='oled')return <>
  <rect x={x-69} y={y-42} width="138" height="84" rx={3} fill="#00060b" stroke="#556779" strokeWidth="1.4"/>
  <rect x={x-65} y={y-33} width="130" height="66" rx="1" fill="#02111c"/>
  <g transform={at(x-64,y-32)}><Pixels a={r.pixels}/></g>
  <path d={`M${x-66} ${y-39}h63l-72 60Z`} fill="#9be3fc" opacity=".045"/>
  <rect x={x-23} y={h-21} width="46" height="14" rx={1} fill="#ad6428" stroke="#1b191a"/>
  {seq(14).map(i=><path key={i} d={`M${x-20+i*3} ${h-20}v11`} stroke="#faac43" strokeWidth="1.25"/>)}
  <Mark x={x} y={14} v={m.id==='sh1106'?'1.3    SH1106     I²C':'0.96   OLED     I²C'} s={7.8} bold space={.35}/>
 </>
 if(m.art==='lcd'){
  const cols=m.id==='lcd'?16:20,rows=m.id==='lcd'?2:4
  const fw=w-13,fh=h-37,cw=(fw-17)/cols,ch=(fh-12)/rows
  return <>
   <rect x={x-fw/2-5} y={y-fh/2-5} width={fw+10} height={fh+10} rx={4} fill="#1d2526" stroke="#070b0d" strokeWidth="2"/>
   <rect x={x-fw/2} y={y-fh/2} width={fw} height={fh} rx={2} fill={r.value?'#124cb8':'#263849'} stroke="#38404b"/>
   {seq(rows).map(i=><g key={i}>{seq(cols).map(j=><g key={j}>
    <rect x={x-fw/2+8+j*cw} y={y-fh/2+7+ch*i} width={cw-1} height={ch-3} fill="#ffffff0c"/>
    <Mark x={x-fw/2+8+j*cw+cw/2} y={y-fh/2+6+ch*(i+.73)} v={r.text?.[i]?.[j]||' '} s={Math.min(cw*1.6,ch*.85)} c={r.value?'#dbfcff':'#8ba5b5'} bold/>
   </g>)}</g>)}
   <Mark x={x} y={h-5} v={m.id==='lcd'?'1602A':'2004A'} s={7} space={1}/>
  </>
 }
 if(m.art==='matrix'){
  const side=Math.min(w-6,110)
  return <g transform={at(x-side/2,y-side/2)}>
   <rect x="-3" y="-3" width={side+6} height={side+6} rx="3" fill="#151a20" stroke="#4d5966"/>
   {seq(64).map(i=>{const on=!!((r.segments?.[i>>3]||0)&(128>>(i%8)))&&!!r.value;return <circle key={i} cx={(i%8+.5)*side/8} cy={((i>>3)+.5)*side/8} r={side*.046} fill={on?'#fe4a46':'#442c30'} stroke={on?'#ff887d':'#21191f'}/>})}
   <Mark x={side/2} y={side+13} v="MAX7219" s={7.4}/>
  </g>
 }
 if(m.art==='seg'){
  const bits=(r.segments||[]).reduce((a,v,i)=>a|(v<<i),0)
  return <><rect x={x-34} y={y-57} width="68" height="114" rx="4" fill="#110e12"/><LedDigit x={x-2} y={y} v={bits} w={51} h={90}/></>
 }
 return <>
  <rect x={x-w/2+2} y={y-32} width={w-4} height={64} rx="3" fill="#190f14" stroke="#262128"/>
  {seq(4).map(i=><LedDigit key={i} x={x+(i-1.5)*33-1} y={y} v={r.segments?.[i]||0} w={25} level={r.value}/>)}
  {[-1,1].map(i=><circle key={i} cx={x-1} cy={y+i*9} r="2.2" fill={r.segments?.[1]&&r.segments[1]&128?'#f4453e':'#40242a'}/>)}
 </>
}
function Motor({art,x,y,r}:{art:string;x:number;y:number;r:Visual}){
 const angle=r.angle||0
 if(art==='servo')return <g transform={at(x,y)}>
  <rect x="-42" y="-33" width="84" height="70" rx={6} fill="#102e6a" stroke="#1a3065"/>
  <rect x="-37" y="-48" width={74} height={98} rx={4} fill={paint('blue')} stroke="#5cbbef"/>
  <circle cx={0} cy={-13} r={30} fill="#1565b1" stroke="#48a4de" strokeWidth="2"/>
  <circle cy={-13} r={22} fill="#124b98"/>
  <g transform={at(0,-13,angle-90)}>
   <path d="M-11 5L-7 -43Q0 -53 7 -43L11 5Z" fill={paint('can')} stroke="#8195aa"/>
   {seq(4).map(i=><circle key={i} cy={-18-7*i} r="2" fill="#344350"/>)}
   <circle r="13" fill={paint('pearl')} stroke="#7894a7"/><Hole x={0} y={0} r={6}/>
  </g>
  <rect x={-34} y="22" width="68" height="25" rx="1" fill="#193049" stroke="#6295c7"/>
  <Mark x={0} y={34} v="SG90" s={11} bold c="#f6bf55"/><Mark x={0} y={43} v="MICRO SERVO" s={6.8}/>
 </g>
 if(art==='fan')return <g transform={at(x,y)}>
  <rect x="-47" y="-47" width="94" height="94" rx="6" fill="#282d36" stroke="#707981"/>
  <circle r="43" fill="#0b1014" stroke="#4a535d"/>
  <g transform={at(0,0,angle)}>{seq(7).map(i=><path key={i} d="M-5 -9Q-25 -25 -8 -40Q3 -44 18 -37Q-4 -28 6 -10Z" transform={`rotate(${360*i/7})`} fill={paint('chip')} stroke="#7d8c99" strokeWidth=".75"/>)}</g>
  <circle r="14" fill={paint('knob')} stroke="#a9b9be"/><circle r="5" fill="#4a6276"/>
  {[-1,1].flatMap(i=>[-1,1].map(j=><Hole key={i+':'+j} x={i*40} y={j*40} r={4}/>))}
 </g>
 return <g transform={at(x,y)}>
  {art==='pump'?<><path d="M-47 20H39V-33" stroke="#b3d2e7" fill="none" strokeWidth={15}/><path d="M-47 20H39V-33" stroke={r.value?'#3ae7ff':'#627992'} fill="none" strokeWidth={8} strokeDasharray={r.value?'5 3':''}/></>:<rect x="-50" y="-24" width="100" height="48" rx="14" fill={paint('metal')} stroke="#506376"/>}
  <circle r="39" fill={paint('metal')} stroke="#444f63"/><circle r="31" fill={paint(art==='stepper'?'blue':'can')} stroke="#4d5a6c"/>
  <g transform={at(0,0,angle)}>
   {seq(6).map(i=><rect key={i} x="-3.3" y="-26" width="6.6" height="13" rx="3.3" fill="#223743" transform={`rotate(${60*i})`}/>)}
   <circle r="9" fill={paint('gold')}/><path d="M0 -7V-31" stroke="#ef592f" strokeWidth="4" strokeLinecap="round"/>
  </g>
  {art==='stepper'&&<Mark x={0} y={56} v="28BYJ-48" bold/>}
 </g>
}
function Strip({m,p,r,x,y,w}:{m:Model;p:Part;r:Visual;x:number;y:number;w:number}){
 const count=m.art==='rgbstrip'?6:p.count||8,ring=m.art==='ring',rows=ring?1:Math.ceil(count/12),cols=Math.ceil(count/rows),s=ring?clamp(290/count,5,17):Math.min(18,(w-5)/cols-2,60/rows-1)
 return <g transform={at(x,y)}>
  {ring?<><circle r="50" fill="none" stroke="#0a131c" strokeWidth="22"/><circle r="50" fill="none" stroke="#293b3e" strokeWidth="19"/><circle r={39} fill="none" stroke="#5d847c" strokeWidth={1}/></>:<rect x={-w/2} y={-(rows*(s+2)+8)/2} width={w} height={rows*(s+2)+8} rx={4} fill="#e5e9dd" stroke="#858c7d"/>}
  {seq(count).map(i=>{
   const a=2*Math.PI*i/count
   const c=m.art==='rgbstrip'&&r.rgb?'rgb('+r.rgb.join(',')+')':color(r.pixels?.[i]||0),lit=m.art==='rgbstrip'?r.rgb?.some(v=>v>0):!!r.pixels?.[i]
   return <g key={i} transform={ring?at(Math.sin(a)*50,-Math.cos(a)*50,i*360/count):at(((i%cols)-(cols-1)/2)*(w-5)/cols,(Math.floor(i/cols)-(rows-1)/2)*(s+2))}>
    <rect x={-s/2} y={-s/2} width={s} height={s} rx="1.2" fill="#f2f0e2" stroke="#828878"/>
    <circle r={s*.39} fill={lit?c:'#ccb587'} stroke="#888880" strokeWidth=".5"/>
    {lit&&<><circle r={s*.64} fill={c} opacity=".6"/><circle r={s*.9} fill={c} opacity=".26"/><circle r={s*.21} fill="white" opacity=".6"/></>}
   </g>
  })}
 </g>
}
function Resistance({value}:{value:number}){
 const colors=['#16191d','#6d432a','#da3636','#ec923f','#f3dc33','#23834c','#3466c9','#943ca2','#a59e95','#f8f6e8']
 const e=Math.floor(Math.log10(Math.max(1,value)))-1,n=Math.round(value/10**e)
 return <g transform={at(68,30)}>
  <path d="M-62 0H62" stroke={paint('metal')} strokeWidth={4}/>
  <path d="M-44 0V-9Q-43 -17 -31 -15L-23 -12H24L31 -15Q43 -17 44 -9V9Q43 17 31 15L24 12H-23L-31 15Q-43 17 -44 9Z" stroke="#693b1a" fill={paint('ceramic')}/>
  {[colors[Math.floor(n/10)],colors[n%10],e<0?paint('gold'):colors[e],paint('gold')].map((c,i)=><rect key={i} x={[-34,-19,-4,25][i]} y={i%3?-12:-14} width={7} height={i%3?24:28} fill={c}/>)}
  <path d="M-39 -8H39" stroke="#fff" opacity=".35" strokeWidth="3"/>
 </g>
}

function Sensor({m,p,x,y,w,r}:{m:Model;p:Part;x:number;y:number;w:number;r:Visual}){
 const art=m.art,h=m.h,active=!!p.values[0],lbl=m.chip||m.short
 switch(art){
  case 'dht':return <g transform={at(x,y)}>
   {seq(4).map(i=><path key={i} d={`M${-22.5+i*15} 25v29`} stroke={paint('metal')} strokeWidth="5"/>)}
   <rect x="-32" y="-57" width="64" height="99" rx="4" fill={p.type==='dht11'?'#1460ac':'#abb9c5'} stroke="#212b39"/>
   <rect x="-32" y="-61" width="64" height="98" rx="4" fill={p.type==='dht11'?paint('blue'):'#eef1eb'} stroke={p.type==='dht11'?'#6bc6ff':'#b0c1c6'}/>
   {seq(21).map(i=><rect key={i} x={-25+(i%3)*18} y={-49+Math.floor(i/3)*10} width="14" height="5.6" rx=".9" fill={p.type==='dht11'?'#0c3058':'#445460'} stroke={p.type==='dht11'?'#6cc6ff':'#bccbcf'} strokeWidth=".7"/>)}
   <Mark x={0} y={30} v={m.short} s={10} bold c={p.type==='dht11'?'#e7ebf4':'#687783'}/>
   <Smd x={0} y={60} w={14} h={6} label="103"/>
  </g>
  case 'sonar':return <g transform={at(x,y)}>
   <Mark x={0} y={-36} v="HC-SR04" s={9} bold space={1}/>
   <Chip x={0} y={36} w={25} h={12} pins={3} label="T1"/>
   {[-1,1].map(i=><g key={i} transform={at(i*33,-1)}>
    <circle r={31} fill="#071624" stroke="#92bbdd" strokeWidth="1.5"/><circle cy="-3" r={30} fill={paint('metal')}/>
    <circle cy="-3" r={25} fill="#1d262f" stroke="#738896" strokeWidth={2}/><circle cy="-3" r={21.5} fill="#526671"/><circle cy="-3" r={21.5} fill="url(#pl-vent)"/>
    <Mark x={0} y={42} v={i<0?'T':'R'} bold/>
   </g>)}
  </g>
  case 'ldr':return <g transform={at(x,y)}>
   <path d="M-25 -9h12v-8h14M-25 9h12v8h14" fill="none" stroke="#bca87c" strokeWidth="2"/>
   <circle cx="7" r="31" fill="#121a25" stroke="#b4a893" strokeWidth="1.5"/>
   <circle cx="7" cy="-2" r="29" fill="#d88144" stroke="#82422b"/>
   <circle cx="7" cy="-2" r="26" fill="#e1ae6d" stroke="#ffd99d" strokeWidth="1.2"/>
   <path d="M-13 9V-15H-7V13H0V-18H7V14H14V-18H21V9H27V-12" fill="none" stroke="#914322" strokeWidth="3.1" strokeLinejoin="round"/>
   {[-1,1].map(i=><circle key={i} cx={7+i*19} cy={-2} r={3.5} fill={paint('metal')}/>)}
   <Smd x={-28} y={0} a={90} cap w={20} h={8}/>
   <Mark x={3} y={42} v="LDR    AO" s={8.5} bold/>
   <Smd x={5} y={-40} w={18} h={7} label="103"/>
  </g>
  case 'pir':return <g transform={at(x,y)}>
   <circle r={42} fill="#819098" stroke="#dadecc"/><circle r={40} fill={paint('pearl')}/>
   {[11,20,29,36].map((k,i)=><g key={k}><circle r={k} stroke="#ffffff" opacity=".8" fill="none"/>{seq(i*4+10).map(j=><path key={j} d={`M0 ${k}v-8`} stroke="#8895a4" opacity=".4" transform={`rotate(${(360*j)/(i*4+10)+i*4})`}/>)}</g>)}
  </g>
  case 'rtc':case 'gas':case 'mic':return <g transform={at(x,y)}>
   <circle r={34} fill="#101c29"/><circle cy="-3" r={33} fill={paint('metal')} stroke="#838d91"/>
   <circle cy="-3" r={28} fill={art==='rtc'?paint('can'):'#687885'} stroke="#edf1ed"/>
   {art==='rtc'?<><Mark x={0} y={-6} v="+" c="#49575e" s={24}/><Mark x={0} y={10} v="CR2032" c="#49575e" s={8}/></>:<circle cy="-3" r={25} fill="url(#pl-vent)"/>}
   <Mark x={0} y={42} v={m.short} s={7.8} bold/>
  </g>
  case 'soil':case 'water':case 'rain':case 'flex':return <g transform={at(x,y)}>
   <rect x={-w/2+4} y={-30} width={w-8} height="60" rx="5" fill={art==='soil'?'#18231c':art==='water'?'#942735':'#163044'} stroke="#9eaa8e"/>
   {seq(16).map(i=><path key={i} d={`M${-w/2+11+i*(w-22)/15} ${i%2?-26:26}v${i%2?44:-44}`} stroke={paint('gold')} strokeWidth={3}/>)}
   <Mark x={0} y={42} v={m.short} bold/>
  </g>
  case 'fsr':case 'piezo':case 'touch':return <g transform={at(x,y)}>
   <circle r={32} fill={art==='piezo'?paint('gold'):'#131e2c'} stroke="#9db9ca" strokeWidth="2"/>
   <circle r={25} fill={art==='piezo'?paint('pearl'):art==='touch'&&active?'#e56456':'#364857'} stroke="#879aaa" strokeWidth="2"/>
   {art==='touch'?<Mark x={0} y={4} v="TOUCH" s={11} bold/>:seq(6).map(i=><circle key={i} r={3+i*3} fill="none" stroke="#849ba1"/>)}
  </g>
  case 'probe':case 'transistor':case 'ir':case 'reed':case 'tilt':case 'bead':case 'float':case 'limit':case 'slot':return <g transform={at(x,y)}>
   {seq(3).map(i=><path key={i} d={`M${i*11-11} 0v30`} stroke={paint('metal')} strokeWidth="3"/>)}
   {art==='ir'?<><rect x="-28" y="-31" width="56" height="43" rx="4" fill={paint('chip')}/><circle cy="-10" r="17" fill="#140f20" stroke="#444154"/><ellipse cx="-5" cy="-16" rx="6" ry="3" fill="#abbdff" opacity=".28"/></>:art==='bead'?<circle cy={-5} r={17} fill="#ac4a2d" stroke="#db8e50" strokeWidth="4"/>:art==='slot'?<path d="M-26 -34h16v26h20v-26h16v50h-52Z" fill={paint('chip')} stroke="#8899a6"/>:art==='transistor'?<path d="M-22 8V-17Q-21 -38 0 -38Q21 -38 22 -17V8Z" fill={paint('chip')} stroke="#72787b"/>:art==='limit'?<><rect x="-32" y="-15" width="64" height="35" rx="3" fill="#3c444d"/><path d={active?'M-28 -18H23':'M-28 -18L22 -34'} stroke="#d3d5d8" strokeWidth="5"/><circle cx={22} cy={active?-17:-32} r={7} fill={paint('metal')}/></>:<rect x={-27} y={-23} width={54} height={27} rx={10} stroke="#8a999b" fill={paint(art==='reed'?'glass':'metal')}/>}
   <Mark x={0} y={h/2-5} v={m.short} s={7}/>
  </g>
  case 'rfid':case 'gps':case 'radio':case 'hx':return <g transform={at(x,y)}>
   {art==='rfid'?<>{seq(5).map(i=><rect key={i} x={-52+i*3} y={-68+i*3} width={104-i*6} height={136-i*6} rx="10" stroke="#bd9b5b" fill="none" strokeWidth={1.6}/>)}<Chip x={0} y={0} w={41} h={41} pins={8} quad a={45} label="RC522"/></>:art==='gps'?<><rect x="-34" y="-37" width="68" height="68" rx="8" fill={paint('ceramic')}/><rect x="-28" y="-31" width="56" height="56" rx="4" fill="#dacac5"/><circle r={4} fill="#96918e"/></>:<><Chip x={-18} y={-5} w={38} h={34} pins={7} label={art==='hx'?'HX711':'BT'}/>{seq(4).map(i=><path key={i} d={`M${9+i*9} -27v42h5v-42Z`} stroke="#d6b66f" fill="none" strokeWidth="1.6"/>)}</>}
   <Mark x={0} y={h/2-10} v={m.short} s={8} bold/>
  </g>
  default:return <g transform={at(x,y)}>
   {[-1,1].map(i=><g key={i}><Smd x={i*31} y={-14} a={90} w={17} h={7} cap/><Smd x={i*31} y={10} a={90} w={16} h={7} label="103"/></g>)}
   <Chip x={0} y={-4} w={34} h={32} pins={6} label={lbl.slice(0,7)}/>
   <Smd x={0} y={-29} w={20} h={8} cap/>
   <Mark x={0} y={h/2-11} s={Math.min(10,116/lbl.length)} v={lbl.slice(0,16)} bold/>
   <Indicator x={-28} y={24} r={2.2} on={!!r.value}/>
  </g>
 }
}
type Props={part:Part;visual?:Visual;right?:boolean;on?:boolean;preview?:boolean}
export const ModuleArt=React.memo(function ModuleArt({part:p,visual:r={},right=false,on=false,preview=false}:Props){
 const m=model(p),art=m.art,W=m.w,H=m.h
 const narrow=m.pins.length<=2,w=W-(narrow?23:34),x=(right?3:W-w-3)+w/2,y=H/2
 const naked=['ring','bare','res','servo','fan','motor','stepper','pump','strip','rgbstrip'].includes(art)
 const colorName=art==='tft'?'crimson':art==='oled'?'navy':art==='button'?'board':art==='lcd'||art==='pir'||art==='rtc'?'green':['chip','switch','mic','analog','transistor'].includes(art)?m.id.charCodeAt(0)%3===1?'indigo':m.id.charCodeAt(1)%3?'pcb':'crimson':['ldr','seg','keypad','water'].includes(art)?'crimson':art==='sonar'?'nano':'navy'
 const active=!!p.values[0]
 const ledC=r.rgb?.some(z=>z>0)?'rgb('+r.rgb.join(',')+')':p.color||'#ff5347'
 const value=r.value??0
 const cx=x
 const render=()=>{
  if(m.gpio)return <Grouped m={m} c={p} r={r} x={x} preview={preview}/>
  if(m.group==='Экраны')return <Display m={m} r={r} x={x} w={w} h={H}/>
  if(['servo','motor','fan','stepper','pump'].includes(art))return <Motor art={art} x={x} y={y} r={r}/>
  if(['strip','rgbstrip','ring'].includes(art))return <Strip m={m} p={p} r={r} x={x} y={y} w={w}/>
  switch(art){
   case 'led':case 'rgb':case 'bare':return <>
    <Bulb x={cx} y={y-6} c={ledC} power={art==='rgb'?(r.rgb?Math.max(...r.rgb)/255:0):value} s={art==='bare'?1.1:.98}/>
    {art!=='bare'&&<><Smd x={cx} y={H-15} w={23} h={9} label="331"/><Mark x={cx} y={12} v={art==='rgb'?'RGB':'LED'} bold s={8.5} space={1.2}/></>}
   </>
   case 'lamp':return <g transform={at(x,y)}>
    {value>0&&<circle r="49" fill={ledC} opacity={value*.23}/>}
    <path d="M-14 20C-14 6 -33 6 -33 -14A33 32 0 0 1 33 -14C33 6 14 6 14 20Z" fill={ledC} opacity={.32+value*.68} stroke="#ffe0a6" strokeWidth="3"/>
    <path d="M-7 20L-12 -11L0 -4L12 -11L7 20" fill="none" stroke="#fffacc" strokeWidth="2"/>
    {seq(4).map(i=><rect key={i} x="-15" y={18+i*6} width={30} height={5} rx="2" fill={paint('metal')}/>)}
   </g>
   case 'button':return <><Tact x={x} y={y-1} c={p.color||'#fa5040'} s={1.69} pressed={active}/><Mark x={x} y={H-5} v="PUSH" s={7} space={1.1}/></>
   case 'pot':case 'encoder':return <><Dial x={x} y={y-3} v={p.values[0]} encoder={art==='encoder'}/><Mark x={x} y={H-7} v={art==='pot'?'B10K':'KY-040'} bold s={8}/></>
   case 'switch':case 'slider':return <g transform={at(x,y)}>
    <rect x={-w/2+5} y="-18" width={w-10} height="36" rx="4" fill={paint('metal')}/><rect x={-w/2+10} y="-12" width={w-20} height="24" rx={3} fill="#0c141b"/>
    <rect x={(-.5+(art==='switch'?+active:p.values[0]/100))*(w-45)-13} y="-16" width={26} height={32} fill={paint('chip')} stroke="#8e9ba8" rx="2"/>
    <path d={`M${(-.5+(art==='switch'?+active:p.values[0]/100))*(w-45)} -12v24`} stroke={active?'#68f3bc':'#f1f3ea'} strokeWidth="3"/>
    <Mark x={0} y={30} v={art==='switch'?'OFF     ON':'10K'} s={8}/>
   </g>
   case 'joy':return <g transform={at(x,y)}>
    <rect x="-42" y="-42" width="84" height="84" rx="8" fill={paint('metal')}/><circle r={37} fill="#121820" stroke="#788593" strokeWidth="2"/>
    <g transform={at((p.values[0]-50)*.29,(p.values[1]-50)*.29)}><circle r={32} stroke="#11141c" strokeWidth={3} fill={paint('knob')}/><circle r={23} fill="none" stroke="#53606e" strokeWidth="1.6"/><path d="M-12 0H12M0 -12V12" stroke="#6b7989" strokeWidth={2}/></g>
    <Mark x={0} y={58} v="XY   SW" s={8} bold/>
   </g>
   case 'keypad':return <g transform={at(x,y)}>
    {seq(16).map(i=><g key={i} transform={at((i%4-1.5)*31,((i>>2)-1.5)*39)}>
     <rect x="-14" y="-16" width="28" height="33" rx="5" fill={p.values[0]===i+1?'#23ab89':i%4===3||i===12||i===14?'#e15139':'#e6eced'} stroke="#0f243c"/>
     <Mark x={0} y={5} s={16} bold v={keypadKeys[i]} c={p.values[0]===i+1||i%4===3||i===12||i===14?'#fff':'#233141'}/>
    </g>)}
   </g>
   case 'buzzer':return <g transform={at(x,y)}>
    <circle r={32} fill="#0b0e13" stroke="#566578" strokeWidth="2"/><circle cy={-5} r={31} fill={paint('chip')} stroke="#0c0f13" strokeWidth="2"/>
    <circle cy={-6} r={8} fill="#07090b" stroke="#454f57" strokeWidth="2"/><Mark x={0} y={17} v="+" bold s={14}/>
    {r.tone?seq(3).map(i=><circle key={i} cy={-4} r={36+i*5} fill="none" stroke="#fde379" strokeWidth="2" opacity={1-i*.27}/>):null}
   </g>
   case 'relay':return <g transform={at(x,y)}>
    <rect x={-47} y="-32" width={63} height={64} rx="3" fill={paint('blue')} stroke="#63b2ff"/>
    <Mark x={-16} y={-12} s={10} v="RELAY" bold/><Mark x={-16} y={3} s={8} v="5V DC"/><Mark x={-16} y={18} v={value?'ON':'OFF'} s={9} bold/>
    <rect x={21} y={-36} width="27" height="72" rx="3" fill={paint('green')} stroke="#50cca4"/>
    {seq(3).map(i=><g key={i} transform={at(34,i*23-23)}><circle r={9} fill={paint('metal')}/><path d="M-6 4L6 -4" stroke="#454e59" strokeWidth="2.6"/></g>)}
    <Indicator x={-16} y={-39} on={!!value}/>
   </g>
   case 'supply':return <g transform={at(x,y)}>
    <rect x={-48} y={-40} width={96} height={26} rx="4" fill="#192530" stroke="#688298"/>
    <Mark x={0} y={-22} v="5.0 V   3.3 V" c={on?'#63faa2':'#82a397'} s={11} bold/>
    {[-33,0,33].map((n,i)=><g key={i} transform={at(n,6)}>
     <circle r={13.5} fill={paint('chip')} stroke="#657585"/><circle cy="-2" r="11" fill={paint('metal')}/>
     <path d="M-6 -2H6M0 -8V4" stroke="#4b5c69" strokeWidth="1.7"/>
    </g>)}
    <rect x="-45" y="26" width="90" height="19" rx="3" fill={paint('green')} stroke="#71cbb8"/>
    <Mark x={0} y={39} v="DC     POWER" s={9} bold space={1}/>
   </g>
   case 'res':return <Resistance value={p.resistance||330}/>
   case 'meter':return <>
    <rect x={x-50} y={y-23} width={100} height={46} rx={4} fill="#0a141e" stroke="#496274"/>
    <Mark x={x} y={y+7} s={20} v={r.value==null?'— V':r.value.toFixed(2)+'V'} c="#59f9d3" bold/>
   </>
   case 'bar':case 'shift':return <g transform={at(x,y)}>
    {art==='shift'&&<Chip x={0} y={-13} w={28} h={73} a={90} pins={8} label="595"/>}
    {seq(8).map(i=><g key={i} transform={art==='shift'?at(13*i-45,25):at(0,65-i*18)}>
     <rect x={art==='shift'?-5:-28} y="-6" width={art==='shift'?10:56} height={12} rx={2} fill={i>5?'#ff6655':i>3?'#ffc830':'#64f599'} opacity={r.segments?.[i]?1:.21} stroke="#e1e7f2"/>
    </g>)}
   </g>
   default:return <Sensor m={m} p={p} x={x} y={y} w={w} r={r}/>
  }
 }
 const pads=partPads(m,right)
 return <g>
  {!naked&&<>
   <rect x=".3" y="3" height={H} width={W} rx="7" fill="#080d12" stroke="#000815" strokeWidth="2"/>
   <rect width={W} height={H} rx="7" fill={paint(colorName)} stroke="#819db2" strokeOpacity=".7" strokeWidth="1.2"/>
   <rect x={3} y={3} width={W-6} height={H-6} rx="5" fill="none" stroke="#e7f4f4" opacity=".18"/>
   {pads.map((q,i)=><path key={i} d={`M${q.x} ${q.y}h${q.dir*-22}l${q.dir*-8} ${i%2?8:-8}H${x}`} stroke="#c6e8df" fill="none" opacity=".21" strokeWidth="1.5"/>)}
   {[8,H-8].map(py=><Hole key={py} x={right?8:W-8} y={py} r={4.5}/>)}
   {m.pins.length<=4&&H>=90&&art!=='oled'&&art!=='lcd'&&<Indicator x={right?W-9:9} y={10} on={on} color="#6ffbaa" r={2.1}/>}
  </>}
  {render()}
  {pads.map(({x:xx,y:yy,dir,pin},i)=><g key={i}>
    <Pad x={xx} y={yy} r={5.5} square/>
    {art!=='res'&&<Mark x={xx-dir*8.6} y={yy+2.7} anchor={dir===1?'end':'start'} s={pin.length>3?6.6:pin.length===3?7.2:8} v={pin} bold c={pin==='VCC'?'#ffd3b3':'#f2f7f5'}/>}
  </g>)}
 </g>
})
export function Mini({type,custom,part}:{type?:string;custom?:Model;part?:Part}){
 const m=custom||part&&model(part)||requireModel(type!)
 const p:Part=part||{id:'p',type:m.id,custom,name:m.short,rotation:0,values:m.fields.map(f=>f.initial),count:m.count,color:m.color,x:0,y:0}
 const v:Visual=m.driver==='pixel'?{pixels:seq(64).map(i=>[0xff786b,0xffd55b,0x68f587,0x30ddde,0x749fff,0xce7aff][i%6])}:m.driver==='rgb'?{rgb:[45,219,248]}:m.driver==='tm'?{value:1,segments:[6,91,79,102]}:m.driver==='matrix'?{value:1,segments:[0,102,255,255,126,60,24,0]}:m.driver==='lcd'?{value:1,text:['  Hello, world!','     PinLab']}:m.driver==='servo'?{angle:52}:m.driver==='led'?{value:.45}:{}
 return <svg className="mini" viewBox={`-8 -8 ${m.w+16} ${m.h+19}`} aria-hidden="true"><ModuleArt part={p} visual={v} preview/></svg>
}
import {byId} from '../data/catalog'
function requireModel(t:string){return byId[t]||byId.led}

