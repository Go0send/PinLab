import {Circuit} from './circuit'
import {Atmega} from './avr'
import {makeVM} from './wasm'
import type {Board,Link,SignalMap} from '../models/schema'
import {clamp} from '../models/schema'
type Message={type:'run';board:Board;links:Link[];bytes:Uint8Array;speed:number;hex?:string}|{type:'speed';value:number}|{type:'pause';value:boolean}|{type:'step'}|{type:'set';id:string;values:number[];signals?:SignalMap}|{type:'input';value:string;id?:string}
let avr:Atmega|undefined
let c:Circuit,stamp=0,frameTime=-100,stepEnd=Infinity,live=false
const delay=(ms:number)=>new Promise<void>(r=>setTimeout(r,ms))
function tick(){
 if(!c)return
 const now=performance.now()
 if(!c.paused&&!avr){
  c.now+=Math.min(250,Math.max(0,now-stamp))*c.speed+c.micros
  c.micros=0
  if(c.now>=stepEnd){c.now=stepEnd;c.paused=true;stepEnd=Infinity}
 }
 stamp=now
}
function frame(force=false){
 if(!live||!c)return
 const now=performance.now()
 if(!force&&now-frameTime<(c.paused?200:32))return
 avr?.sample()
 frameTime=now
 const current=c.frame()
 // The trace advances while the transport remains in single-step mode.
 if(stepEnd!==Infinity)current.paused=true
 postMessage({type:'frame',frame:current})
}
async function wait(ms:number){
 tick()
 const until=c.now+Math.max(0,ms)
 do{
  frame()
  const t=c.paused?18:clamp((until-c.now)/c.speed,0,18)
  await delay(t)
  tick()
 }while(live&&(c.paused||c.now<until-.05))
}
async function run(msg:Extract<Message,{type:'run'}>){
 c=new Circuit(msg.board,msg.links)
 c.speed=msg.speed
 if(msg.hex){
  avr=new Atmega(msg.hex,c);live=true;stamp=performance.now();frame(true)
  let last=stamp
  while(live){
   const t=performance.now()
   if(!c.paused){
    const ms=Math.min(stepEnd-c.now,Math.min(24,Math.max(0,t-last)*c.speed))
    if(ms>0)avr.advance(Math.max(1,Math.round(ms*16000)))
    if(c.now>=stepEnd-.0001){c.paused=true;stepEnd=Infinity;frame(true)}
   }
   last=t;frame();await delay(c.paused?18:1)
  }
  return
 }
 const wasm=await makeVM(msg.bytes,c,wait)
 live=true
 stamp=performance.now()
 await wasm.init()
 await wasm.setup()
 frame(true)
 let lastYield=performance.now()
 while(live){
  if(c.paused)await wait(0)
  await wasm.loop()
  c.loops++
  tick()
  const now=performance.now()
  if(now-lastYield>6||c.loops%1000===0){
   frame()
   if(now-lastYield<12)await delay(1)
   lastYield=performance.now()
  }
 }
}
self.onmessage=(ev:MessageEvent<Message>)=>{
 const msg=ev.data
 if(msg.type==='run'){
  run(msg).catch(e=>{live=false;postMessage({type:'error',message:String(e?.message||e)})})
  return
 }
 if(!c)return
 tick()
 switch(msg.type){
  case 'speed':c.speed=msg.value;break
  case 'pause':c.paused=msg.value;stepEnd=Infinity;break
  case 'step':c.paused=false;stepEnd=stepEnd===Infinity?c.now+100:stepEnd+100;break
  case 'set':c.update(msg.id,msg.values,msg.signals);break
  case 'input':c.input(msg.value,msg.id);break
 }
 frame(true)
}
