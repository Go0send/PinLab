import {useSyncExternalStore} from 'react'
import {model} from './data/catalog'
import {boardFor,pinText,pinName} from './data/boards'
import type {Project,Frame,Net,Flag,SignalMap} from './models/schema'
import {blankFrame} from './models/schema'
import {call,err,fqbn,Result} from './bridge'
import {prepare,errors} from './sim/compiler'

import {activeFiles} from './models/files'
export type Phase='idle'|'building'|'running'|'paused'
type Hook=()=>void
export type LogRow={id:number;time:number;text:string;style:'in'|'out'|'system'|'error'|'build'|'http'|'device'}
export type Sample={time:number;values:Record<string,number>}
class Stream<T>{
 items:T[]=[]
 limit:number
 private listeners=new Set<Hook>()
 constructor(limit:number){this.limit=limit}
 subscribe=(f:Hook)=>{this.listeners.add(f);return ()=>{this.listeners.delete(f)}}
 snapshot=()=>this.items
 set(items:T[]){this.items=items;this.notify()}
 append(list:T[]){if(list.length){this.items=this.items.concat(list).slice(-this.limit);this.notify()}}
 notify(){this.listeners.forEach(f=>f())}
}
export function useList<T>(stream:Stream<T>){return useSyncExternalStore(stream.subscribe,stream.snapshot)}
const b64=(src:string)=>Uint8Array.from(atob(src),c=>c.charCodeAt(0))
const names:Record<string,string>={light:'Свет',led:'Светодиод',temp:'Температура',humidity:'Влажность',pressure:'Давление',knob:'Положение',V:'Напряжение'}
export function numbers(text:string){
 const values:Record<string,number>={}
 for(const m of text.matchAll(/(?:([\p{L}_][\p{L}\d_.-]*)\s*[:=]\s*)?(-?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?)/gu)){
  const key=m[1]||'Канал '+(Object.keys(values).length+1)
  if(Number.isFinite(+m[2]))values[names[key]||key]=+m[2]
  if(Object.keys(values).length>=8)break
 }
 return values
}
export const avrSupported=(p:Project)=>['nano','nano-old','uno'].includes(p.board)&&!p.target&&(!p.options?.cpu||['atmega328','atmega328old'].includes(p.options.cpu))&&p.parts.every(m=>['resistor','probe','led','rgb','analog','button','switch','logic','digital','pwm','servo','tone','joy','shift','segment','ledbar','sonar','motor','pump','multi','supply'].includes(model(m).driver))
export class Session{
 phase:Phase='idle'
 mode:'wasm'|'avr'='wasm'
 speed=1
 sound=false
 changed=false
 source=''
 activeTabs?:Project['files']
 stream=new Stream<LogRow>(800)
 monitor=new Stream<LogRow>(900)
 http=new Stream<LogRow>(64)
 build=new Stream<LogRow>(1500)
 samples=new Stream<Sample>(800)
 pinSamples=new Stream<Sample>(900)
 plotSource:'sim'|'device'|'pins'='sim'
 heldPlot?:Sample[]
 get plotStream(){return this.plotSource==='device'?this.externalSamples:this.plotSource==='pins'?this.pinSamples:this.samples}
 get plotData(){return this.heldPlot??this.plotStream.items}
 selectPlot(v:'sim'|'device'|'pins'){this.plotSource=v;this.heldPlot=undefined;this.notify()}
 holdPlot(){this.heldPlot=this.heldPlot?undefined:this.plotStream.items;this.notify()}
 clearPlot(){this.heldPlot=undefined;this.plotStream.set([]);this.notify()}
 externalSamples=new Stream<Sample>(400)
 frame:Frame=blankFrame()
 faults:Flag[]=[]
 private worker?:Worker
 private seq=0
 private token=0
 private watchdog=0
 private heart=0
 private lastPinSample=-1
 private warning=''
 private frames=new Set<Hook>()
 private audio?:AudioContext
 private oscillator?:OscillatorNode
 private gain?:GainNode
 private hz=0
 private pending=''
 private external=''
 private staged:Record<string,{values:number[];signals?:SignalMap}>={}
 private stageInputs:{value:string;id?:string}[]=[]
 private historyLine=''
 private tsStart=0
 private lastPort=0
 private lastCodeFailure=''
 notify:Hook=()=>{}
 onError:(e:string)=>void=()=>{}
 subscribe=(fn:Hook)=>{this.frames.add(fn);return ()=>{this.frames.delete(fn)}}
 snapshot=()=>this.frame
 private paint(){this.frames.forEach(f=>f())}
 private setPhase(phase:Phase){if(this.phase!==phase){this.phase=phase;this.notify()}}
 get active(){return this.phase!=='idle'}
 get running(){return this.phase==='running'||this.phase==='paused'}
 record(text:string,style:LogRow['style']='system',dst=this.stream){
  dst.append([{id:++this.seq,time:dst===this.monitor?Date.now()-this.tsStart:this.frame.time,text,style}])
 }
 clearBuild(){this.build.set([])}
 appendBuild(line:string){
  const progress=/\d+\.\d+%\s*(\S+)?$/.test(line),last=this.build.items.at(-1)
  if(progress&&last?.text?.split(' ')[0]===line.split(' ')[0]&&last?.text?.includes('%'))this.build.set([...this.build.items.slice(0,-1),{...last,text:line}])
  else this.record(line,line.match(/(?:error:|failed|^Error|ошибк)/i)?'error':'build',this.build)
 }
 receive(text:string,outer=false){
  if(!text)return
  const stream=outer?this.monitor:this.stream
  const time=outer?Date.now()-this.tsStart:this.frame.time
  const pieces=((outer?this.external:this.pending)+text).replaceAll('\r\n','\n').split('\n')
  const trail=pieces.pop()!.slice(-4096)
  if(outer)this.external=trail;else this.pending=trail
  const rows:LogRow[]=[],points:Sample[]=[]
  if(stream.items.at(-1)?.id===(outer?-2:-1))stream.items=stream.items.slice(0,-1)
  for(const s of pieces.slice(-160)){
   const txt=s.replace(/\r/g,'').slice(0,4096)
   rows.push({id:++this.seq,time,text:txt,style:outer?'device':'out'})
   const values=numbers(txt)
   if(Object.keys(values).length)points.push({time,values})
  }
  if(trail)rows.push({id:outer?-2:-1,time,text:trail,style:outer?'device':'out'})
  stream.append(rows)
  ;(outer?this.externalSamples:this.samples).append(points)
 }
 beginPort(){this.tsStart=Date.now();this.external='';this.monitor.set([]);this.externalSamples.set([])}
 setSound(value:boolean){
  if(value&&!this.audio){
   try{
    this.audio=new AudioContext()
    this.gain=this.audio.createGain()
    this.gain.gain.value=0
    this.gain.connect(this.audio.destination)
    this.oscillator=this.audio.createOscillator()
    this.oscillator.type='sine';this.oscillator.connect(this.gain);this.oscillator.start()
   }catch{this.onError('Нет доступного звукового устройства.');return}
  }
  if(value)this.audio?.resume().catch(()=>{})
  this.sound=value
  if(!value)this.tone(0)
  this.notify()
 }
 private tone(freq:number){
  if(!this.audio||!this.gain||!this.oscillator||this.hz===freq)return
  this.hz=freq;const t=this.audio.currentTime
  if(freq)this.oscillator.frequency.setTargetAtTime(Math.max(50,Math.min(freq,6700)),t,.008)
  this.gain.gain.setTargetAtTime(freq?.038:0,t,.008)
 }
 async run(p:Project,code:string,net:Net,mode=this.mode){
  if(this.phase==='building')return
  this.finish(false)
  const id=++this.token
  this.frame=blankFrame();this.changed=false;this.source=code;this.activeTabs=activeFiles(p);this.faults=[];this.pending='';this.warning='';this.staged={};this.stageInputs=[]
  this.mode=mode==='avr'&&avrSupported(p)?'avr':'wasm'
  this.stream.set([]);this.http.set([]);this.samples.set([]);this.pinSamples.set([]);this.heldPlot=undefined;this.lastPinSample=-1
  const b=boardFor(p.board)
  const pinLabels=new Map<number,string>()
  const errorsInNet=net.problems.filter(x=>x.level==='error')
  if(errorsInNet.length){this.onError('Исправьте ошибки в подключениях.');return}
  this.setPhase('building')
  this.record(this.mode==='avr'?'Сборка прошивки ATmega328P…':'Компиляция скетча…')
  this.paint()
  try{
   let result:Result
   if(this.mode==='avr'){this.clearBuild();result=await call<Result>('avr',{fqbn:fqbn(p),code,files:activeFiles(p)})}
   else result=await call<Result>('wasm',prepare(boardFor(p.board),code,activeFiles(p)))
   if(id!==this.token)return
   if(!result.ok){
    this.faults=errors(result.log);this.record(result.log.slice(-6000),'error')
    this.setPhase('idle');this.onError(this.faults[0].text);return
   }
   this.worker=new Worker('/engine.js')
   this.worker.onmessage=({data})=>{
    if(id!==this.token)return
    if(data.type==='error'){this.failed(data.message);return}
    const frame=data.frame as Frame
    if(!frame)return
    for(const [key,v] of Object.entries(this.frame.visuals))if(v.bitmap&&!frame.visuals[key])frame.visuals[key]=v
    this.frame=frame;this.heart=Date.now()
    this.setPhase(frame.paused?'paused':'running')
    if(frame.text)this.receive(frame.text)
    if(frame.time>this.lastPinSample){
     const values:Record<string,number>={}
     for(const [key,v] of Object.entries(frame.levels)){
      const n=+key
      if(n<0||n>255||!Number.isFinite(v))continue
      if(!pinLabels.has(n)){
       const label=pinText(b,pinName(b,n)||key)
       pinLabels.set(n,(b.family!=='avr'&&/^\d+$/.test(label)?'GPIO '+label:label)+' · В')
      }
      values[pinLabels.get(n)!]=+(v*b.volts).toFixed(4)
     }
     if(Object.keys(values).length)this.pinSamples.append([{time:frame.time,values}])
     this.lastPinSample=frame.time
    }
    if(frame.warning&&this.warning!==frame.warning){this.record(frame.warning,'system');this.warning=frame.warning}
    if(frame.http)this.record(frame.http,'http',this.http)
    this.tone(!this.sound||frame.paused?0:Object.values(frame.visuals).find(x=>x.tone)?.tone||0)
    this.paint()
   }
   this.worker.onerror=(e)=>{if(this.token===id)this.failed(e.message||'Ошибка запуска виртуальной платы.')}
   this.record((this.mode==='avr'?'AVR · ':'Симуляция · ')+boardFor(p.board).name)
   this.worker.postMessage({type:'run',board:boardFor(p.board),links:net.links,bytes:result.bytes?b64(result.bytes):new Uint8Array(),hex:result.hex,speed:this.speed})
   for(const [key,data] of Object.entries(this.staged))this.worker.postMessage({type:'set',id:key,...data})
   for(const a of this.stageInputs)this.worker.postMessage({type:'input',...a})
   this.heart=Date.now()
   this.watchdog=window.setInterval(()=>{
    if(document.hidden){this.heart=Date.now();return}
    if(Date.now()-this.heart>6000)this.failed('Скетч не отвечает. Проверьте бесконечные циклы и добавьте delay(1) или yield().')
   },1000)
  }catch(e){if(id===this.token)this.failed(err(e))}
 }
 setSpeed(value:number){this.speed=value;this.worker?.postMessage({type:'speed',value});this.notify()}
 pause(){if(this.running)this.worker?.postMessage({type:'pause',value:this.phase!=='paused'})}
 step(){if(this.phase==='paused')this.worker?.postMessage({type:'step'})}
 update(id:string,values:number[],signals?:SignalMap){this.staged[id]={values,signals};this.worker?.postMessage({type:'set',id,values,signals})}
 send(value:string,id?:string){
  if(!id)this.record(value.replace(/\r?\n$/,''),'in')
  if(this.phase==='building'&&!this.worker)this.stageInputs.push({value,id})
  this.worker?.postMessage({type:'input',value,id})
 }
 failed(message:string){
  this.finish(false);this.faults=[{level:'error',text:message}];this.record(message,'error');this.onError(message)
 }
 finish(report=true){
  ++this.token
  if(this.phase==='building'&&!this.worker)call(this.mode==='avr'?'cancel':'cancelSim').catch(()=>{})
  if(this.active&&report)this.record('Симуляция остановлена.')
  this.worker?.terminate();this.worker=undefined;this.tone(0)
  clearInterval(this.watchdog)
  this.changed=false
  this.frame={...blankFrame(),time:this.frame.time};this.paint();this.setPhase('idle')
 }
}
export const useFrame=(s:Session)=>useSyncExternalStore(s.subscribe,s.snapshot)
