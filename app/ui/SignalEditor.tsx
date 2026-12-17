import React,{useState,useRef,useMemo} from 'react'
import {Activity,ChartLine,RotateCcw} from 'lucide-react'
import {store as s} from '../store'
import {NumberBox,IconBtn} from './kit'
import type {Part,Signal,Field} from '../models/schema'
import {binary,sampleSignal,Series,decodeCSV,traceSpec,fromPort} from '../models/waves'
import {err} from '../bridge'

function TraceThumb({spec,field,time}:{spec:Signal;field:Field;time:number}){
 const duration=spec.shape==='noise'?spec.period*30:spec.period
 const points=useMemo(()=>Array.from({length:161},(_,i)=>{
  const y=sampleSignal(spec,field,i*duration/160)
  return i*1.5+','+(35-30*(y-field.min)/(field.max-field.min)).toFixed(2)
 }).join(' '),[duration,spec,field])
 const cursor=(time%duration)*240/duration
 return <svg className="trace-thumb" viewBox="0 0 240 40" preserveAspectRatio="none" aria-hidden="true">
  <path d="M0 20H240M60 0V40M120 0V40M180 0V40" stroke="var(--border)" strokeDasharray="3,3" vectorEffect="non-scaling-stroke"/>
  <polyline fill="none" points={points} strokeWidth="1.7" strokeLinejoin="round" stroke="var(--accent)" vectorEffect="non-scaling-stroke"/>
  {s.sim.running&&<line x1={cursor} x2={cursor} y1={0} y2={40} stroke="var(--yellow)" strokeWidth="1.4" vectorEffect="non-scaling-stroke"/>}
 </svg>
}
export function SignalEditor({c,i,f,time}:{c:Part;i:number;f:Field;time:number}){
 const w=c.signals?.[i],bit=binary(f)
 const file=useRef<HTMLInputElement>(null)
 const [channels,list]=useState<Series[]>([])
 const [error,setError]=useState('')
 const set=(v?:Signal)=>{s.signal(c.id,i,v);setError('')}
 const patch=(update:Partial<Signal>)=>{if(w)set({...w,...update})}
 const load=(series:Series[],which=0)=>{
  if(!series.length){setError('Нет данных. Запишите на график два и более показания.');return}
  try{const spec=traceSpec(series[which],f);list(series);set(spec)}catch(e){setError(err(e))}
 }
 const pick=(key:string)=>{
  setError('')
  if(key==='file'){file.current?.click();return}
  if(key==='usb'||key==='graph'){load(fromPort(key==='usb'?s.sim.externalSamples.items:s.sim.plotData));return}
  list([])
  if(!key){set();return}
  const low=bit?0:w?.low??f.min,high=bit?1:w?.high??f.max
  const shape=key as Signal['shape']
  set({shape,low,high,period:shape==='noise'?300:bit?2000:8000,duty:50})
 }
 return <div className={'signal-edit'+(w?' varying':'')}>
  <div className="row gap">
   <Activity size={14}/><select aria-label={'Сигнал · '+f.name} value={w?.shape||''} onChange={e=>pick(e.target.value)}>
    <option value="">Вручную</option>
    {!bit&&<option value="sine">Плавная волна</option>}
    {!bit&&<option value="triangle">Рост и спад</option>}
    <option value="pulse">Импульсы</option>
    <option value="noise">Случайные значения</option>
    {w?.shape==='trace'&&<option value="trace">Запись · {w.label}</option>}
    <option value="file">Загрузить из CSV…</option>
    <option value="graph">Повторить с графика</option>
    <option value="usb">Повторить с COM</option>
   </select>
   <input ref={file} type="file" hidden accept=".csv,.tsv,.txt" aria-label="Загрузить показания" onChange={async e=>{
    const f=e.target.files?.[0]
    e.target.value=''
    if(!f)return
    if(f.size>2e6){setError('Файл должен быть меньше 2 МБ.');return}
    try{load(decodeCSV(await f.text()))}catch(ex){setError(err(ex))}
   }}/>
   {w&&<IconBtn tip="Вернуть ручное управление" onClick={()=>pick('')}><RotateCcw/></IconBtn>}
  </div>
  {error&&<small className="bad">{error}</small>}
  {w&&<>
   <TraceThumb spec={w} field={f} time={time}/>
   {w.shape==='trace'?<>
    {channels.length>1&&<label className="rule-field"><span>Столбец</span><select aria-label="Столбец записи" value={Math.max(0,channels.findIndex(k=>k.label===w.label))} onChange={e=>load(channels,+e.target.value)}>
     {channels.map((ch,j)=><option value={j} key={j}>{ch.label}</option>)}
    </select></label>}
    <small>Циклическая запись · {w.points?.length} точек. Значения ограничены диапазоном датчика.</small>
   </>:!bit&&<div className="wave-bounds">
    <NumberBox label="Нижнее значение" unit={f.unit} value={w.low} min={f.min} max={f.max} step={f.step} on={low=>patch({low})}/>
    <span>→</span>
    <NumberBox label="Верхнее значение" unit={f.unit} value={w.high} min={f.min} max={f.max} step={f.step} on={high=>patch({high})}/>
   </div>}
   <div className="row"><small>{w.shape==='noise'?'Шаг':'Период'}</small><span className="grow"/>
    <NumberBox label="Период сигнала" value={w.period} min={40} max={86400000} unit="мс" on={period=>patch({period:Math.round(period)})}/></div>
   {w.shape==='pulse'&&<div className="row"><small>Доля включения</small><span className="grow"/>
    <NumberBox label="Доля включения" value={w.duty} min={1} max={99} unit="%" on={duty=>patch({duty:Math.round(duty)})}/></div>}
   <div className="row gap"><small className="grow">Только в симуляторе</small><button className="btn small" onClick={()=>s.tab('plot')}><ChartLine/>График</button></div>
  </>}
 </div>
}
