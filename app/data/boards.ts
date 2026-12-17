import type { Board,Family } from '../models/schema'
const range=(a:number,b:number)=>Array.from({length:b-a+1},(_,i)=>a+i)
const split=(s:string)=>s.split(' ')
const aliases=(prefix:string,arr:number[])=>Object.fromEntries(arr.map((i,n)=>[prefix+n,i]))
type Config=Pick<Board,'id'|'name'|'family'|'fqbn'|'chip'|'analog'|'digital'|'i2c'|'spi'|'led'|'note'>&Partial<Board>&{left:string;right:string}
const board=(b:Config):Board=>{
 const nano=b.family==='avr', rows:[string[],string[]]=[split(b.left),split(b.right)]
 return {max:b.family==='esp32'?4095:1023,volts:nano?5:3.3,inputs:[],pwm:b.digital,warn:[],aliases:{},width:168,height:Math.max(...rows.map(r=>r.length))*22+40,...b,rows}
}
const esp='esp32:esp32:',e6='esp8266:esp8266:',avr='arduino:avr:'
const classic={family:'esp32' as Family,chip:'ESP32-WROOM-32',led:2,i2c:[21,22] as [number,number],spi:[23,19,18] as [number,number,number],
 analog:[34,35,32,33,36,39,25,26,27,14,12,13,4,2,15],digital:[23,19,18,5,17,16,4,13,14,27,26,25,33,32,21,22,2,15,12,3,1],
 warn:[0,2,5,12,15,1,3],inputs:[34,35,36,39],aliases:{A0:36,A3:39,A4:32,A5:33,A6:34,A7:35,A10:4,A11:0,A12:2,A13:15,A14:13,A15:12,A16:14,A17:27,A18:25,A19:26}}
const x3={family:'esp32' as Family,led:48,i2c:[8,9] as [number,number],spi:[11,13,12] as [number,number,number],warn:[0,3,45,46,19,20,43,44],analog:range(1,20),aliases:aliases('A',range(1,20)),
 digital:[16,17,18,15,21,14,13,12,11,10,7,6,5,4,2,1,8,9,38,39,40,41,42,47,48,3,19,20,43,44,0,45]}
const e8266={family:'esp8266' as Family,chip:'ESP-12F',led:2,invert:true,i2c:[4,5] as [number,number],spi:[13,12,14] as [number,number,number],analog:[17],inputs:[17],
 digital:[14,12,13,4,5,16,2,0,15,3,1],aliases:{...aliases('D',[16,5,4,0,2,14,12,13,15,3,1]),A0:17},warn:[0,2,15,3,1]}
const nano={family:'avr' as Family,chip:'ATmega328P',led:13,i2c:[18,19] as [number,number],spi:[11,12,13] as [number,number,number],analog:range(14,21),
 digital:[2,4,7,8,12,13,3,5,6,9,10,11,...range(14,19),0,1],inputs:[20,21],pwm:[3,5,6,9,10,11],aliases:aliases('A',range(14,21)),warn:[0,1],
 left:'13 3V3 REF A0 A1 A2 A3 A4 A5 A6 A7 5V RST GND VIN',right:'12 11 10 9 8 7 6 5 4 3 2 GND2 RST2 0 1'}
