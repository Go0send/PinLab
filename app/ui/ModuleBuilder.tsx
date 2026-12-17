import React,{useState} from 'react'
import {Box,Plus,Trash2,ArrowRight,FileDown,FileUp,LibraryBig} from 'lucide-react'
import {store as s} from '../store'
import {gpioModule,registerModule} from '../data/catalog'
import {GPIO,Model,Register,hex} from '../models/schema'
import {err,savePref,writeFile} from '../bridge'
import {Mini} from '../art/ModuleArt'
import {Dialog,Switch,IconBtn} from './kit'

const first:GPIO[]=[
 {id:'AO',mode:'analog',name:'Уровень',unit:'%',min:0,max:100},
 {id:'DO',mode:'in',name:'Состояние'},
 {id:'EN',mode:'out',name:'Индикатор'}
]
type Type=GPIO['mode']
const kinds:[Type,string][]=[['analog','Вход · АЦП'],['in','Вход · 0 / 1'],['button','Вход · кнопка'],['out','Выход · 0 / 1'],['pwm','Выход · ШИМ']]
function storeTemplate(m:Model){
 if(s.customs.some(k=>JSON.stringify(k)===JSON.stringify(m)))return true
 s.customs=[m,...s.customs]
 const ok=savePref('custom',s.customs)
 if(!ok)s.customs=s.customs.slice(1)
 return ok
}
const register0:Register={reg:0,name:'Показание',format:'i16be',scale:0.01,offset:0,unit:'°C'}
function HexBox({n,title,change}:{n:number;title:string;change:(n:number)=>void}){
 const [value,setValue]=useState(Number.isFinite(n)?hex(n):'')
 const [editing,focus]=useState(false)
 return <input aria-label={title} inputMode="text" spellCheck={false} value={editing?value:Number.isFinite(n)?hex(n):''} maxLength={4}
  onFocus={()=>{setValue(Number.isFinite(n)?hex(n):'');focus(true)}} onBlur={()=>focus(false)}
  placeholder="0x00" onChange={e=>{
   const v=e.target.value.trim();setValue(v)
   change(/^(?:0x[\da-f]{1,2}|\d{1,3})$/i.test(v)?Number(v):NaN)
  }}/>
}
function Registers({regs,set}:{regs:Register[];set:(v:Register[])=>void}){
 const put=(j:number,q:Partial<Register>)=>set(regs.map((r,i)=>i===j?{...r,...q}:r))
 const add=()=>{let n=0;while(regs.some(r=>r.reg===n))n++;set([...regs,{...register0,name:'Канал '+(regs.length+1),reg:n,unit:'',scale:1}])}
 const labels={u8:'8 бит · без знака',i8:'8 бит · со знаком',u16be:'16 бит · BE',i16be:'16 бит · BE · ±',u16le:'16 бит · LE',i16le:'16 бит · LE · ±'}
 return <>
  <div className="gpio-editor">
   <div className="gpio-row register-row subtle"><span>Регистр</span><span>Показание</span><span>Формат</span><span>Множитель</span><span>Смещение</span><span>Ед.</span><span/></div>
   {regs.map((r,i)=><div className="gpio-row register-row" key={i}>
    <HexBox n={r.reg} title={'Регистр '+(i+1)} change={reg=>put(i,{reg})}/>
    <input aria-label={'Название канала '+(i+1)} maxLength={24} value={r.name} onChange={e=>put(i,{name:e.target.value})}/>
    <select aria-label={'Формат '+(i+1)} value={r.format} onChange={e=>put(i,{format:e.target.value as Register['format']})}>
     {Object.entries(labels).map(([v,n])=><option key={v} value={v}>{n}</option>)}
    </select>
    <input type="number" step="any" aria-label={'Множитель '+(i+1)} value={Number.isFinite(r.scale)?r.scale:''} onChange={e=>put(i,{scale:e.target.valueAsNumber})}/>
    <input type="number" step="any" aria-label={'Смещение '+(i+1)} value={Number.isFinite(r.offset)?r.offset:''} onChange={e=>put(i,{offset:e.target.valueAsNumber})}/>
    <input aria-label={'Единица '+(i+1)} maxLength={9} value={r.unit} onChange={e=>put(i,{unit:e.target.value})}/>
    <IconBtn tip={'Удалить регистр '+(i+1)} disabled={regs.length<=1} onClick={()=>set(regs.filter((_,k)=>k!==i))}><Trash2/></IconBtn>
   </div>)}
  </div>
  <div className="row gap"><button className="btn small" disabled={regs.length>=8} onClick={add}><Plus/>Ещё регистр</button><small>{regs.length} из 8</small></div>
 </>
}
export function Builder(){
 const source=s.template
 const [name,setName]=useState(source?.name||'Мой модуль')
 const [volts,voltage]=useState(source?.voltage||0)
 const [items,set]=useState<GPIO[]>(source?.gpio||first)
 const [regs,setRegs]=useState<Register[]>(source?.registers||[register0])
 const [address,setAddress]=useState(source?.address??0x48)
 const [i2c,mode]=useState(!!source?.registers)
 const [message,tell]=useState('')
 const update=(index:number,change:Partial<GPIO>)=>{tell('');set(items.map((q,j)=>index===j?{...q,...change}:q))}
 let m:Model|undefined,problem=''
 try{
  if(!name.trim())throw Error('Введите название модуля.')
  m=i2c?registerModule(name,address,regs,volts):gpioModule(name,items,volts)
 }catch(e){problem=err(e)}
 const add=()=>{
  const free=Array.from({length:10},(_,i)=>'P'+(i+1)).find(n=>!items.some(g=>g.id.trim().toUpperCase()===n))!
  set([...items,{id:free,mode:'out',name:free}]);tell('')
 }
 const load=async(file:File)=>{
  try{
   if(file.size>48000)throw Error('Файл модуля слишком большой.')
   const obj=JSON.parse(await file.text())
   if(obj.version!==1||!Array.isArray(obj.gpio)&&!Array.isArray(obj.registers))throw Error('Выберите файл модуля PinLab.')
   const model=obj.registers?registerModule(obj.name,obj.address,obj.registers,obj.voltage):gpioModule(obj.name,obj.gpio,obj.voltage)
   setName(model.name);voltage(model.voltage||0);mode(!!model.registers);tell('')
   if(model.registers){setRegs(model.registers);setAddress(model.address!)}else set(model.gpio!)
  }catch(e){tell(e instanceof SyntaxError?'Не удалось прочитать файл модуля.':err(e))}
 }
 const save=async()=>{
  if(!m)return
  try{
   const output=await writeFile('pinpart',m.name,JSON.stringify({version:1,name:m.name,gpio:m.gpio,registers:m.registers,address:m.address,voltage:m.voltage},null,2))
   if(output)s.say('Файл модуля сохранён · '+output.name)
  }catch(e){tell(err(e))}
 }
 const apply=(place:boolean)=>{
  if(!m)return
  if(!storeTemplate(m)){tell('Каталог заполнен. Сохраните модуль в файл.');return}
  s.show(null)
  if(place)s.add('custom',undefined,m)
  else s.say('Сохранено в «Моих модулях».')
 }
 return <Dialog wide title="Конструктор модуля" icon={<Box/>} subtitle="До восьми сигналов GPIO или регистров I²C. Питание и земля добавляются автоматически."
  footer={<>
   <label className="btn file-input"><FileUp/>Открыть файл<input type="file" accept=".pinpart,.json" aria-label="Открыть модуль" hidden onChange={e=>{const f=e.target.files?.[0];e.target.value='';if(f)load(f)}}/></label>
   <button className="btn" disabled={!m} onClick={save}><FileDown/>Сохранить .pinpart</button>
   <span className="grow"/>
   <button className="btn" disabled={!m} onClick={()=>apply(false)}><LibraryBig/>В каталог</button>
   <button className="btn primary" disabled={!m} onClick={()=>apply(true)}><Plus/>Добавить на схему</button>
  </>}>
  <div className="scroll dlg-body gpio-maker">
   <div className="maker-mode"><button className={i2c?'':'active'} onClick={()=>{mode(false);tell('')}}>Контакты GPIO</button><button className={i2c?'active':''} onClick={()=>{mode(true);tell('')}}>Регистры I²C</button></div>
   <div className="maker-header">
    <div>{m?<Mini custom={m}/>:<Box size={36}/>}</div>
    <div><label>Название<input data-focus value={name} onChange={e=>setName(e.target.value)} maxLength={32}/></label>
     <label>Питание<select value={volts} onChange={e=>voltage(+e.target.value)}><option value="0">Как у платы</option><option value="3.3">3,3 В</option><option value="5">5 В</option></select></label>
     {i2c&&<label>Адрес I²C<HexBox n={address} title="Адрес микросхемы" change={setAddress}/></label>}
    </div>
    {i2c?<p className="subtle">Укажите адрес чипа и регистров из документации. Программа читает число через Wire, умножает его на коэффициент и прибавляет смещение.</p>:<p className="subtle">Для аналогового входа задайте диапазон. Каждый выход получит своё правило в «Логике». Модель не эмулирует цифровые протоколы.</p>}
   </div>
   {i2c?<Registers regs={regs} set={setRegs}/>:<>
   <div className="gpio-editor">
    <div className="gpio-row subtle"><span>Контакт</span><span>Назначение</span><span>Сигнал</span><span>Диапазон или полярность</span><span/></div>
    {items.map((g,i)=><div className="gpio-row" key={i}>
     <input aria-label={'Контакт '+(i+1)} value={g.id} onChange={e=>update(i,{id:e.target.value.toUpperCase()})} maxLength={6} placeholder="P1" spellCheck={false}/>
     <input aria-label={'Назначение '+(i+1)} value={g.name} onChange={e=>update(i,{name:e.target.value})} maxLength={22} placeholder={g.id}/>
     <select aria-label={'Сигнал '+(i+1)} value={g.mode} onChange={e=>update(i,{mode:e.target.value as Type,low:false})}>{kinds.map(([key,label])=><option key={key} value={key}>{label}</option>)}</select>
     <div className="row gap">{g.mode==='analog'?<>
      <input aria-label={'Мин. '+(i+1)} type="number" step="any" value={Number.isNaN(g.min)?'':g.min??0} onChange={e=>update(i,{min:e.target.valueAsNumber})}/>
      <ArrowRight size={14}/>
      <input aria-label={'Макс. '+(i+1)} type="number" step="any" value={Number.isNaN(g.max)?'':g.max??100} onChange={e=>update(i,{max:e.target.valueAsNumber})}/>
      <input aria-label={'Единица '+(i+1)} value={g.unit??'%'} maxLength={10} onChange={e=>update(i,{unit:e.target.value})}/>
     </>:g.mode==='button'?<small>Подтяжка · активный LOW</small>:<>
      <Switch label={'Активный LOW '+(i+1)} value={!!g.low} onChange={low=>update(i,{low})}/><small>{g.low?'Активный LOW':'Активный HIGH'}</small>
     </>}</div>
     <IconBtn tip={'Удалить контакт '+(i+1)} disabled={items.length<2} onClick={()=>set(items.filter((q,j)=>i!==j))}><Trash2/></IconBtn>
    </div>)}
   </div>
   <div className="row gap"><button className="btn small" disabled={items.length>=8} onClick={add}><Plus/>Ещё контакт</button><small>{items.length} из 8</small></div></>}
   <p className={problem||message?'bad':'subtle'}>{problem||message||(i2c?'BE означает старший байт первым, LE — младший. Знак ± обозначает знаковое число. Модель поддерживает чтение регистров. Команды настройки задавайте в коде платы.':'Вход принимает показание от модуля. Выход отправляет управляющий сигнал с платы.')}</p>
  </div>
 </Dialog>
}
