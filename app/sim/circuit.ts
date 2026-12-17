import {clamp} from '../models/schema'
import {sampleSignal} from '../models/waves'
import type {SignalMap,Board,Link,Frame,Visual,Driver} from '../models/schema'
export const rgb=(r:number,g:number,b:number)=>(r<<16)|(g<<8)|b
const round=(v:number)=>Math.round(v*100)/100
const signal=(l:Link)=>Object.entries(l.pin).find(([k,n])=>n>=0&&k!=='GND'&&k!=='VCC')?.[1]??l.pin.A??-1
export class Circuit{
 board:Board
 links:Link[]
 levels:Record<number,number>={}
 modes:Record<number,number>={}
 visuals:Record<string,Visual>={}
 tones:Record<number,{hz:number;end:number}>={}
 angles:Record<number,number>={}
 state:Record<string,{v:number;angle:number;key:number[];enc:number[];last:number;buffer:string;bits:number;trigger:number;current:number;uart:number;applied:number}>={}
 serial=new Map<number,number[]>()
 decoders=new Map<number,TextDecoder>()
 baud=0
 wifi=0
 http=''
 server=0
 pending=''
 warning=''
 now=0
 previous=0
 micros=0
 loops=0
 speed=1
 paused=false
 i2c:[number,number]
 adcPins=new Map<number,Link>()
 digitalPins=new Map<number,Link[]>()
 byPin=new Map<number,Link[]>()
 buses=new Map<number,Link>()
 private automated:Link[]=[]
 private lastSignal=-1
 sampleInputs(){
  if(!this.automated.length)return
  const ms=Math.floor(this.now+this.micros)
  if(ms===this.lastSignal)return
  this.lastSignal=ms
  for(const l of this.automated){
   for(let i=0;i<l.fields.length;i++){
    const wave=l.signals?.[i]
    if(wave)l.values[i]=sampleSignal(wave,l.fields[i],ms)
   }
  }
 }
 constructor(board:Board,links:Link[]){
  this.links=links.map(x=>({...x,values:x.values.slice()}));this.board=board;this.i2c=board.i2c
  for(const l of this.links){
   this.state[l.id]={v:0,angle:0,key:[],enc:[],last:0,buffer:'',bits:0,trigger:-1,current:0,uart:0,applied:0}
   if(!l.power)continue
   if(l.signals)this.automated.push(l)
   if(l.address>=0)this.buses.set(l.address,l)
   for(const [k,n] of Object.entries(l.pin)){
    if(n<0)continue
    this.byPin.set(n,[...(this.byPin.get(n)||[]),l])
    if(l.driver==='multi'){
     const port=l.gpio?.find(v=>v.id===k)
     if(port?.mode==='analog')this.adcPins.set(n,l)
     if(port?.mode==='button'||port?.mode==='in')this.digitalPins.set(n,[...(this.digitalPins.get(n)??[]),l])
    }
    if(l.driver==='analog'||l.driver==='joy'&&k!=='SW')this.adcPins.set(n,l)
    if(['logic','button','switch','encoder','joy','keypad','ir'].includes(l.driver))this.digitalPins.set(n,[...(this.digitalPins.get(n)||[]),l])
   }
   if(l.driver==='keypad'&&l.values[0])this.state[l.id].key.push(l.values[0])
   if(l.driver==='ir'&&l.values[1])this.state[l.id].key.push(l.values[0])
  }
 }
 link(n:number,d:Driver,key?:string){return this.byPin.get(n)?.find(l=>l.driver===d&&(!key||l.pin[key]===n))}
 update(id:string,values:number[],signals?:SignalMap){
  const l=this.links.find(i=>i.id===id)
  if(!l)return
  const st=this.state[id]
  if(l.driver==='keypad'&&values[0]&&values[0]!==l.values[0])st.key.push(values[0])
  if(l.driver==='ir'&&values[1]&&!l.values[1])st.key.push(values[0])
  if(l.driver==='encoder'){
   const diff=values[0]-l.values[0]
   for(let i=0;i<Math.min(200,Math.abs(diff));i++)st.enc.push(diff>0?1:-1)
  }
  l.values=values.slice();l.signals=signals
  this.automated=this.links.filter(a=>a.power&&a.signals)
  this.lastSignal=-1
 }
 input(s:string,id?:string){
  const link=id?this.links.find(i=>i.id===id):null
  const port=id==='@http'?8192:link?link.pin.TX+1:0
  const list=this.serial.get(port)??[]
  list.push(...new TextEncoder().encode(s.slice(0,8000)))
  this.serial.set(port,list.slice(-16384))
 }
 serialRead(port:number,mode:number){
  const buf=this.serial.get(port)||[]
  return mode===0?buf.length:mode===2?buf[0]??-1:buf.shift()??-1
 }
 writeText(port:number,bytes:Uint8Array){
  const dec=this.decoders.get(port)??new TextDecoder()
  this.decoders.set(port,dec)
  const text=dec.decode(bytes.subarray(0,8192),{stream:true})
  if(port===8192){this.http=text;return}
  if(port===0){if(this.pending.length<32768)this.pending+=text;return}
  const link=this.link(port-1,'uart','TX')
  if(link){const st=this.state[link.id];st.buffer=(st.buffer+text).slice(-600)}
 }
 analog(n:number){
  const l=this.adcPins.get(n)
  if(!l){
   const resistors=this.byPin.get(n)?.filter(l=>l.driver==='resistor')||[]
   let sum=0,weights=0
   for(const r of resistors){
    const pin=r.pin['1']===n?r.pin['2']:r.pin['1']
    if(pin===-1)continue
    const weight=1/Math.max(r.resistance||330,1)
    weights+=weight;sum+=weight*this.level(pin)
   }
   if(weights)return clamp(sum/weights,0,1)
   return this.level(n)
  }
  const i=l.driver==='multi'?l.gpio?.find(a=>l.pin[a.id]===n)?.index??0:l.driver==='joy'&&l.pin.Y===n?1:0,v=l.values[i]||0,f=l.fields[i],vcc=this.board.volts
  let val=(v-f.min)/(f.max-f.min)
  if(l.type==='tmp36')val=(v/100+.5)/vcc
  if(l.type==='lm35')val=v/100/vcc
  if(l.type==='volt')val=v/5/vcc
  if(l.type==='curr')val=(2.5+v*.185)/vcc
  if(val>1.001)this.warning='Значение вне диапазона АЦП. Показание ограничено максимумом.'
  return clamp(val,0,1)
 }
 level(n:number){return n===-2||n===-1?0:n===-3?3.3/this.board.volts:n===-5?5/this.board.volts:this.levels[n]??(this.modes[n]===2?1:0)}
 digital(n:number){
  if(this.modes[n]===1)return this.level(n)>=.5?1:0
  const list=this.digitalPins.get(n)
  if(list?.length){
   const l=list[0],st=this.state[l.id]
   if(l.driver==='multi'){
    const a=l.gpio?.find(g=>l.pin[g.id]===n)
    const v=l.values[a?.index??0]
    return a?.low?Number(!v):Number(!!v)
   }
   if(l.driver==='keypad'){
    const k=l.values[0]-1,row=[l.pin.R1,l.pin.R2,l.pin.R3,l.pin.R4].indexOf(n)
    if(k>=0&&row===(k>>2))return this.level(l.pin['C'+(k%4+1)])>.5?1:0
    return 1
   }
   if(l.driver==='encoder'){
    if(n===l.pin.CLK){
     if(st.last===1){st.last=0;return 1}
     if(st.enc.length){st.current=st.enc.shift()||0;st.last=1;return 0}
     return 1
    }
    if(n===l.pin.DT)return st.current<0?0:1
   }
   if(l.driver==='joy'&&n!==l.pin.SW)return this.analog(n)>=.5?1:0
   const value=l.values[l.driver==='joy'?2:l.driver==='encoder'||l.driver==='ir'?1:0]
   return Number(l.activeLow?!value:!!value)
  }
  if(this.adcPins.has(n))return this.analog(n)>=.5?1:0
  return this.level(n)>=.5?1:0
 }
 getChip(address:number){
  const l=this.buses.get(address)
  if(l&&l.pin.SDA===this.i2c[0]&&l.pin.SCL===this.i2c[1])return l
 }
 read(op:number,n:number,arg:number){
  this.sampleInputs()
  if(op===0)return this.digital(n)
  if(op===1)return this.analog(n)
  if(op===2){
   const l=this.link(n,'sonar','ECHO')
   if(l&&this.state[l.id].trigger===1&&arg){
    this.state[l.id].trigger=-1
    return l.values[0]*58
   }
   return 0
  }
  if(op===3||op===14){
   const l=this.getChip(n)
   if(op===14){
    if(!l)return 255
    const reg=arg&255,byte=arg>>>8
    if(l.registers){
     const idx=l.registers.findIndex(r=>r.reg===reg)
     if(idx<0)return 0
     const r=l.registers[idx]
     const raw=Math.round((l.values[idx]-r.offset)/r.scale)
     if(r.format.endsWith('8'))return byte===0?raw&255:0
     if(byte>1)return 0
     return (r.format.endsWith('le')?byte===0:byte===1)?raw&255:(raw>>8)&255
    }
    arg=reg+byte
    if(l.driver==='rtc'&&arg<3){
     const t=l.values[0]*3600+l.values[1]*60+l.values[2]+Math.floor(this.now/1000)
     const v=[t%60,Math.floor(t/60)%60,Math.floor(t/3600)%24][arg];return 16*Math.floor(v/10)+v%10
    }
    if(arg===0xd0)return ({bme:96,bmp:88,bmp180:85,bme680:97} as Record<string,number>)[l.type]??0
    if(l.type==='mpu'&&arg===117)return 104
    return 0
   }
   if(l?.type==='ads'&&arg>=0&&arg<=3){
    const channel=l.pin['A'+arg]
    if(channel>=512&&this.adcPins.has(channel))return Math.round(this.analog(channel)*this.board.volts*32768/6.144)
   }
   return arg===-1?Number(!!l):l?.values[arg]??NaN
  }
  const driver:Record<number,Driver>={4:'dht',5:'ds18',6:'hx',7:'spi',8:'keypad',9:'rfid',10:'ir'}
  const k:Record<number,string>={4:'DATA',5:'DQ',6:'DT',7:'SO',8:'R1',9:'SS',10:'OUT'}
  const l=this.link(n,driver[op],k[op])
  if(op===8||op===10)return (l?this.state[l.id].key.shift():undefined)??(op===10?-1:0)
  return l?.values[arg]??NaN
 }
 send(op:number,n:number,x:number,y:number){
  if(op===10){this.micros+=x/1000;return}
  if(op===12){if(x===3)this.server=n;else this.wifi=x;return}
  if(op===11){this.i2c=[n,x];return}
  if(op===5){if(n===0)this.baud=x;return}
  if(n<0||n>255)return
  if(op===0){this.modes[n]=x;return}
  if(this.board.inputs.includes(n)&&!this.board.digital.includes(n)){
   this.warning='GPIO'+n+' работает только как вход. Запись пропущена.';return
  }
  if(op===1||op===2){
   const old=this.levels[n]||0
   const val=op===2&&!this.board.pwm.includes(n)?Number(x>=.5):clamp(x,0,1)
   this.levels[n]=val
   if(op===2)this.modes[n]=1
   if(op===1&&this.byPin.has(n)){
    for(const l of this.byPin.get(n)!){
     const st=this.state[l.id]
     if(l.driver==='sonar'&&n===l.pin.TRIG){if(val)st.trigger=2;else if(st.trigger===2)st.trigger=1}
     if(l.driver==='matrix'&&!old&&val){
      if(n===l.pin.CLK)st.bits=((st.bits<<1)|Number(this.level(l.pin.DIN)>.5))&65535
      if(n===l.pin.CS){
       const reg=st.bits>>8,data=st.bits&255,viz=this.visuals[l.id]??{value:1,segments:Array(8).fill(0)}
       if(reg>0&&reg<9)viz.segments![reg-1]=data
       if(reg===10)viz.value=(data+1)/16
       if(reg===12&&!data)viz.value=0
       this.visuals[l.id]=viz
      }
     }
     if(l.driver==='shift'&&!old&&val){
      if(n===l.pin.SHCP)st.bits=((st.bits<<1)|Number(this.level(l.pin.DS)>.5))&255
      if(n===l.pin.STCP)st.current=st.bits
     }
    }
   }
  }else if(op===3){
   this.tones[n]={hz:x,end:y?this.now+y:Infinity};this.levels[n]=x?1:0
  }else if(op===4)this.angles[n]=x
  else if(op===6){
   const l=this.link(n,'stepper','IN1');if(l)this.state[l.id].angle+=x
  }else if(op===8){
   this.levels[n]=x?1:0
   const l=this.link(n,'pixel','DIN')
   if(l)this.visuals[l.id]={pixels:[x]}
  }
 }
 display(kind:number,id:number,bytes:Uint8Array,a:number,b:number){
  const l=kind===0?this.link(id,'pixel','DIN'):kind===1?this.link(id,'tm','CLK'):kind===2?this.link(id,'matrix','DIN'):kind===5?this.link(id,'tft','CS'):this.getChip(id)
  if(!l)return
  if(kind===0){
   const pix=[]
   for(let i=0;i<Math.min(bytes.length,l.count*4);i+=4){
    const v=(k:number)=>Math.round(bytes[i+k]*(a/255))
    pix.push(rgb(v(2),v(1),v(0)))
   }
   this.visuals[l.id]={pixels:pix}
  }else if(kind===1||kind===2)this.visuals[l.id]={segments:Array.from(bytes.slice(0,kind===1?4:8)),value:a<0?0:((a+1)/(kind===1?8:16))}
  else if(kind===3&&l.driver==='lcd'){
   const rows=[],w=Math.abs(a)
   for(let i=0;i<b&&i<4;i++)rows.push(new TextDecoder().decode(bytes.slice(i*w,i*w+w)).replaceAll('\0',' '))
   this.visuals[l.id]={text:rows,value:a>0?1:0}
  }else if(kind===5&&l.driver==='tft'&&a>0&&b>0&&a<=320&&b<=320&&bytes.length===a*b*2){
   this.visuals[l.id]={bitmap:new Uint16Array(bytes.slice().buffer),pw:a,ph:b}
  }else if(kind===4&&l.driver==='oled'){
   const pixels=Array(1024).fill(0)
   for(let k=0;k<Math.min(bytes.length,a*Math.ceil(Math.abs(b)/8));k++)pixels[(k%a)+Math.floor(k/a)*128]=b<0?255-bytes[k]:bytes[k]
   this.visuals[l.id]={pixels}
  }
 }
 updateGps(l:Link){
  const st=this.state[l.id]
  if(this.now<st.uart)return
  st.uart=this.now+1000
  function coordinate(x:number,deg:number){
   const d=Math.floor(Math.abs(x)),m=(Math.abs(x)-d)*60
   return String(d).padStart(deg,'0')+m.toFixed(4).padStart(7,'0')
  }
  const [lat,lon]=l.values
  const time=new Date(this.now).toISOString().slice(11,19).replaceAll(':','')
  const s=`GPRMC,${time}.00,A,${coordinate(lat,2)},${lat<0?'S':'N'},${coordinate(lon,3)},${lon<0?'W':'E'},0.0,0.0,010124,,,A`
  const sum=[...s].reduce((v,c)=>v^c.charCodeAt(0),0)
  this.input('$'+s+'*'+sum.toString(16).padStart(2,'0').toUpperCase()+'\r\n',l.id)
 }
 frame():Frame{
  this.sampleInputs()
  const dt=clamp(this.now-this.previous,0,500);this.previous=this.now
  for(const [n,t] of Object.entries(this.tones))if(this.now>=t.end){t.hz=0;this.levels[+n]=0}
  for(const l of this.links){
   if(!l.power)continue
   const st=this.state[l.id],n=signal(l),v=clamp(this.level(n),0,1)
   const level=(pin:string)=>clamp(this.level(l.pin[pin]),0,1)
   let r:Visual={value:v}
   switch(l.driver){
    case 'multi':{
     r.gpio=l.gpio?.map(q=>{
      if(q.index!==undefined){
       const f=l.fields[q.index]
       return clamp((l.values[q.index]-f.min)/(f.max-f.min),0,1)
      }
      const v=level(q.id)
      return q.low?1-v:v
     })
     break
    }
    case 'led':r.value=clamp(v*l.scale,0,1);break
    case 'rgb':r.rgb=['R','G','B'].map(k=>Math.round(level(k)*255));break
    case 'digital':case 'pump':r.value=l.activeLow?1-v:v;if(l.type==='active'&&r.value)r.tone=2100;break
    case 'tone':r.tone=this.tones[n]?.hz??0;r.value=r.tone?1:0;break
    case 'servo':{
     const target=this.angles[n]??(v>0?180*v:0)
     st.angle+=clamp(target-st.angle,-dt*.55,dt*.55)
     r.angle=round(st.angle);r.value=target;break
    }
    case 'stepper':r.angle=round(st.angle%360);break
    case 'motor':case 'pwm':{
     const target=l.driver==='motor'?(level('IN1')-level('IN2'))*level('PWM'):v
     if(l.type==='fan'||l.driver==='motor'){
      st.v+=(target-st.v)*(1-Math.exp(-dt/180))
      st.angle=(st.angle+dt*st.v*.55)%360;r.angle=round(st.angle);r.value=round(st.v)
     }else r.value=target
     break
    }
    case 'ledbar':case 'segment':r.segments=Object.entries(l.pin).filter(([k])=>k!=='K').map(([,pin])=>Number(this.level(pin)>.5));break
    case 'shift':r.segments=Array.from({length:8},(_,i)=>(st.current>>i)&1);break
    case 'probe':r.value=round(this.analog(n)*this.board.volts);break
    case 'uart':if(l.type==='gps')this.updateGps(l);r.text=[st.buffer];break
    case 'analog':r.value=this.analog(n);break
    case 'rtc':{
     let t=l.values[0]*3600+l.values[1]*60+l.values[2]+Math.floor(this.now/1000)
     r.text=[[Math.floor(t/3600)%24,Math.floor(t/60)%60,t%60].map(k=>String(k).padStart(2,'0')).join(':')];break
    }
    case 'logic':case 'button':case 'switch':r.value=l.values[0];break
    default:continue
   }
   this.visuals[l.id]=r
  }
  const out:Frame={time:Math.floor(this.now),levels:{...this.levels},visuals:{...this.visuals},baud:this.baud,wifi:this.wifi,server:this.server,http:this.http,text:this.pending,loops:this.loops,warning:this.warning,paused:this.paused}
  for(const [key,v] of Object.entries(this.visuals))if(v.bitmap)delete this.visuals[key]
  if(this.automated.length)out.inputs=Object.fromEntries(this.automated.map(k=>[k.id,k.values.slice()]))
  this.pending='';this.warning='';this.http=''
  for(const n of this.adcPins.keys())out.levels[n]=this.analog(n)
  for(const n of this.digitalPins.keys())if(!this.link(n,'encoder')&&!this.link(n,'keypad')&&!this.adcPins.has(n))out.levels[n]=this.digital(n)
  return out
 }
}
