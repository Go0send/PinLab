import type {Board,Project,Net} from './schema'
import type {Channel} from './generate'
import {boardFor} from '../data/boards'
export const hasWireless=(board:Board)=>board.family!=='avr'&&!['p4','h2'].includes(board.id)
export const webEnabled=(p:Project)=>!!p.web&&hasWireless(boardFor(p.board))
export const makeNetwork=()=>{
 const alpha='abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789'
 const random=(n:number)=>Array.from(crypto.getRandomValues(new Uint8Array(n))).map(i=>alpha[i%alpha.length]).join('')
 return {name:'PinLab-'+random(4),password:random(14)}
}
export const validWiFi=(network:Project['web'])=>network&&/^[A-Za-z0-9._ -]{1,30}$/.test(network.name)&&network.name.trim()!==''&&/^[A-Za-z0-9._!@#$%&+-]{8,40}$/.test(network.password)
export type DashboardReply={pinlab:1;name:string;sensors:[string,string,string][];outputs:[string,0|1][]}
export function readData(text:string):DashboardReply|undefined{
 if(!text.startsWith('200 application/json'))return
 try{
  const v=JSON.parse(text.slice(text.indexOf('\n')+1))
  if(v.pinlab!==1||typeof v.name!=='string'||!Array.isArray(v.sensors)||!Array.isArray(v.outputs))return
  if(v.sensors.some((a:any)=>!Array.isArray(a)||a.length!==3||a.some((i:any)=>typeof i!=='string')))return
  if(v.outputs.some((a:any)=>!Array.isArray(a)||a.length!==2||typeof a[0]!=='string'||(a[1]!==0&&a[1]!==1)))return
  return v
 }catch{return}
}
const page=`<!DOCTYPE html>
<html lang="ru"><head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>PinLab</title>
<style>
*{box-sizing:border-box}body{background:#101620;color:#f5f7fb;font:15px system-ui;margin:0;padding:24px 18px}
main{max-width:740px;margin:auto}header{display:flex;align-items:center;justify-content:space-between;color:#55dfbc;font-weight:720;font-size:20px}
small{font-size:13px;font-weight:450;color:#a6bad0}h1{font-size:28px;letter-spacing:-.03em;overflow-wrap:anywhere}
section{display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:12px}
article,button{padding:18px;border:1px solid #344257;background:#192333;color:#adbed3;border-radius:14px;overflow-wrap:anywhere}
b{font-size:26px;color:#eff4fc;display:block;margin-top:8px}button{width:100%;margin-top:12px;font:inherit;cursor:pointer;text-align:left;color:#f1f7ff}
button strong{float:right;color:#9eb0c8}button.on{border-color:#4cd3b3}button.on strong{color:#69e0bf}footer{margin-top:24px}
</style></head>
<body><main><header>PinLab<small id="status">Подключение…</small></header>
<h1 id="name">Панель ESP</h1><section></section><div id="outputs"></div>
<footer><small>Показания с платы · локальный Wi-Fi</small></footer></main>
<script>
const el=(s)=>document.querySelector(s);
let busy=false;
async function sync(command){
 if(busy)return;
 busy=true;
 try{
  if(command){
   const sent=await fetch(command,{method:'POST'});
   if(!sent.ok)throw Error();
  }
  const r=await fetch('/data',{cache:'no-store'});
  if(!r.ok)throw Error();
  const data=await r.json();
  el('#name').textContent=data.name;
  el('section').replaceChildren(...data.sensors.map(([name,value,unit])=>{
   const card=document.createElement('article'),v=document.createElement('b');
   card.textContent=name;v.textContent=value+' '+unit;card.append(v);return card;
  }));
  const list=el('#outputs');
  data.outputs.forEach(([name,on],i)=>{
   const b=list.children[i]||document.createElement('button');
   b.textContent=name;
   const state=document.createElement('strong');
   state.textContent=on?'Вкл':'Выкл';b.append(state);b.className=on?'on':'';
   b.onclick=()=>sync('/output/'+i+'/'+(on?'off':'on'));
   if(!b.isConnected)list.append(b);
  });
  el('#status').textContent='Обновлено '+new Date().toLocaleTimeString('ru');
 }catch(e){el('#status').textContent='Нет связи с платой';}
 finally{busy=false;}
}
sync();setInterval(()=>sync(),1250);
</script></body></html>`
const cpp=(s:string)=>JSON.stringify(s).replaceAll('??','?\\?')
const clean=(s:string)=>s.replace(/[\x00-\x1f]/g,' ').slice(0,44)
export function webCode(p:Project,net:Net,sensors:Channel[]){
 const inc:string[]=[],global:string[]=[],init:string[]=[],reads:string[]=[],write:string[]=[]
 const remote=new Map<string,number>()
 if(!p.web||!webEnabled(p))return {inc,global,init,reads,write,remote}
 const small=boardFor(p.board).family==='esp8266'
 inc.push(small?'ESP8266WiFi.h':'WiFi.h',small?'ESP8266WebServer.h':'WebServer.h')
 const active=(id:string)=>net.links.some(l=>l.id===id&&l.power)
 const values=sensors.filter(k=>active(k.id)).slice(0,24)
 const outputs=p.rules.filter(r=>r.when==='remote'&&active(r.target)).slice(0,16)
 outputs.forEach((v,i)=>remote.set(v.target+':'+(v.port||''),i))
 const network=p.web
 global.push(`// Локальная точка доступа. Смените пароль перед передачей проекта.
const char* apName = ${cpp(network.name)};
const char* apPass = ${cpp(network.password)};
${small?'ESP8266WebServer':'WebServer'} panelServer(80);
String panelData = "{}";
bool panelState[${Math.max(outputs.length,1)}] = {};
const char panelPage[] PROGMEM = R"PINLAB(${page})PINLAB";`)
 init.push(`WiFi.mode(WIFI_AP);
if (!WiFi.softAP(apName, apPass)) {
  Serial.println("AP error");
} else {
  Serial.print("http://");
  Serial.println(WiFi.softAPIP());
}
panelServer.on("/", HTTP_GET, []() {
  panelServer.send_P(200, PSTR("text/html; charset=utf-8"), panelPage);
});`)
 const buttons:string[]=[]
 const build:string[]=[]
 const append=(x:string)=>build.push(`panelData += ${cpp(x)};`)
 build.push('panelData = "";')
 append(`{"pinlab":1,"name":${JSON.stringify(clean(p.title))},"sensors":[`)
 values.forEach((v,i)=>{
  append(`${i?',':''}[${JSON.stringify(clean(v.label))},"`)
  build.push(`panelData += String((double)(${v.variable}), ${v.min===0&&v.max===1?0:2});`)
  append(`",${JSON.stringify(clean(v.unit))}]`)
 })
 append('],"outputs":[')
 outputs.forEach((v,i)=>{
  const c=p.parts.find(k=>k.id===v.target)!
  buttons.push(`json += ${cpp((i?',':'')+'['+JSON.stringify(clean(c.name+(v.port?' · '+v.port:'')))+',')};`)
  buttons.push(`json += (panelState[${i}] ? "1]" : "0]");`)
  for(const on of [true,false]){
   init.push(`panelServer.on("/output/${i}/${on?'on':'off'}", HTTP_POST, []() {
  panelState[${i}] = ${on?'true':'false'};
  panelServer.send(200, "text/plain", "OK");
});`)
  }
 })
 init.push(`panelServer.on("/data", HTTP_GET, []() {
  String json = panelData;
  ${buttons.join('\n  ')}
  json += "]}";
  panelServer.sendHeader("Cache-Control", "no-store");
  panelServer.send(200, "application/json", json);
});`)
 init.push('panelServer.begin();')
 write.push('',...build)
 return {inc,global,init,reads,write,remote}
}
export const webDelay=(ms:number)=>`unsigned long panelTime = millis();
do {
  panelServer.handleClient();
  delay(2);
} while (millis() - panelTime < ${ms}UL);`
