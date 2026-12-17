import {Project,Net,hex} from './schema'
import {model,getLibrary} from '../data/catalog'
import {boardFor,pinNum,pinText} from '../data/boards'
import {modes,owner,terminal,wireColor,isBoard,palette} from './net'

export function csv(rows:(string|number)[][]){
 const cell=(value:number|string)=>{
  if(typeof value==='number'&&Number.isFinite(value))return String(value).replace('.',',')
  const s=String(value).replace(/[\x00-\x1f]+/g,' ')
  return '"'+(/^\s*[=+\-@]/.test(s)?"'":"")+s.replaceAll('"','""')+'"'
 }
 return rows.map(fields=>fields.map(cell).join(';')).join('\r\n')
}
export function assembly(p:Project,net:Net){
 const board=boardFor(p.board)
 const colorNames=['Голубой','Красный','Серый','Жёлтый','Фиолетовый','Зелёный','Розовый','Бирюзовый','Лимонный']
 const identify=(ref:string)=>{
  const pin=terminal(ref),key=owner(ref),part=p.parts.find(c=>c.id===key)
  if(part){
   const spec=model(part).pins.find(q=>q.id===pin)
   return {id:key,device:part.name,pin,desc:spec?modes[spec.mode]:''}
  }
  const n=pinNum(board,pin),label=pinText(board,pin)
  const desc=n>=0?(board.family==='avr'?'D'+n:board.id==='nano-esp32'?'Arduino '+n:'GPIO'+n):n===-2?'Земля':n===-3?'3,3 В':n===-5?'5 В в модели':'Служебный'
  return {id:'b',device:board.name,pin:label,desc}
 }
 const endpoints=p.wires.map((w,index)=>{
  const [a,b]=isBoard(w.a)?[w.b,w.a]:[w.a,w.b]
  const x=identify(a),y=identify(b),color=wireColor(w,p)
  const name=colorNames[palette.indexOf(color)]||color
  const purpose=[x.desc,y.desc!==y.pin&&y.desc!==x.desc?y.desc:''].filter(Boolean).join(' · ')
  return {id:w.id,index:index+1,x,y,purpose,color,name}
 })
 const parts=[{id:'b',label:board.name,detail:board.chip,note:board.note,lib:'',ready:true},...p.parts.map((c,i)=>{
  const m=model(c),l=net.links[i],detail=[m.name,c.resistance!==undefined?c.resistance+' Ом':'',c.address!==undefined?'I²C '+hex(c.address):'',c.count?c.count+' шт.':''].filter(Boolean).join(' · ')
  return {id:c.id,label:c.name,detail,note:m.warning||m.hint,lib:getLibrary(m,board.family)||'',ready:!!l?.power&&(m.driver!=='resistor'||m.pins.every(a=>p.wires.some(w=>[w.a,w.b].includes(c.id+':'+a.id))))}
 })]
 const notes=net.problems.map(q=>q.text)
 const wireCsv=()=>csv([['№','Устройство','Контакт','Куда подключить','Контакт','Назначение','Цвет','Код цвета','Проект'],...endpoints.map(q=>[q.index,q.x.device,q.x.pin,q.y.device,q.y.pin,q.purpose,q.name,q.color,p.title])])
 const partCsv=()=>csv([['№','Имя на схеме','Комплектующая','Библиотека','Примечание','Проект'],...parts.map((q,i)=>[i+1,q.label,q.detail,q.lib,q.note,p.title])])
 return {endpoints,parts,notes,wireCsv,partCsv}
}
