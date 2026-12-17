import {webCode,webDelay,webEnabled} from './dashboard'
import {analyze} from './net'
import {boardFor,codePin} from '../data/boards'
import {isInput,isOutput,model,getLibrary} from '../data/catalog'
import type {Project,Part,Rule,Board,Model,Link,Net,Field} from './schema'
import {uid,hex} from './schema'
export type Channel={id:string;field:number;label:string;name:string;variable:string;min:number;max:number;unit:string;key:string}
const fixed=(n:number,d=4)=>String(+n.toFixed(d))
const str=(s:string)=>JSON.stringify(Array.from(s.replace(/[\x00-\x1f\x7f\ud800-\udfff]/gu,' ')).slice(0,60).join(''))
const plain=(s:string)=>s.replace(/[^а-яА-ЯёЁa-zA-Z0-9_ +.,()%°|#№×/–—-]/g,'').slice(0,50)
const analogNames:Record<string,string>={pot:'knob',ldr:'light',slider:'slider',soil:'moisture',water:'water',tmp36:'temp',lm35:'temp',sound:'sound',rain:'rain',curr:'current',volt:'volts'}
function ident(m:Model,i:number){
 return (m.fields[i].key||({analog:analogNames[m.id]||'level',joy:['axisX','axisY','pressed'][i],button:'pressed',switch:'enabled',logic:'signal',encoder:['position','pressed'][i],keypad:'keyCode',rtc:['hour','minute','second'][i],ir:'command',rfid:'tag'} as Record<string,string>)[m.driver]||'value') 
}
export function channels(p:Project):Channel[]{
 const counts:Record<string,number>={},result:Channel[]=[]
 for(const c of p.parts){
  const m=model(c)
  if(!isInput(m))continue
  m.fields.forEach((f,i)=>{
   if((m.driver==='rfid'||m.driver==='ir')&&i>0)return
   const k=ident(m,i)
   counts[k]=(counts[k]||0)+1
   result.push({id:c.id,field:i,label:c.name+(m.fields.length>1||m.gpio?' · '+f.name:''),name:f.name,variable:k+counts[k],min:f.min,max:m.driver==='keypad'?127:f.max,unit:f.unit,key:k})
  })
 }
 return result
}
export const portsFor=(m:Model):(string|undefined)[]=>m.gpio?m.gpio.filter(g=>g.mode==='out'||g.mode==='pwm').map(g=>g.id):isOutput(m)?[undefined]:[]
const driverFor=(m:Model,port?:string)=>port?m.gpio?.find(g=>g.id===port)?.mode==='pwm'?'pwm':'digital':m.driver
export function outputRange(c:Part,port?:string):[number,number,string]{
 const d=driverFor(model(c),port)
 switch(d){
  case 'servo':return [0,180,'°']
  case 'tone':return [0,5000,'Гц']
  case 'pwm':case 'led':case 'pixel':case 'rgb':case 'shift':return [0,255,'']
  case 'motor':return [-255,255,'']
  case 'ledbar':return [0,8,'']
  case 'segment':return [0,9,'']
  case 'matrix':return [0,8,'']
  case 'stepper':return [-100,100,'шаг.']
  case 'tm':return [-999,9999,'']
  case 'lcd':case 'oled':case 'tft':return [-9999,9999,'']
  default:return [0,1,'']
 }
}
export function makeRule(p:Project,c:Part,port?:string):Rule{
 const m=model(c),d=driverFor(m,port),inputs=channels(p),s=inputs[0],follow=s&&s.max>1&&['servo','pwm','led','pixel','rgb','motor','ledbar','segment','tm','matrix','oled','lcd','tft'].includes(d)
 const display=['oled','tm','lcd','tft'].includes(d)
 const idle=!s&&(['relay','relay2','relay4','motor','fan','pump','stepper'].includes(c.type)||!!c.custom&&['digital','pwm'].includes(d))
 return {id:uid(),target:c.id,port,source:s?.id||'',field:s?.field||0,when:idle?'always':s?display||follow?'follow':'compare':d==='led'||d==='digital'||d==='tone'||d==='servo'||d==='rgb'||d==='matrix'?'blink':'always',
 op:s&&s.max<=1?'==':'>',value:s?s.max<=1?1:Math.round((s.min+s.max)/2):0,
 on:idle?0:d==='tone'?880:d==='servo'?(follow?180:150):d==='stepper'?20:display?1234:outputRange(c,port)[1],off:d==='servo'&&!follow?25:0,period:1200,text:s&&display?s.variable.replace(/\d+$/,'').toUpperCase():'PinLab',color:c.color||'#36d6a5'}
}
export function syncRules(p:Project,smart=false){
 const inputs=channels(p)
 const rules=p.parts.flatMap(c=>portsFor(model(c)).map(port=>{
  const r=p.rules.find(q=>q.target===c.id&&q.port===port)
  if(!r||['compare','toggle','pulse','follow'].includes(r.when)&&!inputs.some(s=>s.id===r.source&&s.field===r.field)||smart&&!r.source&&r.when!=='remote'&&inputs.length)return makeRule(p,c,port)
  if(r.criteria?.length)return {...r,criteria:r.criteria.filter(a=>inputs.some(s=>s.id===a.source&&s.field===a.field))}
  return r
 }))
 return {...p,rules}
}
export function libraries(p:Project){
 const family=boardFor(p.board).family,libs=new Set<string>()
 for(const c of p.parts){
  const m=model(c),lib=getLibrary(m,family)
  if(lib)libs.add(lib)
  if(m.driver==='ds18')libs.add('OneWire')
  if(m.driver==='oled'||m.driver==='tft')libs.add('Adafruit GFX Library')
 }
 return [...libs]
}
export const minInterval=(p:Project)=>p.parts.some(c=>model(c).driver==='dht')?2000:p.parts.some(c=>c.type==='thermo')?250:p.parts.some(c=>c.type==='sonar')?60:5
const chipSetup:Record<string,[string,string,string[],string?]>={
 bme:['Adafruit_BME280','begin(@)',['readTemperature()','readHumidity()','readPressure() / 100.0']],
 bmp:['Adafruit_BMP280','begin(@)',['readTemperature()','readPressure() / 100.0']],
 bmp180:['Adafruit_BMP085','begin()',['readTemperature()','readPressure() / 100.0']],
 bmp3:['Adafruit_BMP3XX','begin_I2C(@)',['temperature','pressure / 100.0'],'$.performReading();'],
 bme680:['Adafruit_BME680','begin(@)',['temperature','humidity','pressure / 100.0','gas_resistance / 1000.0'],'$.performReading();'],
 bh:['BH1750','begin(BH1750::CONTINUOUS_HIGH_RES_MODE, @)',['readLightLevel()']],
 veml:['Adafruit_VEML7700','begin()',['readLux()']],
 aht:['Adafruit_AHTX0','begin()',['!$T.temperature','!$H.relative_humidity'],'sensors_event_t $H, $T;\n$.getEvent(&$H, &$T);'],
 sht:['Adafruit_SHT31','begin(@)',['readTemperature()','readHumidity()']],
 sht4:['Adafruit_SHT4x','begin()',['!$T.temperature','!$H.relative_humidity'],'sensors_event_t $H, $T;\n$.getEvent(&$H, &$T);'],
 si:['Adafruit_Si7021','begin()',['readTemperature()','readHumidity()']],
 mcp:['Adafruit_MCP9808','begin(@)',['readTempC()']],
 mpu:['Adafruit_MPU6050','begin(@)',['!$A.acceleration.x','!$A.acceleration.y','!$A.acceleration.z','!$G.gyro.x','!$G.gyro.y','!$G.gyro.z','!$T.temperature'],'sensors_event_t $A, $G, $T;\n$.getEvent(&$A, &$G, &$T);'],
 adxl:['Adafruit_ADXL345_Unified','begin()',['!$A.acceleration.x','!$A.acceleration.y','!$A.acceleration.z'],'sensors_event_t $A;\n$.getEvent(&$A);'],
 compass:['Adafruit_HMC5883_Unified','begin()',['!$A.magnetic.x','!$A.magnetic.y','!$A.magnetic.z'],'sensors_event_t $A;\n$.getEvent(&$A);'],
 vl:['VL53L0X','init()',['readRangeSingleMillimeters()']],
 ina:['Adafruit_INA219(@)','begin()',['getBusVoltage_V()','getCurrent_mA()']],
 ads:['Adafruit_ADS1115','begin(@)',['readADC_SingleEnded(0)','readADC_SingleEnded(1)','readADC_SingleEnded(2)','readADC_SingleEnded(3)']],
 tcs:['Adafruit_TCS34725','begin()',['!$R','!$G','!$B','!$C'],'uint16_t $R, $G, $B, $C;\n$.getRawData(&$R, &$G, &$B, &$C);'],
 sgp:['Adafruit_SGP30','begin()',['eCO2','TVOC'],'$.IAQmeasure();']
}
const codeRgb=(v:string)=>{
 const c=/^#[0-9a-f]{6}$/i.test(v)?v:'#36d6a5'
 return [1,3,5].map(i=>parseInt(c.slice(i,i+2),16))
}
export function generate(p:Project,net:Net=analyze(p)):string{
 const b=boardFor(p.board),sensors=channels(p),headers=new Set<string>(),global:string[]=[],init:string[]=[],reads:string[]=[],writes:string[]=[],report:string[]=[]
 const gp=(n:number)=>codePin(b,n)
 const adcRead=(n:number)=>{
  if(n<512)return `analogRead(${gp(n)})`
  const converters=net.links.filter(l=>l.type==='ads')
  const target=converters[Math.floor((n-512)/4)]
  const which=converters.filter(l=>l.power).indexOf(target)+1
  const top=Math.round(b.volts*32768/6.144)
  const raw='external'+which+'_'+(n%4)
  reads.push(`long ${raw} = adsMod${which}.readADC_SingleEnded(${n%4});`)
  return `((constrain(${raw}, 0L, ${top}L) * ${b.max}L + ${Math.floor(top/2)}L) / ${top}L)`
 }
 const inc=(s:string)=>headers.add('#include <'+s+'>')
 const web=webCode(p,net,sensors), network=webEnabled(p)
 web.inc.forEach(inc);global.push(...web.global)
 const serial=network||p.log||p.parts.some(x=>['uart','ir','rfid','keypad'].includes(model(x).driver))
 if(serial)init.push('Serial.begin(115200);')
 if(p.parts.some(c=>model(c).address!==undefined)){inc('Wire.h');init.push(b.id==='cam'||b.id==='esp01'?`Wire.begin(${b.i2c[0]}, ${b.i2c[1]});`:'Wire.begin();')}
 if(p.parts.some(c=>['rfid','tft'].includes(model(c).driver))){inc('SPI.h');init.push(b.id==='cam'?'SPI.begin(14, 12, 13);':'SPI.begin();')}
 const counts:Record<string,number>={}
 if(p.parts.some(c=>model(c).registers)){
  global.push(`// Чтение 8- или 16-битного регистра I2C
float readRegisterValue(uint8_t device, uint8_t reg, uint8_t count, bool littleEndian, bool isSigned, uint16_t mask) {
  Wire.beginTransmission(device);
  Wire.write(reg);
  if (Wire.endTransmission(false) != 0) return NAN;
  if (Wire.requestFrom(device, count) != count) return NAN;
  uint16_t a = Wire.read();
  if (count == 1) return isSigned ? (float)(int8_t)a : (float)a;
  uint16_t b = Wire.read();
  uint16_t wordValue = littleEndian ? (b << 8) | a : (a << 8) | b;
  wordValue &= mask;
  return isSigned ? (float)(int16_t)wordValue : (float)wordValue;
}`)
 }
 for(const c of p.parts){
  const m=model(c),d=m.driver,ln=net.links.find(l=>l.id===c.id)!
  const addr=hex(ln.address),gpio=(s:string)=>gp(ln.pin[s]??-1)
  if(d==='resistor'||d==='probe')continue
  if(!ln.power){global.push('// Подключите модуль «'+plain(c.name)+'» и обновите код.');continue}
  if(m.header&&!(d==='matrix'&&b.family!=='avr'))inc(d==='servo'&&b.family==='esp32'?'ESP32Servo.h':m.header)
  const base=(d==='i2c'?c.type:d)+'Mod'
  counts[base]=(counts[base]||0)+1
  const v=base+counts[base],value=(i=0)=>sensors.find(q=>q.id===c.id&&q.field===i)?.variable||'tmp'
  const declare=(s:string,type='float',i=0)=>reads.push(`${type} ${value(i)} = ${s};`)
  const binary=(key:string,i:number,pull=false)=>{
   init.push(`pinMode(${gpio(key)}, ${pull?'INPUT_PULLUP':'INPUT'});`)
   declare(`digitalRead(${gpio(key)}) == ${ln.activeLow?'LOW':'HIGH'}`,'bool',i)
  }
  const pl=(name:string)=>`pinMode(${gpio(name)}, OUTPUT);`
  if(d==='multi'){
   for(const g of m.gpio||[]){
    if(g.index===undefined)continue
    const n=ln.pin[g.id]
    if(g.mode==='analog'){
     const f=m.fields[g.index]
     declare(`${fixed(f.min)} + ${adcRead(n)} * ${fixed(f.max-f.min)} / ${b.max}.0`,'float',g.index)
    }else{
     init.push(`pinMode(${gpio(g.id)}, ${g.mode==='button'?'INPUT_PULLUP':'INPUT'});`)
     declare(`digitalRead(${gpio(g.id)}) == ${g.low?'LOW':'HIGH'}`,'bool',g.index)
    }
   }
  }else if(d==='analog'||d==='joy'){
   const keys=d==='joy'?['X','Y']:[m.pins.find(i=>i.mode==='analog')!.id]
   keys.forEach((k,i)=>{
    const read=adcRead(ln.pin[k]),volts=`(${read} * ${b.volts.toFixed(1)} / ${b.max}.0)`
    const fld=m.fields[i]
    if(c.type==='tmp36')declare(`(${volts} - 0.5) * 100.0`)
    else if(c.type==='lm35')declare(`${volts} * 100.0`)
    else if(c.type==='volt')declare(`${volts} * 5.0`)
    else if(c.type==='curr')declare(`(${volts} - 2.5) / 0.185`)
    else if(c.custom)declare(`${fixed(fld.min)} + ${read} * ${fixed(fld.max-fld.min)} / ${b.max}.0`)
    else declare(`(${read} * 100L + ${Math.floor(b.max/2)}L) / ${b.max}L`,'int',i)
   })
   if(d==='joy')binary('SW',2,true)
  }else if(d==='switch'||d==='button')binary('SW',0,true)
  else if(d==='logic')binary('OUT',0)
  else if(d==='dht'){
   global.push(`DHT ${v}(${gpio('DATA')}, ${c.type==='dht22'?'DHT22':'DHT11'});`)
   init.push(v+'.begin();')
   declare(v+'.readTemperature()')
   declare(v+'.readHumidity()','float',1)
  }else if(d==='ds18'){
   inc('OneWire.h')
   global.push(`OneWire ${v}Bus(${gpio('DQ')});\nDallasTemperature ${v}(&${v}Bus);`)
   init.push(v+'.begin();');reads.push(v+'.requestTemperatures();')
   declare(v+'.getTempCByIndex(0)')
  }else if(d==='sonar'){
   const t=gpio('TRIG'),e=gpio('ECHO')
   init.push(pl('TRIG'),`pinMode(${e}, INPUT);`)
   reads.push(`digitalWrite(${t}, LOW);\ndelayMicroseconds(2);\ndigitalWrite(${t}, HIGH);\ndelayMicroseconds(10);\ndigitalWrite(${t}, LOW);`)
   declare(`pulseIn(${e}, HIGH, 30000UL) / 58.0`)
  }else if(d==='i2c'&&m.registers){
   m.registers.forEach((r,i)=>{
    const call=`readRegisterValue(${addr}, ${hex(r.reg)}, ${r.format.endsWith('8')?1:2}, ${r.format.endsWith('le')}, ${r.format.startsWith('i')}, ${m.id==='as5600'?'0x0FFF':m.id==='lm75'?'0xFFE0':'0xFFFF'})`
    declare(call+(r.scale!==1?' * '+r.scale:'')+(r.offset?' + ('+r.offset+')':''),'float',i)
   })
  }else if(d==='i2c'){
   const [cls,setup,getters,before]=chipSetup[c.type]
   const expand=(s:string)=>s.replaceAll('@',addr).replaceAll('$',v)
   global.push(expand(cls.includes('(')?cls.replace('(',' '+v+'('):cls+' '+v)+';')
   init.push(v+'.'+expand(setup)+';')
   if(before)reads.push(expand(before))
   getters.forEach((g,i)=>declare(expand(g[0]==='!'?g.slice(1):v+'.'+g),'float',i))
  }else if(d==='rtc'){
   global.push(`RTC_${c.type==='rtc7'?'DS1307':'DS3231'} ${v};`)
   init.push(v+'.begin();')
   reads.push(`DateTime ${v}Time = ${v}.now();`)
   ;['hour','minute','second'].forEach((fn,i)=>declare(v+'Time.'+fn+'()','int',i))
  }else if(d==='hx'){
   global.push('HX711 '+v+';')
   init.push(`${v}.begin(${gpio('DT')}, ${gpio('SCK')});\n${v}.set_scale(420.0);  // откалибруйте на своих весах`)
   declare(v+'.get_units(3)')
  }else if(d==='spi'){
   global.push(`MAX6675 ${v}(${gpio('SCK')}, ${gpio('CS')}, ${gpio('SO')});`)
   declare(v+'.readCelsius()')
  }else if(d==='encoder'){
   const k=gpio('CLK')
   init.push(`pinMode(${k}, INPUT_PULLUP);\npinMode(${gpio('DT')}, INPUT_PULLUP);`)
   reads.push(`static int ${value()} = 0;\nstatic int ${v}Prev = HIGH;\nint ${v}Clk = digitalRead(${k});\nif (${v}Prev && !${v}Clk) {\n  ${value()} += digitalRead(${gpio('DT')}) ? 1 : -1;\n}\n${v}Prev = ${v}Clk;`)
   binary('SW',1,true)
  }else if(d==='keypad'){
   const arr=(start:string)=>[1,2,3,4].map(i=>gpio(start+i)).join(', ')
   global.push(`char ${v}Map[4][4] = {\n  {'1','2','3','A'}, {'4','5','6','B'},\n  {'7','8','9','C'}, {'*','0','#','D'}\n};\nbyte ${v}Rows[] = {${arr('R')}};\nbyte ${v}Cols[] = {${arr('C')}};\nKeypad ${v}(makeKeymap(${v}Map), ${v}Rows, ${v}Cols, 4, 4);`)
   declare(v+'.getKey()','char')
   reads.push(`if (${value()}) Serial.println(${value()});`)
  }else if(d==='uart'){
   if(b.family==='esp32'){
    global.push('HardwareSerial '+v+'(1);')
    init.push(`${v}.begin(9600, SERIAL_8N1, ${gpio('TX')}, ${gpio('RX')});`)
   }else{
    inc('SoftwareSerial.h')
    global.push(`SoftwareSerial ${v}(${gpio('TX')}, ${gpio('RX')});`)
    init.push(v+'.begin(9600);')
   }
   reads.push(`while (${v}.available()) Serial.write(${v}.read());\nwhile (Serial.available()) ${v}.write(Serial.read());`)
  }else if(d==='rfid'){
   global.push(`MFRC522 ${v}(${gpio('SS')}, ${gpio('RST')});`)
   init.push(v+'.PCD_Init();')
   declare(`(${v}.PICC_IsNewCardPresent() && ${v}.PICC_ReadCardSerial()) ? ${v}.uid.uidByte[3] : 0`,'int')
  }else if(d==='ir'){
   init.push(`IrReceiver.begin(${gpio('OUT')});`)
   reads.push(`int ${value()} = 0;\nif (IrReceiver.decode()) {\n  ${value()} = IrReceiver.decodedIRData.command;\n  IrReceiver.resume();\n}`)
  }
  if(isInput(m)&&p.log){
   for(const sensor of sensors.filter(s=>s.id===c.id&&m.driver!=='keypad'))report.push(sensor.variable)
  }
  if(!isOutput(m))continue
  for(const port of portsFor(m)){
  const d=driverFor(m,port),v=base+counts[base]+(port?'Pin'+port:'')
  const line=port?m.gpio?.find(g=>g.id===port):undefined,remoteKey=c.id+':'+(port||'')
  const r=p.rules.find(k=>k.target===c.id&&k.port===port)||makeRule(p,c,port),s=sensors.find(t=>t.id===r.source&&t.field===r.field&&net.links.find(l=>l.id===t.id)?.power)
  const source=s?.variable||'0',follow=r.when==='follow'&&!!s,display=['tm','oled','lcd','tft'].includes(d)
  let cmp:string|null=r.when==='blink'?`(millis() % ${r.period}UL) < ${Math.round(r.period/2)}UL`:null
  if(r.when==='remote')cmp=web.remote.has(remoteKey)?'panelState['+web.remote.get(remoteKey)+']':'false'
  if(r.when==='compare'||r.when==='toggle'||r.when==='pulse'){
   const terms=[r,...r.criteria||[]].map((a,i)=>{
    const channel=sensors.find(t=>t.id===a.source&&t.field===a.field&&net.links.find(l=>l.id===t.id)?.power)
    if(!channel)return 'false'
    const compare=`${channel.variable} ${a.op} ${fixed(a.value)}`
    if(i===0&&r.hysteresis&&r.hysteresis>0&&['>','<','>=','<='].includes(a.op)){
     const active=v+'Above'
     const leave=a.value+(a.op.startsWith('>')?-1:1)*r.hysteresis
     writes.push(`static bool ${active} = false;\n${active} = ${active} ? (${channel.variable} ${a.op} ${fixed(leave)}) : (${compare});`)
     return active
    }
    return compare
   })
   cmp=terms.length===1?terms[0]:terms.map(t=>'('+t+')').join(r.join==='or'?' || ':' && ')
   if(r.when==='toggle'||r.when==='pulse'){
    const state=v+'State',edge=v+'Prev',ok=v+'Input'
    writes.push(`static bool ${state} = false, ${edge} = false;\nbool ${ok} = ${cmp};`)
    if(r.when==='toggle')writes.push(`if (${ok} && !${edge}) ${state} = !${state};`)
    else writes.push(`static unsigned long ${v}Since = 0;\nif (${ok} && !${edge}) {\n  ${v}Since = millis();\n  ${state} = true;\n}\nif (millis() - ${v}Since >= ${r.period}UL) ${state} = false;`)
    writes.push(`${edge} = ${ok};`)
    cmp=state
   }
  }
  const exp=r.when==='follow'&&!s?fixed(r.off):follow&&display?source:follow&&s?(Math.abs(s.max-s.min)<.1||Math.abs((s.max-s.min)*10*(r.on-r.off))>2100000000?`(long)(${r.off} + ((double)${source} - (${fixed(s.min)})) * (${r.on-r.off}) / ${fixed(s.max-s.min)})`:`map((long)(${source} * 10), ${Math.round(s.min*10)}, ${Math.round(s.max*10)}, ${r.off}, ${r.on})`):cmp?`(${cmp}) ? ${r.on} : ${r.off}`:fixed(r.on)
  const val=v+'Val',g=(name:string)=>ln.pin[name],outKey=port||m.pins.find(k=>k.mode==='out'||k.mode==='pwm')?.id||''
  const boolExp=cmp&&r.on!==0&&r.off===0?cmp:`(${exp}) != 0`
  const logic=(line?.low??ln.activeLow)?`!(${boolExp})`:boolExp
  const digital=(name:string)=>writes.push(`digitalWrite(${gpio(name)}, (${logic}) ? HIGH : LOW);`)
  if(p.parts.length>3||port)writes.push('// '+plain(c.name)+(port?' · '+port:''))
  if(d==='led'||d==='digital'||d==='pwm'||d==='pump'){
   if(g(outKey)<0)continue
   if(line?.low??ln.activeLow)init.push(`digitalWrite(${gpio(outKey)}, HIGH);`)
   init.push(pl(outKey))
   if((d==='led'&&(follow||![0,255].includes(r.on)||![0,255].includes(r.off))||d==='pwm')&&b.pwm.includes(g(outKey)))writes.push(`analogWrite(${gpio(outKey)}, ${line?.low?'255 - ('+exp+')':exp});`)
   else digital(outKey)
  }else if(d==='servo'){
   global.push(`Servo ${v};`);init.push(`${v}.attach(${gpio('SIG')});`)
   writes.push(`${v}.write(${exp});`)
  }else if(d==='tone'){
   init.push(pl('SIG'))
   writes.push(`int ${val} = ${exp};\nif (${val} > 0) tone(${gpio('SIG')}, ${val});\nelse noTone(${gpio('SIG')});`)
  }else if(d==='rgb'||d==='pixel'){
   const colors=codeRgb(r.color||c.color||'#f05f33')
   writes.push(`int ${val} = ${exp};`)
   if(d==='rgb'){
    ;['R','G','B'].forEach((k,i)=>{init.push(pl(k));writes.push(`analogWrite(${gpio(k)}, ${val} * ${colors[i]}L / 255);`)})
   }else{
    global.push(`Adafruit_NeoPixel ${v}(${c.count||8}, ${gpio('DIN')}, NEO_GRB + NEO_KHZ800);`)
    init.push(v+'.begin();')
    writes.push(`${v}.setBrightness(${val});\n${v}.fill(${v}.Color(${colors.join(', ')}));\n${v}.show();`)
   }
  }else if(d==='motor'){
   init.push(pl('PWM'),pl('IN1'),pl('IN2'))
   writes.push(`int ${val} = ${exp};\ndigitalWrite(${gpio('IN1')}, ${val} > 0);\ndigitalWrite(${gpio('IN2')}, ${val} < 0);\nanalogWrite(${gpio('PWM')}, abs(${val}));`)
  }else if(d==='stepper'){
   global.push(`Stepper ${v}(2048, ${gpio('IN1')}, ${gpio('IN3')}, ${gpio('IN2')}, ${gpio('IN4')});`)
   init.push(v+'.setSpeed(10);')
   writes.push(`${v}.step(${exp});`)
  }else if(d==='tm'){
   global.push(`TM1637Display ${v}(${gpio('CLK')}, ${gpio('DIO')});`);init.push(v+'.setBrightness(5);')
   writes.push(`${v}.showNumberDec((int)(${exp}));`)
  }else if(d==='tft'){
   inc('Adafruit_GFX.h')
   const cls='Adafruit_'+m.chip
   global.push(`${cls} ${v}(${gpio('CS')}, ${gpio('DC')}, ${gpio('RST')});`)
   const start=c.type==='st7735'?'initR(INITR_BLACKTAB)':c.type==='st7789'?'init(240, 240)':'begin()'
   const scale=c.type==='st7735'?1:2
   init.push(`${v}.${start};\n${v}.setRotation(1);\n${v}.fillScreen(0x0862);\n${v}.setTextWrap(false);\n${v}.setTextColor(0x6F5C);\n${v}.setTextSize(${scale});\n${v}.setCursor(10, 14);\n${v}.print(${str(r.text)});\n${v}.drawFastHLine(10, ${scale*18+18}, ${v}.width() - 20, 0x3B4D);`)
   const y=scale*23+30
   writes.push(`${v}.fillRect(8, ${y}, ${v}.width() - 16, ${scale*16+15}, 0x0862);\n${v}.setTextSize(${scale*2+1});\n${v}.setCursor(10, ${y});\n${v}.setTextColor(0xFFFF);\n${v}.print(${exp});`)
  }else if(d==='lcd'||d==='oled'){
   const print=`${v}.print(${exp});`
   if(d==='lcd'){
    const n=c.type==='lcd'?16:20
    global.push(`LiquidCrystal_I2C ${v}(${addr}, ${n}, ${n===16?2:4});`)
    init.push(v+'.init();',v+'.backlight();')
    writes.push(`${v}.setCursor(0, 0);\n${v}.print(${str(r.text)});\n${v}.setCursor(0, 1);\n${print}\n${v}.print("      ");`)
   }else{
    inc('Adafruit_GFX.h')
    if(c.type==='sh1106')global.push(`Adafruit_SH1106G ${v}(128, 64, &Wire, -1);`)
    else global.push(`Adafruit_SSD1306 ${v}(128, ${c.type==='oled32'?32:64}, &Wire, -1);`)
    if(c.type==='sh1106')init.push(`${v}.begin(${addr}, true);\n${v}.setTextColor(SH110X_WHITE);`)
    else init.push(`${v}.begin(SSD1306_SWITCHCAPVCC, ${addr});\n${v}.setTextColor(SSD1306_WHITE);`)
    if(c.type==='oled32')writes.push(`${v}.clearDisplay();\n${v}.setTextSize(1);\n${v}.setCursor(2, 1);\n${v}.print(${str(r.text)});\n${v}.setTextSize(2);\n${v}.setCursor(2, 14);\n${print}\n${v}.display();`)
    else writes.push(`${v}.clearDisplay();\n${v}.setTextSize(1);\n${v}.setCursor(4, 5);\n${v}.print(${str(r.text)});\n${v}.drawLine(4, 18, 123, 18, 1);\n${v}.setTextSize(3);\n${v}.setCursor(5, 29);\n${print}\n${v}.display();`)
   }
  }else if(d==='matrix'&&b.family!=='avr'){
   const din=gpio('DIN'),clk=gpio('CLK'),cs=gpio('CS')
   global.push(`void ${v}Write(byte reg, byte data) {\n  digitalWrite(${cs}, LOW);\n  shiftOut(${din}, ${clk}, MSBFIRST, reg);\n  shiftOut(${din}, ${clk}, MSBFIRST, data);\n  digitalWrite(${cs}, HIGH);\n}`)
   init.push(pl('DIN'),pl('CLK'),pl('CS'),`${v}Write(0x0F, 0);\n${v}Write(0x09, 0);\n${v}Write(0x0B, 7);\n${v}Write(0x0A, 5);\n${v}Write(0x0C, 1);`)
   writes.push(`int ${val} = ${exp};\nfor (int i = 0; i < 8; i++) {\n  ${v}Write(i + 1, i < ${val} ? 255 : 0);\n}`)
  }else if(d==='matrix'){
   global.push(`LedControl ${v}(${gpio('DIN')}, ${gpio('CLK')}, ${gpio('CS')}, 1);`)
   init.push(v+'.shutdown(0, false);',v+'.setIntensity(0, 5);')
   writes.push(`int ${val} = ${exp};\nfor (int i = 0; i < 8; i++) {\n  ${v}.setRow(0, i, i < ${val} ? 255 : 0);\n}`)
  }else if(d==='shift'){
   init.push(pl('DS'),pl('SHCP'),pl('STCP'))
   writes.push(`digitalWrite(${gpio('STCP')}, LOW);\nshiftOut(${gpio('DS')}, ${gpio('SHCP')}, MSBFIRST, ${exp});\ndigitalWrite(${gpio('STCP')}, HIGH);`)
  }else if(d==='segment'||d==='ledbar'){
   const keys=m.pins.filter(x=>x.mode==='out').map(x=>gpio(x.id))
   global.push(`const byte ${v}[] = {${keys.join(', ')}};`)
   init.push(`for (byte i = 0; i < 8; i++) pinMode(${v}[i], OUTPUT);`)
   if(d==='segment')global.push(`const byte ${v}Mask[] = {63, 6, 91, 79, 102, 109, 125, 7, 127, 111};`)
   writes.push(`int ${val} = ${exp};\nfor (byte i = 0; i < 8; i++) {\n  digitalWrite(${v}[i], ${d==='segment'?`bitRead(${v}Mask[constrain(${val}, 0, 9)], i)`:'i < '+val});\n}`)
  }
  }
 }
 if(report.length){
  report.forEach((v,i)=>{writes.push(`Serial.print("${i?'  ':''}${v}:");\nSerial.${i===report.length-1?'println':'print'}(${v});`)})
 }
 init.push(...web.init);writes.push(...web.write)
 const block=(s:string[])=>s.join('\n').split('\n').map(l=>l?'  '+l:'').join('\n')
 const ms=Math.max(p.interval,minInterval(p))
 const top=[...headers,...(headers.size?['']:[]),...global].join('\n')
 const loop=[...reads,...(reads.length&&writes.length?['']:[]),...writes,network?webDelay(ms):`delay(${ms});`]
 return `// ${plain(p.title)} · ${b.name}\n${top?top+'\n\n':'\n'}void setup() {\n${block(init)}\n}\n\nvoid loop() {\n${block(loop)}\n}\n`
}
export const sketch=(p:Project,net?:Net)=>p.mode==='rules'?generate(p,net):p.code
