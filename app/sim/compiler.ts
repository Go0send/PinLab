import {catalog} from '../data/catalog'
import {validateFiles} from '../models/files'
import type {Board,Flag,SourceFile} from '../models/schema'
export const simHeaders=new Set(['Arduino.h','PinLab.h','WString.h','Print.h','Stream.h','pins_arduino.h','avr/pgmspace.h','pgmspace.h','HardwareSerial.h','Adafruit_ST77xx.h','Wire.h','SPI.h','EEPROM.h','SoftwareSerial.h','Adafruit_Sensor.h','Adafruit_GFX.h','OneWire.h','ESP32Servo.h','FastLED.h','NewPing.h','DHTesp.h','WiFi.h','ESP8266WiFi.h','WebServer.h','ESP8266WebServer.h','Preferences.h',...catalog.map(m=>m.header||'')])
export function boardHeader(b:Board){
 const m:Record<string,string|number>={PL_ADC:b.max,PL_VCC:b.volts,LED_BUILTIN:b.led,BUILTIN_LED:b.led,LED_BUILTIN_AUX:16,SDA:b.i2c[0],SCL:b.i2c[1],MOSI:b.spi[0],MISO:b.spi[1],SCK:b.spi[2],SS:({mega:53,'nano-esp32':10,c3:7,c3kit:7,c2:7,s2:34,s3:10,c5:6,c6:18,c6mini:4,c61:25,h2:0,p4:26,s31:37} as Record<string,number>)[b.id]??(b.family==='avr'?10:b.family==='esp8266'?15:5)}
 const macros:Record<string,string|number>={ARDUINO:10819,['ARDUINO_ARCH_'+b.family.toUpperCase()]:1,F_CPU:b.family==='avr'?'16000000UL':b.family==='esp8266'?'80000000UL':'240000000UL'}
 if(b.family!=='avr')macros[b.family.toUpperCase()]=1
 if(b.family==='esp32'){macros.ESP_ARDUINO_VERSION_MAJOR=4;m.RGB_BUILTIN=b.led}
 if(b.family==='avr')macros['ARDUINO_AVR_'+(b.id.startsWith('nano')?'NANO':b.id==='uno'?'UNO':'MEGA2560')]=1
 return ['#pragma once',...Object.entries(macros).map(([k,v])=>'#define '+k+' '+v),...Object.entries({...m,...b.aliases}).map(([k,v])=>'#define '+k+' '+v)].join('\n')+'\n'
}
function prototypes(code:string){
 const stripped=code.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g,s=>s.replace(/[^\n]/g,' '))
 const re=/^[ \t]*((?:(?:static|inline|constexpr|unsigned|signed|long|const|IRAM_ATTR|ICACHE_RAM_ATTR)\s+)*(?:int|bool|boolean|byte|long|short|void|float|double|char|String|u?int(?:8|16|32|64)_t|size_t|word)(?:\s+IRAM_ATTR)?[ \t*&]+([A-Za-z_]\w*)\s*\(([^{};]*)\))\s*\{/gm
 const out:string[]=[]
 let pos=0,depth=0
 for(const m of stripped.matchAll(re)){
  while(pos<m.index!){if(stripped[pos]==='{')depth++;if(stripped[pos]==='}')depth--;pos++}
  if(depth===0&&!['setup','loop'].includes(m[2])&&!m[3].includes('=')&&new RegExp('\\b'+m[2]+'\\s*\\(').test(stripped.slice(0,pos)))out.push(m[1].trim()+';')
 }
 return [...new Set(out)].join('\n')
}
export function prepare(b:Board,code:string,tabs?:SourceFile[]){
 if(!code.trim())throw Error('Напишите скетч с функциями setup() и loop().')
 const entries=validateFiles(tabs,code)
 const combined=[code,...entries.map(i=>i.text)].join('\n')
 const support=(/Adafruit_(ST77[0-9]+|ILI9341|ST77xx)\.h/.test(combined)?'#include "Graphics.h"\n':'')+(/#\s*include\s*[<"](?:ESP8266)?(?:WiFi|WebServer|Preferences)\.h/.test(combined)?'#include "Network.h"\n':'')
 const cleanFile=(data:string)=>data.replace(/^[ \t]*#[ \t]*include[ \t]*[<"]([^>"]+)[>"]/gm,(s,path:string)=>simHeaders.has(path.trim())&&!entries.some(q=>q.name===path)?s.replace(/[^\n]/g,' '):s)
 const moreIno=entries.filter(q=>q.name.endsWith('.ino')).sort((a,b)=>a.name<b.name?-1:1)
 const clean=[cleanFile(code),...moreIno.map(v=>'#line 1 "'+v.name+'"\n'+cleanFile(v.text))].join('\n')
 const files=entries.filter(q=>!q.name.endsWith('.ino')).map(q=>({name:q.name,text:(q.name.endsWith('.cpp')?'#include "PinLab.h"\n'+support+'#line 1 "'+q.name+'"\n':'')+cleanFile(q.text)}))
 const prototypesSrc=support+prototypes(clean)
 return {board:boardHeader(b),files,source:`#include "PinLab.h"\n${prototypesSrc}\n#line 1 "sketch.ino"\n${clean}\n#line 1 "runtime.cpp"\nextern "C" __attribute__((export_name("pl_setup"))) void pl_setup(){setup();}\nextern "C" __attribute__((export_name("pl_loop"))) void pl_loop(){__pl_poll();loop();}\n`}
}
export const compilerFlags=['-std=c++17','-Os','-fno-exceptions','-fno-rtti','-mexec-model=reactor','-fno-color-diagnostics','-ferror-limit=6','-Wno-unknown-pragmas','-Wl,--strip-all','-Wl,--max-memory=67108864','-Wl,-z,stack-size=524288']
export function errors(log:string){
 const result:Flag[]=[]
 for(const row of log.split(/\r?\n/)){
  const m=row.match(/([\w.-]+\.(?:ino|cpp|h|hpp)):(\d+)(?::\d+)?: (?:fatal )?(error|warning): (.+)/i)
  if(!m)continue
  let msg=m[4].trim().replace(/use of undeclared identifier '(\w+)'/,"Не объявлено имя «$1»").replace(/'(\w+)' was not declared in this scope/,"Не объявлено имя «$1»").replace(/expected ';' after (expression|return statement|declaration)/,"Не хватает ; в конце строки").replace(/expected '}'/,"Не хватает закрывающей скобки }").replace(/expected expression/,'Ожидается выражение').replace(/'([^']+)' file not found/,'Симулятор не знает библиотеку «$1». Проверьте код в режиме «Плата».').replace(/no matching function for call to '([^']+)'/,'Проверьте параметры функции $1')
  const file=/^(?:PinLabSketch[.]ino|sketch[.]ino|sketch[.]cpp|runtime[.]cpp)$/i.test(m[1])?undefined:m[1]
  result.push({level:m[3].toLowerCase() as 'error'|'warning',text:msg,file,line:row.includes('runtime.cpp')?undefined:+m[2]})
 }
 if(!result.length)result.push({level:'error',text:log.split(/\r?\n/).find(x=>x.toLowerCase().includes('error:'))?.slice(-240)||log.trim().slice(0,240)||'Ошибка при сборке.'})
 return result
}
