import React from 'react'
import {seq,paint,at,Chip,Smd,Hole,Tact,Indicator,Mark,Pad,Usb} from './shared'
import {pinText,pinNum} from '../data/boards'
import type {Board} from '../models/schema'
export const boardPads=(b:Board)=>b.rows.flatMap((r,i)=>r.map((pin,j)=>{
 const len=r.length,spacing=Math.min(23,(b.height-50)/Math.max(1,len-1))
 return {x:i?b.width-10:10,y:Math.round(b.height/2+spacing*(j-(len-1)/2)),pin,dir:i?1:-1}
}))
function Shield({x,y,w,h,chip,small=false}:{x:number;y:number;w:number;h:number;chip:string;small?:boolean}){
 const ah=small?22:34
 return <g transform={at(x,y)}>
  <rect x={-w/2} y={0} width={w} height={h} fill="#172022" stroke="#718186" rx={2}/>
  <rect x={-w/2+2} y={2} width={w-4} height={ah-1} fill="#182326" stroke="#566054" strokeWidth=".7"/>
  <g transform={`translate(${-w/2+6} 5) scale(${(w-12)/80} ${(ah-8)/25})`}>
   <path d="M3 25V2H12V21H22V2H32V21H42V2H52V21H62V2H78V24M70 24V9H78" fill="none" stroke="#d6b66f" strokeWidth="2.9" strokeLinejoin="miter"/>
   <path d="M0 25H41M55 25H80" stroke="#988767" strokeWidth="2"/>
  </g>
  {[-1,1].map(side=><g key={side}>{seq(12).map(i=><g key={i}><rect x={side*w/2-3} y={ah+5+i*(h-ah-11)/12} width="6" height={Math.min(5,(h-ah-11)/17)} rx="1" fill={paint('gold')}/><rect x={side*w/2-1.6} y={ah+5+i*(h-ah-11)/12} width="3.2" height={Math.min(4,(h-ah-11)/20)} fill="#d5dacd"/></g>)}</g>)}
  {seq(10).map(i=><rect key={i} x={-w*.39+i*w*.083} y={h-4} width={4} height={7} rx="1" fill={paint('metal')}/>)}
  <rect x={-w/2+6} y={ah+4} width={w-12} height={h-ah-8} fill="#111922" rx="4"/>
  <rect x={-w/2+6} y={ah+2} width={w-12} height={h-ah-9} fill={paint('can')} stroke="#6c7d82" strokeWidth="1.5" rx="4"/>
  <rect x={-w/2+8.5} y={ah+4.5} width={w-17} height={h-ah-14} fill="none" stroke="#f8ffff" strokeWidth=".8" opacity=".8" rx="2.5"/>
  {seq(7).map(i=><path key={i} d={`M${-w*.36} ${ah+8+i*1.65}h${w*.72}`} stroke="#fff" opacity=".085"/>)}
  <g transform={at(0,ah+(h-ah)*.48)}>
   <Mark x={0} y={small?-6:-10} s={small?8:11.5} v={chip.replace('-WROOM-32','').replace('ESP-12F','ESP8266')} c="#47525b" bold space={.35}/>
   <Mark x={0} y={small?4:2} s={small?5.5:7} v={chip==='ESP32-WROOM-32'?'WROOM-32':chip==='ESP-12F'?'ESP-12F':'WROOM'} c="#66717b" space={1}/>
   {!small&&<>
    <Mark x={0} y={13} v="2.4 GHz" c="#64717c" s={6}/>
    <g transform={at(-w*.26,19)}>{seq(9).flatMap(i=>seq(5).map(j=>(i*j+i+j*4)%5<3?<rect key={i+' '+j} x={i*1.6} y={j*1.6} width="1.55" height="1.55" fill="#62707a"/>:null))}</g>
    <Mark x={9} y={26} v="RF" c="#73808b" s={9} bold space={1}/>
   </>}
  </g>
 </g>
}
function EspBody({b,on,led}:{b:Board;on:boolean;led:boolean}){
 const w=b.width,h=b.height,mid=w/2,compact=h<310,bare=['esp01','esp12','esp8285'].includes(b.id),mini=b.id==='c3'||b.id==='c6mini'
 const shieldH=compact?h*.43:Math.min(h*.395,166)
 const ya=shieldH+15
 return <>
  {mini?<g transform={at(mid,58)}>
   <Chip x={0} y={0} w={47} h={47} pins={8} quad a={45} label="ESP32"/>
   <Smd x={30} y={-28} w={23} h={12} cap/><Smd x={-28} y={-30} w={12} h={6}/><Mark x={0} y={48} s={10} v={b.id==='c3'?'C3 mini':'C6 mini'} bold/>
  </g>:<Shield x={mid} y={6} w={w-76} h={bare?h-25:shieldH} chip={b.chip} small={compact}/>}
  {!bare&&<>
   {!compact&&<>
    <g transform={at(mid,ya)}>
     <Smd x={-36} y={12} a={90} cap/><Smd x={-23} y={12} a={90}/><Smd x={-10} y={12} a={90} cap/>
     <Smd x={6} y={12} a={90} cap/><Smd x={21} y={12} a={90}/><Smd x={34} y={12} a={90} cap/>
     <rect x={-44} y={27} width={88} height={17} fill="#121921" opacity=".55" rx="2"/>
     <Mark x={0} y={39} v={b.id==='nodemcu'?'NodeMCU':b.id==='esp32'?'ESP32 DEVKIT':b.chip} s={10.2} c="#d9e3ea" bold space={.4}/>
    </g>
    <g transform={at(mid,h-131)}>
     {[-1,1].map(i=><g key={i} transform={at(i*33,-1)}>
      <Smd x={0} y={-18} w={13} h={6} label="103"/><Smd x={0} y={-8} w={13} h={6} cap/><Chip x={0} y={8} w={12} h={14} pins={3} a={90}/>
     </g>)}
     <Chip x={0} y={0} w={29} h={29} pins={7} quad label={b.id==='nodemcu'?'CH340':'CP2102'}/>
     <Smd x={0} y={27} w={18} h={6} label="472"/><Smd x={-32} y={27} w={12} h={6} cap/>
     <rect x={19} y={19} width={24} height={14} rx="4" fill={paint('metal')} stroke="#161d22"/>
     <Mark x={31} y={28} v="12.0" c="#4f5c69" s={6}/>
    </g>
   </>}
   {compact&&!mini&&<Chip x={mid} y={h-105} w={26} h={26} pins={6} label="CH340" quad/>}
   <g transform={at(mid,h-76)}>
    <Indicator x={-30} y={0} color="#ff503c" on={on} r={3.5}/><Indicator x={30} y={0} on={led} color="#32b5ff" r={3.5}/>
    {[-1,1].map(i=><g key={i}><Smd x={i*16} y={0} w={10} cap={i<0}/><Mark x={i*32} y={15} s={6.6} v={i<0?'PWR':'LED'}/></g>)}
   </g>
   <Tact x={mid-34} y={h-37} s={.74}/><Tact x={mid+34} y={h-37} s={.74}/>
   <Mark x={mid-34} y={h-14} v="EN" bold s={8}/><Mark x={mid+34} y={h-14} v="BOOT" bold s={7.8}/>
   <Usb x={mid} y={h-13} w={38} h={34}/>
  </>}
 </>
}
function NanoBody({b,on,led}:{b:Board;on:boolean;led:boolean}){
 const h=b.height,w=b.width,m=w/2
 return <>
  <Usb x={m} y={21} w={48} h={49} flip/>
  <Chip x={m} y={88} w={27} h={27} pins={6} quad label="FT232"/>
  {[-1,1].map(i=><g key={i}><Smd x={m+i*27} y={78} a={90} cap/><Smd x={m+i*27} y={98} a={90}/><Smd x={m+i*22} y={119} w={16} label="102"/></g>)}
  <Tact x={m} y={134} s={.75}/>
  <Mark x={m} y={162} v="NANO" s={13} space={2} bold/>
  <Chip x={m} y={213} w={43} h={43} pins={8} quad a={45} label="MEGA328P"/>
  <rect x={m-18} y={258} width="36" height="12" rx="6" stroke="#27334a" fill={paint('metal')}/><Mark x={m} y={267} v="16.000" c="#4f6073" s={7}/>
  {['L','PWR','TX','RX'].map((l,i)=><g key={l} transform={at(m-24+i*16,291)}><Indicator x={0} y={0} color={i===1?'#70ff89':'#ffc455'} on={i===1?on:i===0&&led}/><Mark x={0} y={15} v={l} s={6.7}/></g>)}
  {[-1,1].map(i=><Smd key={i} x={m+i*24} y={326} a={90} w={17} h={9} cap/>)}
  <Chip x={m} y={327} w={22} h={15} pins={3}/>
  {seq(6).map(i=><Pad key={i} x={m-16+(i%3)*16} y={h-23+Math.floor(i/3)*14} square/>)}
 </>
}
function UnoBody({b,on,led}:{b:Board;on:boolean;led:boolean}){
 const h=b.height,w=b.width,mega=b.id==='mega'
 return <>
  <Usb x={w-82} y={23} w={71} h={60} flip/>
  <rect x={40} y={-6} width="40" height="66" rx="6" fill={paint('darkmetal')} stroke="#101720" strokeWidth={2}/>
  <rect x={42} y={-4} width="36" height="13" rx="4" fill="#080d12" stroke="#606b72"/>
  <Tact x={w-60} y={93} c="#d63f45"/><Indicator x={w-109} y={79} on={led} color="#fdaf3d" r={4}/>
  <Indicator x={w-109} y={99} on={on} color="#5ff983" r={4}/>
  <Chip x={71} y={104} w={32} h={32} pins={6} quad a={45}/>
  <Mark x={w/2} y={172} v={mega?'MEGA 2560':'UNO R3'} s={23} space={2} bold/>
  <Mark x={w/2} y={189} v="DIGITAL    I/O" s={10} space={1}/>
  {mega?<Chip x={w/2} y={h/2} w={116} h={116} pins={25} quad a={45} label="ATMEGA2560"/>:<Chip x={w/2} y={276} w={54} h={136} pins={14} label="ATMEGA328"/>}
  {seq(4).map(i=><g key={i} transform={at(58,h-54-i*28)}><circle r={12} fill="#151d2b"/><circle cy="-3" r={10} fill={paint('can')}/><path d="M-5 -3H5M0 -8V2" stroke="#676f76"/></g>)}
  {seq(mega?18:6).map(i=><Smd key={i} x={w-62} y={h-42-i*18} w={16} h={7} cap={!!(i%2)}/>)}
  {mega&&seq(22).map(i=><Pad key={i} x={w/2-65+(i%11)*13} y={h-16-Math.floor(i/11)*16} square/>)}
 </>
}
export const BoardArt=React.memo(function BoardArt({board:b,on=false,led=false}:{board:Board;on?:boolean;led?:boolean}){
 const w=b.width,h=b.height,avr=b.family==='avr'
 const pads=boardPads(b)
 return <g className="board-art">
  <rect x={.5} y={4} width={w-1} height={h} rx={10} fill={avr?'#073052':'#080f14'} stroke="#050b0e" strokeWidth="1.8"/>
  <rect width={w} height={h} rx={10} fill={paint(avr?(w>160?'pcb':'nano'):['d1','d1pro','d1-32','nano-esp32'].includes(b.id)?'nano':'board')} stroke={avr?'#4994bd':'#53616a'} strokeWidth={1.2}/>
  <rect x="3" y="3" width={w-6} height={h-6} rx="8" fill="none" stroke="#ccdbe2" opacity=".16" strokeWidth=".75"/>
  {pads.map(({x,y,dir},i)=><path key={i} d={`M${x} ${y}h${-dir*(20+i%3*3)}l${-dir*(8+i%6*2)} ${(i%2?1:-1)*(8+i%6*2)}h${-dir*(22+(i*13)%26)}`} fill="none" stroke={avr?'#6fd4e0':'#72bea7'} opacity={avr?.23:.17} strokeWidth={i%3?1.2:2.6}/>)}
  {[[10,10],[w-10,10],[10,h-10],[w-10,h-10]].map(([x,y],i)=><Hole key={i} x={x} y={y} r={5.5}/>)}
  {avr?w>160?<UnoBody b={b} on={on} led={led}/>:<NanoBody b={b} on={on} led={led}/>:<EspBody b={b} on={on} led={led}/>}
  {pads.map(({x,y,pin,dir},i)=>{
   const n=pinNum(b,pin),txt=pinText(b,pin),left=dir<0
   return <g key={i}>
    <Pad x={x} y={y} square r={6.4}/>
    <Mark x={x-dir*10} y={y+3} v={txt} s={txt.length>3?6.6:txt.length===3?8.3:9.2} c={n===-2?'#c3d5ec':n<-2?'#ffb799':n===-1?'#b8c2c9':'#f1f3eb'} bold anchor={left?'start':'end'}/>
   </g>
  })}
 </g>
})
