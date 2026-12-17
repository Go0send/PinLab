import {boardFor,pinNum,pinName,pinText} from '../data/boards'
import {makePart,model} from '../data/catalog'
import type {Board,Link,Net,Flag,Mode,Part,Project,Wire,Pin,Model} from './schema'
import {hex,uid} from './schema'
export const pointKey=(part:string,pin:string)=>part+':'+pin
export const owner=(ref:string)=>ref.split(':')[0]
export const terminal=(ref:string)=>ref.split(':')[1]||''
export const isBoard=(ref:string)=>ref.startsWith('b:')
export function opposite(w:Wire,key:string){return w.a===key?w.b:w.b===key?w.a:''}
export const wire=(a:string,b:string,color?:string):Wire=>({a,b,color,id:uid()})
const busModes:Mode[]=['sda','scl','mosi','miso','sck']
export function busPin(b:Board,mode:Mode){return ({sda:b.i2c[0],scl:b.i2c[1],mosi:b.spi[0],miso:b.spi[1],sck:b.spi[2]} as Partial<Record<Mode,number>>)[mode]}
export const modes:Record<Mode,string>={sda:'I²C · данные',scl:'I²C · тактирование',sck:'SPI · тактирование',miso:'SPI · MISO',mosi:'SPI · MOSI',ground:'Земля',power:'Питание',out:'Выход платы',in:'Вход платы',bus:'Линия данных',analog:'Аналоговый вход',button:'Вход с подтяжкой',pwm:'ШИМ',servo:'Сигнал сервопривода',passive:'Контакт',channel:'Вход внешнего АЦП'}
export function suitable(b:Board,m:Model,mode:Mode):number[]{
 if(mode==='channel')return []
 if(mode==='power')return [m.voltage===5?-5:m.voltage===3.3?-3:b.family==='avr'?-5:-3]
 if(mode==='ground')return [-2]
 if(mode==='analog')return b.analog
 if(busModes.includes(mode))return [busPin(b,mode)??-1]
 if(mode==='pwm')return b.pwm
 if(mode==='in')return b.digital.concat(b.inputs.filter(n=>b.family==='esp32'&&b.analog.includes(n)))
 if(mode==='button')return b.digital.filter(n=>!(b.family==='esp8266'&&n===16))
 return b.digital
}
function usedMap(p:Project){
 const board=boardFor(p.board),used=new Map<number,Mode[]>()
 for(const w of p.wires){
  for(const [a,b] of [[w.a,w.b],[w.b,w.a]])if(isBoard(a)){
   const n=pinNum(board,terminal(a)),part=p.parts.find(i=>i.id===owner(b))
   const mode=part?model(part).pins.find(q=>q.id===terminal(b))?.mode:undefined
   if(n>=0)used.set(n,[...(used.get(n)||[]),mode||'out'])
  }
 }
 return used
}
export function autoConnect(p:Project,id:string,replace=false):Project{
 const part=p.parts.find(x=>x.id===id)
 if(!part)return p
 const m=model(part),b=boardFor(p.board)
 const wires=replace?p.wires.filter(w=>owner(w.a)!==id&&owner(w.b)!==id):p.wires.slice()
 let parts=p.parts.slice(),q={...p,parts,wires}
 if(m.driver==='supply'){
  if(!wires.some(w=>opposite(w,id+':GND')))wires.push(wire(id+':GND','b:'+pinName(b,-2)))
  return q
 }
 const used=usedMap(q)
 const reserved=new Set<number>([...b.i2c])
 for(const comp of parts)for(const pin of model(comp).pins){const n=busPin(b,pin.mode);if(n!==undefined)reserved.add(n)}
 if(m.driver==='resistor'||m.driver==='probe'){
  if(m.driver==='probe'&&!wires.some(w=>opposite(w,id+':GND'))){
   wires.push(wire(id+':GND','b:'+pinName(b,-2)))
   const existing=p.parts.find(c=>['led','pwm','digital','analog'].includes(model(c).driver))
   if(existing){
    const pin=model(existing).pins.find(i=>['analog','pwm','out'].includes(i.mode))
    const ref=pin&&wires.map(w=>opposite(w,existing.id+':'+pin.id)).find(Boolean)
    if(ref&&!wires.some(w=>opposite(w,id+':IN')))wires.push(wire(id+':IN',ref))
   }
  }
  return q
 }
 for(const pin of m.pins){
  const key=id+':'+pin.id
  if(wires.some(w=>opposite(w,key)))continue
  let options=suitable(b,m,pin.mode).filter(n=>n!==-1&&pinName(b,n)&&(!used.has(n)||busModes.includes(pin.mode)&&used.get(n)!.every(z=>z===pin.mode)))
  const rank=(n:number)=> (b.warn.includes(n)?100:0)+(reserved.has(n)&&!busModes.includes(pin.mode)?50:0)+
   (pin.mode==='out'&&m.driver==='led'&&!b.pwm.includes(n)?6:0)+(pin.mode==='analog'&&b.family==='esp32'&&b.id==='esp32'&&n<32?15:0)+
   (pin.mode==='in'&&m.driver==='sonar'&&n===16&&b.family==='esp8266'?10:0)
  options.sort((x,y)=>rank(x)-rank(y))
  let n=options[0]
  if(pin.mode==='channel')continue
  if(pin.mode==='power'&&m.voltage===5){
   let src=parts.find(k=>k.type==='supply')
   if(!src&&n===undefined&&parts.length<146){
    src=makePart('supply',part.x,part.y+m.h+90)
    parts.push(src);wires.push(wire(src.id+':GND','b:'+pinName(b,-2)))
   }
   if(src){wires.push(wire(key,src.id+':5V'));continue}
  }
  if(pin.mode==='analog'&&(n===undefined||m.driver==='joy'&&b.analog.length<2||['esp12','esp8285'].includes(b.id))){
   const free=(id:string)=>[0,1,2,3].find(i=>!wires.some(w=>opposite(w,id+':A'+i)))
   let converter=parts.find(c=>c.type==='ads'&&free(c.id)!==undefined)
   const addr=[0x48,0x49,0x4a,0x4b].find(a=>!parts.some(c=>c.address===a))
   if(!converter&&addr!==undefined&&b.family==='esp8266'&&parts.length<146&&b.i2c.every((k,i)=>!used.has(k)||used.get(k)?.every(v=>v===(i?'scl':'sda')))){
    converter=makePart('ads',part.x,part.y+Math.max(207,m.h+78))
    converter.address=addr
    if(addr!==0x48)converter.name+=' '+hex(addr)
    parts.push(converter)
    const temp=autoConnect(q,converter.id)
    wires.push(...temp.wires.slice(wires.length))
    used.set(b.i2c[0],['sda']);used.set(b.i2c[1],['scl'])
   }
   if(converter){wires.push(wire(key,converter.id+':A'+free(converter.id)));continue}
  }
  if(n===undefined)continue
  const names=b.rows.flat().filter(x=>pinNum(b,x)===n)
  const terminalName=part.x>p.origin.x+b.width/2&&names.length>1?names.find(x=>b.rows[1].includes(x))||names[0]:names[0]
  const end='b:'+terminalName
  if(m.id==='bare'&&pin.id==='A'){
   const res=makePart('res',part.x-22,part.y+155)
   res.name='330 Ом'
   const free=parts.find(c=>c.type==='res'&&!wires.some(w=>owner(w.a)===c.id||owner(w.b)===c.id))
   if(!free)parts.push(res)
   const rid=free?.id??res.id
   wires.push(wire(key,rid+':2'),wire(rid+':1',end))
  }else wires.push(wire(key,end))
  if(n>=0)used.set(n,[...(used.get(n)||[]),pin.mode])
 }
 return q
}
export function rewireAll(p:Project,reset=false){
 let q={...p,wires:reset?[]:p.wires}
 const scores=(c:Part)=>{const m=model(c);return m.driver==='probe'?4:m.address!==undefined||m.driver==='rfid'?0:m.pins.some(s=>s.mode==='analog'||s.mode==='pwm')?1:2}
 const sorted=p.parts.slice().sort((a,b)=>scores(a)-scores(b))
 for(const item of sorted)q=autoConnect(q,item.id)
 return q
}
export function connect(p:Project,a:string,b:string){
 if(a===b||p.wires.some(w=>opposite(w,a)===b))return p
 let wires=p.wires.filter(w=>{
  const source=(ref:string)=>isBoard(ref)||p.parts.some(c=>c.id===owner(ref)&&c.type==='supply'&&terminal(ref)!=='GND')
  for(const [x,y] of [[a,b],[b,a]])if(!source(x)&&source(y)&&source(opposite(w,x)))return false
  return true
 })
 return {...p,wires:[...wires,wire(a,b)]}
}
export const palette=['#58c5ff','#ff747d','#a7b3c9','#f5bd54','#b98afa','#74e8c1','#ff92c9','#68dced','#e3e580']
export function wireColor(w:Wire,p:Project){
 if(w.color)return w.color
 const bt=boardFor(p.board)
 const key=isBoard(w.a)?w.a:w.b
 const n=isBoard(key)?pinNum(bt,terminal(key)):-1
 if(n===-2)return palette[2]
 if(n<-2)return palette[1]
 const ref=isBoard(w.a)?w.b:w.a,part=p.parts.find(c=>c.id===owner(ref))
 const pin=part?model(part).pins.find(x=>x.id===terminal(ref)):undefined
 if(pin){
  if(pin.mode==='power')return palette[1]
  if(pin.mode==='ground')return palette[2]
  if(pin.mode==='sda'||pin.mode==='analog')return palette[3]
  if(pin.mode==='scl'||pin.mode==='bus')return palette[4]
  if(pin.id==='R')return palette[1]
  if(pin.id==='B')return palette[0]
  if(pin.id==='G')return palette[5]
  if(pin.mode==='in'||pin.mode==='button')return palette[5]
 }
 return palette[[0,5,6,7,3,8][Math.abs(n)%6]]
}
class Nets{
 parents=new Map<string,string>()
 find(n:string):string{
  let key=n
  while(this.parents.has(key)&&key!==this.parents.get(key))key=this.parents.get(key)!
  this.parents.set(n,key)
  return key
 }
 pair(a:string,b:string){this.parents.set(this.find(a),this.find(b))}
}
import {webEnabled,validWiFi} from './dashboard'
export function analyze(p:Project):Net{
 const b=boardFor(p.board),nets=new Nets(),numbers:Record<string,number[]>={},boardPins:Record<string,number>={},problems:Flag[]=[],links:Link[]=[],pin:Record<string,string>={}
 if(p.mode==='rules'){
  if(webEnabled(p)&&!validWiFi(p.web))problems.push({level:'error',text:'Проверьте имя и пароль точки доступа во вкладке «Логика».'})
  const remote=p.rules.filter(r=>r.when==='remote').length
  if(remote&&!webEnabled(p))problems.push({level:'error',text:'Для управления по Wi-Fi нужна веб-панель на совместимой ESP. Включите её или выберите другой режим выхода.'})
  if(remote>16)problems.push({level:'error',text:'Панель поддерживает до 16 кнопок управления.'})
  if(webEnabled(p)&&p.parts.reduce((n,c)=>n+model(c).fields.length,0)>24)problems.push({level:'info',text:'На веб-панель выводятся первые 24 канала датчиков.'})
 }
 const complain=(level:Flag['level'],text:string,c?:Part)=>problems.push({level,text,part:c?.id})
 const has=new Set<string>()
 for(const w of p.wires){nets.pair(w.a,w.b);has.add(w.a);has.add(w.b)}
 for(const k of b.rows.flat()){
  const n=pinNum(b,k);boardPins[k]=n
  const root=nets.find('b:'+k)
  ;(numbers[root]??=[]).push(n)
 }
 for(const c of p.parts.filter(k=>k.type==='supply')){
  const common=numbers[nets.find(c.id+':GND')]?.includes(-2)
  if(!common){complain('error',c.name+' · соедините GND источника с GND платы.',c);continue}
  for(const [name,value] of [['5V',-5],['3V3',-3]] as const){
   const root=nets.find(c.id+':'+name)
   if(numbers[root]?.includes(value))complain('error','В одну линию объединены два источника питания. Проверьте '+name+'.',c)
   ;(numbers[root]??=[]).push(value)
  }
 }
 const fixed:Record<string,number>={}
 for(const [net,nums] of Object.entries(numbers)){
  fixed[net]=nums[0]
  if(new Set(nums).size>1){
   const names=nums.map(x=>pinText(b,pinName(b,x))||(x===-5?'5V':x===-3?'3V3':'служебный вывод')).join(' и ')
   complain('error',(nums.some(x=>x<-1)?'Короткое замыкание или вывод под питанием. ':'Соединены разные выводы платы. ')+names)
   fixed[net]=-1
  }
 }
 const external=new Map<number,{ref:string;label:string;part:Part}>()
 for(const [index,c] of p.parts.filter(q=>q.type==='ads').entries()){
  for(const k of [0,1,2,3]){
   const ref=c.id+':A'+k,root=nets.find(ref),n=512+4*index+k
   if(!has.has(ref))continue
   if(fixed[root]!==undefined){
    complain('error',c.name+' · A'+k+' соединён с другим входом или платой. Для внешнего АЦП подключите к нему выход датчика.',c)
    continue
   }
   fixed[root]=n;external.set(n,{ref,part:c,label:c.name+' A'+k})
  }
 }
 const resistors=p.parts.filter(c=>c.type==='res').map(c=>({a:nets.find(c.id+':1'),b:nets.find(c.id+':2'),r:c.resistance??330,id:c.id}))
 const resist=(root:string)=>resistors.filter(r=>r.a===root||r.b===root).map(r=>({n:fixed[r.a===root?r.b:r.a],r:r.r,id:r.id})).filter(i=>i.n!==undefined)
 const occupied=new Map<number,{c:Part,pin:Pin}[]>(),addresses=new Map<number,string>()
 for(const c of p.parts){
  const m=model(c),mPin:Record<string,number>={},name=c.name||m.short
  let power=true,resistance=0,ratio=1
  const missing:string[]=[]
  for(const socket of m.pins){
   const key=c.id+':'+socket.id
   const net=nets.find(key),series=resist(net)
   let n=fixed[net]??-1
   if(n===-1&&series.length===1){n=series[0].n;resistance+=series[0].r}
   mPin[socket.id]=n
   pin[key]=external.get(n)?.label||(n!==-1?pinName(b,n):'')||(n===-5?'5V':n===-3?'3V3':'')
   if(m.driver==='supply'){
    if(socket.mode==='ground'&&n!==-2)power=false
    continue
   }
   if(socket.mode==='channel')continue
   if(n>=512){
    if(socket.mode!=='analog'){complain('error',name+' · к ADS1115 нужен аналоговый выход.',c);power=false}
    else occupied.set(n,[...(occupied.get(n)??[]),{c,pin:socket}])
    continue
   }
   if(m.driver==='resistor'){
    if(!has.has(key))missing.push(socket.id)
    continue
   }
   if(n===-1){power=false;missing.push(socket.id);continue}
   if(socket.mode==='ground'||socket.mode==='power'){
    if(socket.mode==='ground'&&n!==-2||socket.mode==='power'&&n!==-3&&n!==-5){
     power=false;complain('error',name+' · '+socket.id+' подключён к неверному выводу.',c)
    }else if(socket.mode==='power'){
     const v=n===-3?3.3:5
     if(m.voltage&&m.voltage!==v){complain('warning',name+' рассчитан на '+m.voltage+' В. Подано '+v+' В.',c)}
     if(v===5&&b.volts===3.3&&['analog','in','bus','sda'].some(kind=>m.pins.some(x=>x.mode===kind))&&!m.warning)complain('warning',name+' · убедитесь, что сигнал на ESP не превышает 3,3 В.',c)
    }
    continue
   }
   if(n<0){
    if(m.driver==='led'&&socket.id==='A'&&n<-2)continue
    if(m.driver==='probe')continue
    power=false;complain('error',name+' · '+socket.id+' требуется сигнальный вывод.',c);continue
   }
   if(!suitable(b,m,socket.mode).includes(n)){
    if(busModes.includes(socket.mode)){
     complain('warning',name+' · для '+socket.id+' в стандартном режиме нужен '+pinText(b,pinName(b,busPin(b,socket.mode)??-1))+'.',c)
     power=false
    }else if(socket.mode==='pwm'&&b.digital.includes(n)){
     complain('warning',name+' · '+pinText(b,pinName(b,n))+' без ШИМ. Доступны два уровня.',c)
    }else{
     complain('error',name+' · '+pinText(b,pinName(b,n))+' не поддерживает «'+modes[socket.mode]+'».',c)
     power=false
    }
   }
   if(socket.mode==='analog'&&['esp12','esp8285'].includes(b.id))complain('warning',name+' · на голом ESP8266 диапазон A0 ограничен 1 В. Проверьте делитель на своей плате или используйте дополнительный АЦП.',c)
   if(socket.mode==='analog'&&['esp32','devkitc','cam','d1-32'].includes(b.id)&&n<32&&(p.mode==='rules'?webEnabled(p):/WiFi\b/.test(p.code)))complain('warning',name+' · на классическом ESP32 входы ADC2 могут быть заняты Wi-Fi. Выберите доступный ADC1 или внешний АЦП.',c)
   if(b.warn.includes(n)&&!busModes.includes(socket.mode))complain('info',name+' · '+pinText(b,pinName(b,n))+' также задействован при загрузке, в UART или USB. Проверьте свою плату.',c)
   if(m.driver!=='probe')occupied.set(n,[...(occupied.get(n)??[]),{c,pin:socket}])
  }
  if(missing.length)complain('warning',m.driver==='joy'&&b.analog.length<2?name+' · для двух осей нужны два входа АЦП. Освободите шину I²C для ADS1115 или выберите другую плату.':name+' · подключите '+missing.join(', ')+'.',c)
  const addr=c.address??m.address??-1
  if(addr>=0&&power){
   if(addresses.has(addr)){complain('error','Совпадают адреса I²C '+hex(addr)+' у '+addresses.get(addr)+' и '+name+'.',c);power=false}
   addresses.set(addr,name)
  }
  if(m.id==='bare'){
   if(!resistance&&power)complain('error',name+' · добавьте последовательный резистор, например 330 Ом.',c)
   if(resistance&&resistance<100)complain('warning',name+' · проверьте ток светодиода. Сопротивление меньше 100 Ом.',c)
   ratio=Math.min(1,330/(resistance||1))
  }
  if(m.voltage===5&&b.volts===3.3&&mPin.VCC===-5&&pinName(b,-5)==='VIN'&&!p.wires.some(w=>opposite(w,c.id+':VCC').endsWith(':5V')))complain('info',name+' · в модели VIN принят за 5 В. Проверьте назначение VIN и питание своего модуля.',c)
  if(m.warning&&b.volts===3.3&&m.voltage===5||m.warning&&m.group==='Движение'||m.warning&&m.voltage===3.3&&b.volts===5)complain('info',name+' · '+m.warning,c)
  links.push({id:c.id,registers:m.registers,gpio:m.gpio,signals:c.signals,type:c.type,driver:m.driver,values:c.values,address:addr,pin:mPin,power,activeLow:c.activeLow??false,count:c.count??8,scale:ratio,fields:m.fields,resistance:c.resistance})
 }
 for(const link of links){
  if(link.type==='ads')continue
  for(const n of Object.values(link.pin))if(n>=512){
   const adc=external.get(n)
   if(!adc||!links.find(l=>l.id===adc.part.id)?.power){link.power=false;complain('warning','Подключите внешний АЦП для модуля «'+p.parts.find(q=>q.id===link.id)!.name+'».',p.parts.find(q=>q.id===link.id))}
  }
 }
 for(const [n,list] of occupied){
  if(list.length===1||list.every(x=>x.pin.mode===list[0].pin.mode&&busModes.includes(x.pin.mode)))continue
  const conflict=list.some(x=>!['out','pwm'].includes(x.pin.mode))
  complain(conflict?'error':'warning',(external.get(n)?.label||pinText(b,pinName(b,n)))+' · '+(conflict?'конфликт линий':'общий выход')+' у '+list.map(x=>x.c.name+' '+x.pin.id).join(', ')+'.',list[0].c)
 }
 return {links,problems,pin,boardPins}
}