export const boards:Board[]=[
 board({...classic,id:'esp32',name:'ESP32 DevKit V1',fqbn:esp+'esp32doit-devkit-v1',note:'30 контактов · Wi-Fi и Bluetooth · АЦП 12 бит',
 left:'EN 36 39 34 35 32 33 25 26 27 14 12 13 GND VIN',right:'23 22 1 3 21 19 18 5 17 16 4 2 15 GND2 3V3'}),
 board({...e8266,id:'nodemcu',name:'ESP8266 NodeMCU',fqbn:e6+'nodemcuv2',note:'NodeMCU 1.0 · Wi-Fi · один вход A0',
 left:'A0 RSV RSV2 SD3 SD2 SD1 CMD SD0 CLK GND 3V3 EN RST GND3 VIN',right:'D0 D1 D2 D3 D4 3V3A GND2 D5 D6 D7 D8 3V3B GND4 3 1'}),
 board({...nano,id:'nano',name:'Arduino Nano',fqbn:avr+'nano:cpu=atmega328',note:'Классическая Nano · 16 МГц · A6 и A7 только для чтения',width:144}),
 board({...e8266,id:'d1',name:'ESP8266 D1 mini',fqbn:e6+'d1_mini',note:'LOLIN / WeMos · компактная плата ESP-12',
 left:'RST A0 D0 D5 D6 D7 D8 3V3',right:'1 3 D1 D2 D3 D4 GND 5V',height:254}),
 board({...classic,id:'devkitc',name:'ESP32 DevKitC',fqbn:esp+'esp32',note:'38 контактов · ESP32-WROOM · универсальный профиль',
 left:'3V3 EN 36 39 34 35 32 33 25 26 27 14 12 GND 13 SD2 SD3 CMD 5V',right:'GND2 23 22 1 3 21 GND3 19 18 5 17 16 4 0 2 15 SD1 SD0 CLK',digital:[...classic.digital,0]}),
 board({...x3,id:'s3',name:'ESP32-S3 DevKitC-1',fqbn:esp+'esp32s3',chip:'ESP32-S3',note:'Профиль S3 · в зависимости от версии RGB 38 или 48',
 left:'3V3 3V3A RST 4 5 6 7 15 16 17 18 8 3 46 9 10 11 12 13 14 5V GND',right:'GND2 43 44 1 2 42 41 40 39 38 37 36 35 0 45 48 47 21 20 19 GND3 GND4',inputs:[46]}),
 board({...x3,id:'c3',name:'ESP32-C3 SuperMini',fqbn:esp+'makergo_c3_supermini',chip:'ESP32-C3',note:'RISC-V · GPIO8 · АЦП 0–5',width:150,height:234,led:8,invert:true,analog:range(0,5),aliases:aliases('A',range(0,5)),
 digital:[10,7,6,5,4,3,1,0,8,9,2,20,21],spi:[6,5,4],warn:[2,8,9,20,21],left:'5V GND 3V3 4 3 2 1 0',right:'21 20 10 9 8 7 6 5'}),
 board({...x3,id:'c3kit',name:'ESP32-C3 DevKitM-1',fqbn:esp+'esp32c3',chip:'ESP32-C3',note:'RISC-V · встроенный адресный RGB на GPIO8',led:8,analog:range(0,5),aliases:aliases('A',range(0,5)),
 digital:[10,7,6,5,4,3,1,0,8,9,2,18,19,20,21],spi:[6,5,4],warn:[2,8,9,18,19,20,21],left:'GND 3V3 3V3A RST GND2 0 1 2 3 GND3 4 5 6 7 8',right:'GND4 5V 5VA GND5 10 9 21 20 GND6 18 19 NC NC2 NC3 GND7'}),
 board({...x3,id:'s2',spi:[35,37,36],name:'ESP32-S2 Saola',fqbn:esp+'esp32s2',chip:'ESP32-S2',note:'Профиль S2 · Wi-Fi · USB',led:18,inputs:[46],digital:x3.digital.filter(x=>x<47).concat([33,34,35,36,37]),
 left:'3V3 RST 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 18 GND',right:'GND2 43 44 42 41 40 39 38 37 36 35 34 33 26 21 20 19 0 45 46 5V'}),
 board({...x3,id:'c6',name:'ESP32-C6 DevKitC-1',fqbn:esp+'esp32c6',chip:'ESP32-C6',note:'Профиль C6 · RISC-V · АЦП 0–6',led:8,i2c:[23,22],spi:[19,20,21],analog:range(0,6),aliases:aliases('A',range(0,6)),digital:[18,19,20,21,14,10,11,7,6,5,4,3,2,1,0,22,23,8,9,12,13,15,16,17],warn:[4,5,8,9,12,13,15,16,17],
 left:'3V3 RST 4 5 6 7 0 1 8 10 11 2 3 5V GND',right:'GND2 16 17 15 23 22 21 20 19 18 9 12 13 14 GND3'}),
 board({...x3,id:'h2',name:'ESP32-H2 DevKitM',fqbn:esp+'esp32h2',chip:'ESP32-H2',note:'Профиль H2 · BLE и 802.15.4 · без Wi-Fi',led:8,i2c:[12,22],spi:[25,11,10],analog:range(1,5),aliases:aliases('A',range(1,5)),digital:[10,11,0,1,2,3,4,5,12,13,14,22,23,24,25,26,27,8,9],warn:[8,9,25,26,27],
 left:'3V3 RST 0 1 2 3 4 5 8 9 5V GND',right:'GND2 24 23 22 27 26 25 14 13 12 11 10'}),
 ...([
 ['c5',27,0,1,[8,9,10],range(1,6),[...range(0,15),23,24,25,26,27,28]],
 ['p4',-1,7,8,[32,33,36],[...range(16,23),...range(49,54)],[...range(0,23),26,32,33,34,35,36,37,38,39,...range(49,54)]],
 ['s31',60,2,3,[38,39,40],range(42,57),[...range(0,14),...range(37,60)]],
 ['c2',13,8,9,[6,5,4],range(1,5),[...range(0,10),13,18,19,20]],
 ['c61',8,23,22,[26,27,28],range(0,3),[...range(0,12),...range(22,28)]]
 ] as [string,number,number,number,[number,number,number],number[],number[]][]).map(([id,led,sda,scl,spi,analog,pins])=>{
 const cut=Math.ceil(pins.length/2),chip='ESP32-'+id.toUpperCase()
 return board({...x3,id,name:chip+' · GPIO',chip,led,i2c:[sda,scl],spi,analog,aliases:aliases('A',analog),digital:pins.filter(n=>![led,sda,scl].includes(n)).concat([sda,scl,led].filter(n=>n>=0)),warn:[],fqbn:esp+'esp32'+id,
 left:'3V3 GND '+pins.slice(0,cut).join(' '),right:'5V GND2 '+pins.slice(cut).join(' '),note:'Логическая схема GPIO · проверьте доступность выводов на своей ревизии'})
 }),
 board({id:'nano-esp32',name:'Arduino Nano ESP32',family:'esp32',fqbn:esp+'nano_nora',chip:'NORA-W106',led:13,width:155,analog:range(17,24),i2c:[21,22],spi:[11,12,13],digital:[...range(2,13),...range(17,24),0,1],warn:[0,1],
 aliases:{...aliases('D',range(0,13)),...aliases('A',range(17,24)),LED_RED:14,LED_GREEN:15,LED_BLUE:16,LEDR:14,LEDG:15,LEDB:16},note:'ESP32-S3 · нумерация Arduino · A4 и A5 для I²C',left:'D13 3V3 B0 A0 A1 A2 A3 A4 A5 A6 A7 5V B1 GND VIN',right:'D12 D11 D10 D9 D8 D7 D6 D5 D4 D3 D2 GND2 RST D0 D1'}),
 board({...classic,id:'d1-32',name:'ESP32 D1 mini',fqbn:esp+'d1_mini32',note:'WeMos D1 mini ESP32 · GPIO и обозначения D0–D8',
 digital:[23,19,18,17,16,5,26,21,22,2,1,3],analog:[36,26,2],inputs:[36],aliases:{...aliases('D',[26,22,21,17,16,18,19,23,5]),A0:36},left:'RST A0 D0 D5 D6 D7 D8 3V3',right:'1 3 D1 D2 D3 D4 GND 5V',height:254}),
 board({...classic,id:'cam',name:'ESP32-CAM',fqbn:esp+'esp32cam',note:'AI Thinker · сигналы GPIO без эмуляции камеры и microSD',chip:'ESP32-CAM',width:167,height:267,led:4,
 digital:[13,14,2,4,12,15,0,1,3],analog:[13,14,2,4,12,15,0],inputs:[],i2c:[13,14],spi:[13,12,14],left:'5V GND 12 13 15 14 2 4',right:'3V3 16 0 GND2 VCC 3 1 GND3'}),
 board({...x3,id:'c6mini',name:'ESP32-C6 SuperMini',fqbn:esp+'makergo_c6_supermini',note:'MakerGO · логическая схема GPIO · SDA 20 и SCL 19',chip:'ESP32-C6',led:15,analog:range(0,6),i2c:[20,19],spi:[5,6,7],aliases:aliases('A',range(0,6)),digital:[0,1,2,3,6,7,18,21,22,23,19,20,4,5,8,9,15,16,17],warn:[4,5,8,9,15,16,17],
 left:'3V3 GND 0 1 2 3 4 5 6 7 8',right:'5V GND2 9 15 16 17 18 19 20 21 22 23'}),
 board({...e8266,id:'d1pro',name:'ESP8266 D1 mini Pro',fqbn:e6+'d1_mini_pro',note:'LOLIN D1 mini Pro · Wi-Fi и вход A0',
 left:'RST A0 D0 D5 D6 D7 D8 3V3',right:'1 3 D1 D2 D3 D4 GND 5V',height:254}),
 board({...e8266,id:'esp12',name:'ESP8266 ESP-12E/F',fqbn:e6+'generic',chip:'ESP-12F',note:'Голый модуль · аналоговый вход A0 без делителя',height:264,aliases:{A0:17},left:'RST A0 EN 16 14 12 13 3V3',right:'1 3 5 4 0 2 15 GND'}),
 board({...e8266,id:'esp8285',name:'ESP8285',fqbn:e6+'esp8285',chip:'ESP8285',note:'Логическая схема GPIO · модуль со встроенной памятью',height:264,aliases:{A0:17},left:'RST A0 EN 16 14 12 13 3V3',right:'1 3 5 4 0 2 15 GND'}),
 board({...e8266,id:'esp01',name:'ESP8266 ESP-01',fqbn:e6+'generic',chip:'ESP-01',note:'4 линии ввода-вывода с UART · без A0',analog:[],digital:[2,0,3,1],i2c:[0,2],spi:[-1,-1,-1],width:158,height:178,aliases:{},inputs:[],left:'GND 2 0 3',right:'1 EN RST 3V3'}),
 board({...nano,id:'nano-old',name:'Nano (старый загрузчик)',fqbn:avr+'nano:cpu=atmega328old',note:'ATmega328P Old Bootloader · многие клоны Nano',width:144}),
 board({...nano,id:'uno',name:'Arduino Uno R3',fqbn:avr+'uno',note:'ATmega328P · 14 цифровых выводов · 6 аналоговых',width:242,height:380,analog:range(14,19),aliases:aliases('A',range(14,19)),inputs:[],
 left:'IOREF RST 3V3 5V GND GND2 VIN A0 A1 A2 A3 A4 A5',right:'REF GND3 13 12 11 10 9 8 7 6 5 4 3 2 1 0'}),
 board({...nano,id:'mega',name:'Arduino Mega 2560',fqbn:avr+'mega:cpu=atmega2560',chip:'ATmega2560',note:'Расширенная модель · 54 цифровых и 16 аналоговых',width:250,height:765,
 analog:range(54,69),aliases:aliases('A',range(54,69)),inputs:[],digital:[...range(2,69),0,1],pwm:[...range(2,13),44,45,46],i2c:[20,21],spi:[51,50,52],
 left:'RST 3V3 5V GND VIN '+range(0,15).map(i=>'A'+i).join(' ')+' '+range(22,37).join(' '),right:'GND2 '+range(0,21).reverse().join(' ')+' '+range(38,53).join(' ')})
]
export const boardFor=(id:string)=>boards.find(b=>b.id===id)??boards[0]
export function pinNum(b:Board,s:string):number{
 if(/^GND/.test(s))return -2
 if(/^3V3/.test(s))return -3
 if(/^5V/.test(s)||s==='VIN'&&b.family!=='avr')return -5
 return !s?-1:/^\d+$/.test(s)?Number(s):Object.hasOwn(b.aliases,s)?b.aliases[s]:-1
}
export const pinName=(board:Board,n:number)=>board.rows.flat().find(k=>pinNum(board,k)===n)??''
export const pinText=(b:Board,s:string)=>s.replace(/^(GND|3V3|5V|RST|NC|RSV)[A-Z\d]$/,'$1').replace(/^\d+$/,v=>b.family==='avr'?'D'+v:v)
export const codePin=(b:Board,n:number)=>pinName(b,n)||String(n<0?0:n)
export const boardInfo=(b:Board,pin:string)=>{
 const n=pinNum(b,pin)
 if(n===-2)return 'GND · общая земля'
 if(n<-2)return pin.startsWith('3V3')?'Питание 3,3 В':pin==='VIN'?'VIN · в модели 5 В от USB':'Питание 5 В'
 if(n<0)return pin+' · служебный вывод'
 return [pinText(b,pin)+' · '+(b.family==='avr'?'D':b.id==='nano-esp32'?'Arduino ':'GPIO')+n,b.analog.includes(n)?'АЦП':'',b.inputs.includes(n)?'только вход':'',b.pwm.includes(n)?'ШИМ':'',b.i2c[0]===n?'SDA':b.i2c[1]===n?'SCL':'',b.led===n?'LED':'',b.warn.includes(n)?'загрузка / UART / USB':''].filter(Boolean).join(' · ')
}
