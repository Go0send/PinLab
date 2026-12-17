import {CPU,avrInstruction,AVRIOPort,portBConfig,portCConfig,portDConfig,PinState,AVRTimer,timer0Config,timer1Config,timer2Config,AVRADC,adcConfig,AVRUSART,usart0Config,AVREEPROM,EEPROMMemoryBackend} from 'avr8js'
import {Circuit} from './circuit'
import {clamp} from '../models/schema'
export function parseHex(text:string){
 const buf=new Uint8Array(32768)
 buf.fill(255)
 let hi=0,seen=0
 for(const s of text.trim().split(/\r?\n/)){
  if(s[0]!==':')continue
  const b=Uint8Array.from(s.slice(1).match(/[0-9a-f]{2}/ig)??[],x=>parseInt(x,16))
  if(b.length!==b[0]+5||b.reduce((a,n)=>(a+n)&255,0))throw Error('Повреждён HEX-файл прошивки.')
  let addr=(b[1]<<8)|b[2]
  if(b[3]===0){
   if(addr+hi+b[0]>buf.length)throw Error('Скетч превышает память ATmega328P.')
   buf.set(b.slice(4,4+b[0]),addr+hi);seen+=b[0]
  }else if(b[3]===4)hi=(b[4]*256+b[5])*65536
  else if(b[3]===2)hi=(b[4]*256+b[5])*16
  else if(b[3]===1)break
 }
 if(!seen)throw Error('Не удалось прочитать прошивку.')
 return new Uint16Array(buf.buffer)
}
export class Atmega{
 cpu:CPU
 ports:AVRIOPort[]
 adc:AVRADC
 usart:AVRUSART
 uartQueue:number[]=[]
 rise=Array(22).fill(-1)
 cyclesHigh=Array(22).fill(0)
 lastChange=Array(22).fill(0)
 actual=Array(22).fill(0)
 flips=Array(22).fill(0)
 last=0
 c:Circuit
 constructor(hex:string,c:Circuit){
  const cpu=new CPU(parseHex(hex),2048)
  this.cpu=cpu;this.c=c
  this.ports=[new AVRIOPort(cpu,portDConfig),new AVRIOPort(cpu,portBConfig),new AVRIOPort(cpu,portCConfig)]
  new AVRTimer(cpu,timer0Config);new AVRTimer(cpu,timer1Config);new AVRTimer(cpu,timer2Config)
  new AVREEPROM(cpu,new EEPROMMemoryBackend(1024))
  this.adc=new AVRADC(cpu,adcConfig)
  this.usart=new AVRUSART(cpu,usart0Config,16000000)
  this.usart.onByteTransmit=v=>c.writeText(0,Uint8Array.of(v))
  this.usart.onRxComplete=()=>this.flush()
  this.ports.forEach((port,idx)=>port.addListener((v,old)=>{
   for(let i=0;i<8;i++){
    const n=[0,8,14][idx]+i
    if(i>5&&idx>0)break
    if(!((v^old)&(1<<i)))continue
    const state=port.pinState(i)
    if(state!==PinState.Low&&state!==PinState.High)continue
    const active=state===PinState.High
    c.send(1,n,active?1:0,0)
    if(active)this.rise[n]=cpu.cycles
    else if(this.rise[n]>=0){
     const us=(cpu.cycles-this.rise[n])/16
     if(c.link(n,'servo','SIG')&&us>400&&us<2600)c.angles[n]=clamp((us-544)*180/1856,0,180)
     const sonar=c.link(n,'sonar','TRIG')
     if(sonar&&us>=8){
      const echo=sonar.pin.ECHO
      cpu.addClockEvent(()=>this.pin(echo,true),200*16)
      cpu.addClockEvent(()=>this.pin(echo,false),Math.round((200+58*sonar.values[0])*16))
     }
    }
    if(this.actual[n])this.cyclesHigh[n]+=cpu.cycles-this.lastChange[n]
    this.actual[n]=Number(active);this.flips[n]++;this.lastChange[n]=cpu.cycles
   }
  }))
  this.inputs()
 }
 pin(n:number,high:boolean){if(n>=0&&n<20)this.ports[n>=14?2:n>=8?1:0].setPin(n>=14?n-14:n%8,high)}
 inputs(){
  const c=this.c
  c.sampleInputs()
  for(let n=0;n<20;n++)if(c.digitalPins.has(n)||c.adcPins.has(n))this.pin(n,!!c.digital(n))
  for(let n=0;n<8;n++)this.adc.channelValues[n]=c.analog(n+14)*5
  const buf=c.serial.get(0)
  if(buf?.length){this.uartQueue.push(...buf);buf.length=0}
  this.flush()
 }
 flush(){if(this.uartQueue.length&&!this.usart.rxBusy&&this.usart.rxEnable)this.usart.writeByte(this.uartQueue.shift()!)}
 advance(cycles:number){
  const {cpu,c}=this,stop=cpu.cycles+cycles
  this.inputs()
  while(cpu.cycles<stop){avrInstruction(cpu);cpu.tick()}
  c.now=cpu.cycles/16000
  c.baud=this.usart.baudRate
  c.loops=cpu.cycles
 }
 sample(){
  const cycles=this.cpu.cycles,elapsed=cycles-this.last
  if(elapsed<1)return
  for(let n=0;n<20;n++){
   if(this.actual[n])this.cyclesHigh[n]+=cycles-this.lastChange[n]
   if(this.flips[n]>1||this.c.levels[n]!==undefined)this.c.levels[n]=this.flips[n]>1?clamp(this.cyclesHigh[n]/elapsed,0,1):this.actual[n]
   if(this.c.link(n,'tone','SIG'))this.c.tones[n]={hz:this.flips[n]>=2?Math.round(this.flips[n]*8000000/elapsed):0,end:Infinity}
   this.cyclesHigh[n]=0;this.lastChange[n]=cycles;this.flips[n]=0
  }
  this.last=cycles
 }
}
