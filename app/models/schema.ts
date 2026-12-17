export type Point={x:number;y:number};
export type Family='esp32'|'esp8266'|'avr'
export type Board={
 id:string;name:string;family:Family;fqbn:string;chip:string;usb?:string;note:string;
 rows:[string[],string[]];analog:number[];digital:number[];pwm:number[];inputs:number[];
 i2c:[number,number];spi:[number,number,number];led:number;max:number;volts:number;
 aliases:Record<string,number>;warn:number[];width:number;height:number;invert?:boolean;
};
export type Mode='power'|'ground'|'out'|'in'|'button'|'analog'|'pwm'|'servo'|'bus'|'sda'|'scl'|'mosi'|'miso'|'sck'|'passive'|'channel';
export type Pin={id:string;mode:Mode;label?:string};
export type Field={name:string;min:number;max:number;initial:number;unit:string;step:number;key?:string};
export type Group='Ввод'|'Датчики'|'Свет'|'Экраны'|'Движение'|'Звук'|'Электроника'|'Связь';
export type Driver='button'|'switch'|'analog'|'joy'|'encoder'|'keypad'|'logic'|'dht'|'sonar'|'ds18'|'i2c'|'hx'|'rtc'|'led'|'rgb'|'digital'|'pwm'|'tone'|'servo'|'stepper'|'motor'|'pixel'|'oled'|'lcd'|'tm'|'matrix'|'resistor'|'contact'|'shift'|'segment'|'pump'|'ir'|'uart'|'rfid'|'spi'|'probe'|'ledbar'|'gate'|'bridge'|'tft'|'multi'|'supply';
export type GPIO={id:string;name:string;mode:'analog'|'in'|'button'|'out'|'pwm';min?:number;max?:number;unit?:string;low?:boolean;index?:number}
export type Register={name:string;reg:number;format:'u8'|'i8'|'u16be'|'i16be'|'u16le'|'i16le';scale:number;offset:number;unit:string}
export type Model={
 registers?:Register[];
 gpio?:GPIO[];
 id:string;name:string;short:string;group:Group;driver:Driver;art:string;hint:string;keywords:string;
 w:number;h:number;pins:Pin[];fields:Field[];color?:string;voltage?:number;address?:number;count?:number;
 library?:string;header?:string;chip?:string;activeLow?:boolean;warning?:string;doc?:string;
};
export type TracePoint=[number,number]
export type Signal={shape:'sine'|'triangle'|'pulse'|'noise'|'trace';low:number;high:number;period:number;duty:number;label?:string;points?:TracePoint[]}
export type SignalMap=Record<number,Signal>
export type Part=Point & {signals?:SignalMap;id:string;type:string;name:string;values:number[];rotation:number;address?:number;color?:string;count?:number;resistance?:number;activeLow?:boolean;custom?:Model};
export type Wire={id:string;a:string;b:string;color?:string;via?:Point[]};
export type TestCondition={source:string;field:number;op:'>'|'<'|'=='|'!='|'>='|'<=';value:number}
export type Rule=TestCondition&{id:string;port?:string;target:string;when:'always'|'compare'|'follow'|'blink'|'toggle'|'pulse'|'remote';criteria?:TestCondition[];join?:'and'|'or';hysteresis?:number;on:number;off:number;period:number;text:string;color?:string};
export type SourceFile={name:string;text:string}
export type Project={
 files?:SourceFile[];
 version:1;title:string;board:string;target?:string;targetName?:string;options?:Record<string,string>;
 web?:{name:string;password:string};origin:Point;parts:Part[];wires:Wire[];rules:Rule[];mode:'code'|'rules';code:string;interval:number;log:boolean;
};
export type Flag={level:'error'|'warning'|'info';text:string;part?:string;line?:number;file?:string}
export type Link={registers?:Register[];gpio?:GPIO[];signals?:SignalMap;id:string;type:string;driver:Driver;values:number[];address:number;pin:Record<string,number>;power:boolean;activeLow:boolean;count:number;scale:number;fields:Field[];resistance?:number}
export type Net={links:Link[];problems:Flag[];pin:Record<string,string>;boardPins:Record<string,number>}
export type Visual={gpio?:number[];value?:number;rgb?:number[];text?:string[];pixels?:number[];bitmap?:Uint16Array;pw?:number;ph?:number;tone?:number;angle?:number;segments?:number[];commands?:number[][]}
export type Frame={inputs?:Record<string,number[]>;time:number;levels:Record<number,number>;visuals:Record<string,Visual>;text?:string;baud?:number;loops:number;http?:string;wifi?:number;server?:number;warning?:string;paused?:boolean}
export type Example={id:string;name:string;board:string;description:string;category:string;types:string[];make:()=>Project}
export const clamp=(n:number,min:number,max:number)=>Math.min(max,Math.max(min,n))
export const uid=()=>Math.random().toString(36).slice(2,10)
export const blankFrame=():Frame=>({time:0,levels:{},visuals:{},loops:0})
export const fmt=(n:number,d=1)=>Number.isFinite(n)?Number(n.toFixed(d)).toString():'—'
export const hex=(n:number)=>'0x'+Math.round(n).toString(16).padStart(2,'0').toUpperCase()
export const size=(p:Part,m:Model)=>p.rotation%180?{w:m.h,h:m.w}:{w:m.w,h:m.h}
