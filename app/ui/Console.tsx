import React,{useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react'
import {Terminal,ChartNoAxesCombined,Check,ChevronDown,ChevronUp,Trash2,ArrowDownToLine,Clock3,SendHorizontal,Anchor,TriangleAlert,Info,CircleX,CheckCircle2,Maximize2,Minimize2,Activity,SquareTerminal,Radio,Globe,Unplug,Usb,RefreshCw,Download,ListChecks,ArrowDown,ArrowUp,ArrowUpRight,PanelBottomClose,Settings2,StopCircle,ScrollText,ChevronsDown,Plug,FileWarning,Braces,Pause,Play} from 'lucide-react'
import {store as s,Bottom} from '../store'
import {LogRow,Sample,useFrame,useList} from '../session'
import {call,writeFile,err} from '../bridge'
import {pinText,pinName} from '../data/boards'
import {IconBtn,Drop,Menu,Busy} from './kit'
import {clamp,fmt} from '../models/schema'
import {csv} from '../models/wiring'
import {webEnabled,readData} from '../models/dashboard'
import {palette} from '../models/net'
export const timeText=(ms:number,fine=false)=>{
 const pad=(n:number,k=2)=>('000'+Math.floor(n)).slice(-k)
 return `${pad(ms/3600000)}:${pad(ms/60000%60)}:${pad(ms/1000%60)}${fine?'.'+pad(ms%1000,3):''}`
}
const tabs:[Bottom,string,React.ElementType][]=[['monitor','Монитор',Terminal],['plot','График',ChartNoAxesCombined],['signals','Пины',Activity],['issues','Проверка',TriangleAlert],['build','Сборка',ScrollText],['http','HTTP',Globe],['device','COM',Usb]]
function Rows({rows,follow=true,empty='Нет сообщений',mono=true}:{rows:LogRow[];follow?:boolean;empty?:string;mono?:boolean}){
 const ref=useRef<HTMLDivElement>(null)
 useLayoutEffect(()=>{const el=ref.current;if(el&&follow)el.scrollTop=el.scrollHeight},[rows,follow])
 return <div ref={ref} className={'rows '+(mono?'mono':'')}>
  {!rows.length?<div className="empty row-empty">{empty}</div>:rows.slice(-360).map(r=><div key={r.id} className={'log-row '+r.style}>
   {s.prefs.timestamps&&r.style!=='build'&&<time>{timeText(r.time,true)}</time>}<span className="arrow">{r.style==='in'?'←':r.style==='system'?'•':r.style==='error'?'!':r.style==='build'?'':'→'}</span><span>{r.text}</span>
  </div>)}
 </div>
}
export function BuildLines(){
 const list=useList(s.sim.build)
 return <Rows rows={list} empty="Здесь появится результат сборки для реальной платы."/>
}
function PortSettings(){
 return <div className="port-controls">
  <select value={s.port} aria-label="Последовательный порт" disabled={!!s.connected} onChange={e=>{s.port=e.target.value;s.repaint()}}>
   <option value="">Порт…</option>{s.info.ports.map(port=><option key={port}>{port}</option>)}
  </select>
  <IconBtn tip="Обновить список портов" disabled={!!s.connected} onClick={()=>s.ports()}><RefreshCw/></IconBtn>
  <select aria-label="Скорость порта" disabled={!!s.connected} value={s.baud} onChange={e=>{s.baud=+e.target.value;s.repaint()}}>
   {[300,1200,2400,4800,9600,19200,38400,57600,74880,115200,230400,460800,921600,1000000,2000000].map(n=><option key={n}>{n}</option>)}
  </select>
  <button className="btn small" disabled={!s.port&&!s.connected} onClick={()=>s.connected?s.closePort():s.openPort()}>{s.connected?<Unplug/>:<Plug/>}{s.connected?'Закрыть':'Открыть'}</button>
 </div>
}
function TerminalOutput({device=false}:{device?:boolean}){
 const rows=useList(device?s.sim.monitor:s.sim.stream)
 const [text,set]=useState(''),[follow,scroll]=useState(true)
 const history=useRef<string[]>([]),cursor=useRef(0)
 const open=device?!!s.connected:s.sim.running
 return <>
  {device&&<PortSettings/>}
  <Rows rows={rows} follow={follow} empty={device?'Выберите порт и скорость подключённой платы.':'Запустите скетч с Serial.println(), чтобы увидеть данные.'}/>
  <form className="terminal-input" onSubmit={e=>{e.preventDefault();if(!open)return;s.serial(text,device);history.current.push(text);cursor.current=history.current.length;set('')}}>
   <span>›</span><input aria-label="Команда в Serial" autoComplete="off" placeholder={device?'Отправить на плату…':'Отправить в Serial…'} value={text} onChange={e=>set(e.target.value)} onKeyDown={e=>{
    if(e.key==='ArrowUp'||e.key==='ArrowDown'){e.preventDefault();cursor.current=clamp(cursor.current+(e.key==='ArrowUp'?-1:1),0,history.current.length);set(history.current[cursor.current]||'')}
   }}/>
   <select aria-label="Конец строки" value={s.ending} onChange={e=>{s.ending=e.target.value;s.repaint()}}><option value={'\n'}>LF</option><option value={'\r\n'}>CR+LF</option><option value={'\r'}>CR</option><option value="">Нет</option></select>
   <IconBtn tip="Автопрокрутка" active={follow} onClick={()=>scroll(!follow)}><ChevronsDown/></IconBtn>
   <button className="btn send" disabled={!open} title="Отправить (Enter)"><SendHorizontal/>Отправить</button>
  </form>
 </>
}
function Plot(){
 const source=s.sim.plotSource,live=useList(s.sim.plotStream),data=s.sim.heldPlot??live
 const [span,setSpan]=useState(160),[page,setPage]=useState(0)
 const visible=data.slice(-span)
 const channels=Array.from(new Set(visible.flatMap(q=>Object.keys(q.values))))
 const first=Math.min(page,Math.max(0,Math.floor((channels.length-1)/8)))
 const keys=channels.slice(first*8,first*8+8)
 const [hidden,setHidden]=useState<string[]>([]),[hover,setHover]=useState<number|null>(null)
 const vals=visible.flatMap(r=>Object.entries(r.values).filter(([k])=>keys.includes(k)&&!hidden.includes(k)).map(([_,v])=>v))
 const low=Math.min(0,...vals),high=Math.max(source==='pins'?s.board.volts:1,...vals)
 const range=Math.max(1,high-low),y=(n:number)=>93-86*(n-low)/range
 const duration=visible.length?visible.at(-1)!.time-visible[0].time:0
 const pos=(i:number)=>duration?1000*((visible[i]?.time??visible[0].time)-visible[0].time)/duration:1000*i/Math.max(1,visible.length-1)
 const line=(key:string)=>visible.map((row,i)=>{
  if(!Object.hasOwn(row.values,key))return ''
  const x=+pos(i).toFixed(2),previous=visible[i-1]?.values[key]
  const lead=source==='pins'&&previous!==undefined&&previous!==row.values[key]?x+','+y(previous).toFixed(2)+' ':''
  return lead+x+','+y(row.values[key]).toFixed(2)
 }).filter(Boolean).join(' ')
 const shown=hover==null?visible.at(-1):visible[hover]
 return <div className="plot-pane">
  <div className="legend">
   <select aria-label="Источник графика" value={source} onChange={e=>{s.sim.selectPlot(e.target.value as typeof source);setHidden([]);setPage(0);setHover(null)}}><option value="sim">Симулятор</option><option value="pins">Пины · В</option><option value="device">COM</option></select>
   <select aria-label="Окно графика" value={span} onChange={e=>setSpan(+e.target.value)}>{[50,160,400,900].map(v=><option key={v} value={v}>{v===900?'Всё':v+' точек'}</option>)}</select>
   {channels.length>8&&<select aria-label="Каналы графика" value={first} onChange={e=>setPage(+e.target.value)}>{Array.from({length:Math.ceil(channels.length/8)},(_,i)=><option key={i} value={i}>{i*8+1}–{Math.min(channels.length,(i+1)*8)}</option>)}</select>}
   <IconBtn tip={s.sim.heldPlot?'Возобновить график':'Зафиксировать график'} active={!!s.sim.heldPlot} disabled={!data.length} onClick={()=>s.sim.holdPlot()}>{s.sim.heldPlot?<Play/>:<Pause/>}</IconBtn>
   {keys.map((k,i)=><button className={hidden.includes(k)?'dim':''} key={k} onClick={()=>setHidden(hidden.includes(k)?hidden.filter(x=>x!==k):[...hidden,k])}><i style={{background:palette[[5,3,0,6,4,8,7,1][i]]}}/>{k} <b>{fmt(shown?.values[k]??NaN,2)}</b></button>)}
   {shown&&<time>{timeText(shown.time,true)} · Δ {fmt(duration/1000,2)} с</time>}
  </div>
  {!keys.length?<div className="empty">{source==='pins'?'Запустите симуляцию с подключёнными входами или выходами.':source==='device'?'Откройте COM-порт и передайте числа с платы.':'Выведите число или строку вида «temp:23.5» через Serial.println().'}</div>:
  <div className="plot">
   <div><span>{fmt(high)}</span><span>{fmt((high+low)/2)}</span><span>{fmt(low)}</span></div>
   <svg viewBox="0 0 1000 100" preserveAspectRatio="none" onMouseMove={e=>{const r=e.currentTarget.getBoundingClientRect();const x=clamp((e.clientX-r.left)/r.width,0,1)*1000;let lo=0,hi=visible.length-1;while(lo<hi){const j=(lo+hi)>>1;if(pos(j)<x)lo=j+1;else hi=j}setHover(lo>0&&x-pos(lo-1)<pos(lo)-x?lo-1:lo)}} onMouseLeave={()=>setHover(null)}>
    {[7,28.5,50,71.5,93].map(k=><path key={k} d={`M0 ${k}H1000`} stroke="var(--border)" vectorEffect="non-scaling-stroke" strokeDasharray="4 4"/>)}
    {keys.map((k,i)=>hidden.includes(k)?null:<polyline key={k} points={line(k)} stroke={palette[[5,3,0,6,4,8,7,1][i]]} vectorEffect="non-scaling-stroke" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round"/>)}
    {hover!==null&&<path d={`M${pos(hover)} 0V100`} stroke="var(--muted)" vectorEffect="non-scaling-stroke"/>}
   </svg>
  </div>}
 </div>
}
function Issues(){
 const list=s.problems
 return <div className="issues">
  {!list.length?<div className="empty"><CheckCircle2 size={22} className="accent"/>Явных ошибок в схеме нет.<button className="btn small" onClick={()=>s.verify()} disabled={s.checking||s.sim.phase==='building'}>{s.checking&&<Busy/>}Проверить код</button></div>:list.sort((a,b)=>['error','warning','info'].indexOf(a.level)-['error','warning','info'].indexOf(b.level)).map((r,i)=><button key={i} className={'issue '+r.level} onClick={()=>{
   if(r.part){s.select(r.part);s.revealPart(r.part)}
   if(r.line)s.line(r.line,r.file)
  }}>
   {r.level==='error'?<CircleX/>:r.level==='warning'?<TriangleAlert/>:<Info/>}
   {r.line&&<b>{r.file?r.file+' · ':''}Строка {r.line}</b>}<span>{r.text}</span>{(r.line||r.part)&&<ArrowUpRight/>}
  </button>)}
 </div>
}
function Signals(){
 const frame=useFrame(s.sim)
 const ns=Array.from(new Set([...s.net.links.flatMap(q=>Object.values(q.pin)),...Object.keys(frame.levels).map(Number)])).filter(n=>n>=0&&n<512).sort((a,b)=>a-b)
 const b=s.board
 return <div className="signals">
  {!ns.length?<div className="empty">Подключите сигнальный вывод модуля к плате.</div>:ns.map(n=>{
   const v=frame.levels[n]||0,signal=s.net.links.find(l=>l.driver==='servo'&&l.pin.SIG===n)
   return <div key={n} className="signal"><div><b>{pinText(b,pinName(b,n)||String(n))}</b><span>{signal?Math.round(frame.visuals[signal.id]?.angle||0)+'°':v===1?'HIGH':v===0?'LOW':Math.round(v*100)+'%'}</span></div>
    <div className="signal-meter"><i style={{width:100*(signal?(frame.visuals[signal.id]?.angle||0)/180:v)+'%'}}/></div>
    <small>{signal?'Серво':fmt(v*b.volts,2)+' В'}</small>
   </div>
  })}
 </div>
}
function WebPreview({raw}:{raw:()=>void}){
 const frame=useFrame(s.sim),rows=useList(s.sim.http)
 const ready=s.sim.phase==='running'&&!!frame.server&&!s.sim.changed
 const last=useMemo(()=>{
  for(let i=rows.length-1;i>=0;i--){
   const d=readData(rows[i].text)
   if(d)return d
  }
 },[rows])
 const tick=()=>s.sim.send('GET /data\n','@http')
 const timer=useRef(0)
 useEffect(()=>{
  if(!ready)return
  tick()
  const poll=window.setInterval(tick,1050)
  return ()=>{clearInterval(poll);clearTimeout(timer.current)}
 },[ready])
 const status=s.sim.changed?'Перезапустите симуляцию':s.sim.phase==='paused'?'Пауза':!s.sim.active?'Запустите симуляцию':!last?'Ожидание данных…':'Локальная панель · симуляция'
 return <>
  <div className="row gap http-head"><Radio size={14}/>{status}<span className="grow"/>
   {!ready&&<button className="btn small" disabled={s.sim.phase==='building'} onClick={()=>s.sim.phase==='paused'&&!s.sim.changed?s.sim.pause():s.run()}><Play/>Запустить</button>}
   <button className="btn small" onClick={raw}><Braces/>Запросы</button>
  </div>
  <div className="web-preview">
   {last?.sensors.map(([name,value,unit],i)=><div className="web-value" key={i}><span>{name}</span><b>{value} <small>{unit}</small></b></div>)}
   {last?.outputs.map(([name,value],i)=><button type="button" className={'web-value web-action'+(value?' on':'')} key={'o'+i} disabled={!ready} aria-pressed={!!value} onClick={()=>{
    s.sim.send('POST /output/'+i+'/'+(value?'off':'on')+'\n','@http')
    clearTimeout(timer.current);timer.current=window.setTimeout(tick,160)
   }}><span>{name}</span><b><i/>{value?'Вкл':'Выкл'}</b></button>)}
   {last&&!last.sensors.length&&!last.outputs.length&&<small>Добавьте датчик или выберите режим «Кнопка на веб-панели» в настройках выхода.</small>}
   {!last&&<small>Здесь появятся данные датчиков и кнопки. Симулятор работает без подключения к сети.</small>}
  </div>
 </>
}
function Http(){
 const f=useFrame(s.sim),rows=useList(s.sim.http)
 const [text,set]=useState('/'),[method,setMethod]=useState('GET'),[raw,setRaw]=useState(false)
 const panel=s.p.mode==='rules'&&webEnabled(s.p)
 if(panel&&!raw)return <WebPreview raw={()=>setRaw(true)}/>
 return <>
  <div className="row gap http-head"><Radio size={14}/>{f.server?'Виртуальный сервер · порт '+f.server:'Виртуальный HTTP · внешних запросов нет'}<span className="grow"/>
   {panel&&<button className="btn small" onClick={()=>setRaw(false)}><Globe/>Панель</button>}
   {(panel?['/','/data']:['/','/on','/off']).map(p=><button key={p} className="btn small" disabled={!f.server} onClick={()=>{set(p);s.sim.send('GET '+p+'\n','@http')}}>{p}</button>)}
   {!panel&&!f.server&&<button className="btn small" onClick={()=>s.openExample('web')}>Пример Wi-Fi</button>}
  </div>
  <Rows rows={rows} empty="Запустите скетч с WebServer и отправьте путь запроса."/>
  <form onSubmit={e=>{e.preventDefault();if(f.server)s.sim.send(method+' '+text+'\n','@http')}} className="terminal-input">
   <select value={method} onChange={e=>setMethod(e.target.value)}><option>GET</option><option>POST</option></select>
   <input value={text} aria-label="Путь запроса" onChange={e=>set(e.target.value)} maxLength={1024}/>
   <button className="btn send" disabled={!f.server}><SendHorizontal/>Запрос</button>
  </form>
 </>
}
async function download(){
 try{
  if(s.bottom==='plot'){
   {
    const name=({sim:'Симулятор',pins:'Пины',device:'COM'})[s.sim.plotSource],arr=s.sim.plotData
    if(!arr.length){s.say('Сначала запишите данные.');return}
    const keys=Array.from(new Set(arr.flatMap(v=>Object.keys(v.values))))
    const data=csv([['Время, мс',...keys],...arr.map(a=>[a.time,...keys.map(k=>a.values[k]??'')])])
    await writeFile('csv',s.p.title+' '+name,data)
   }
  }else if(s.bottom==='issues')await writeFile('txt',s.p.title+' проверка',s.problems.map(q=>q.text).join('\n'))
  else{
   const stream=s.bottom==='build'?s.sim.build:s.bottom==='device'?s.sim.monitor:s.bottom==='http'?s.sim.http:s.sim.stream
   await writeFile('txt',s.p.title+' журнал',stream.items.map(r=>timeText(r.time,true)+' '+r.text).join('\r\n'))
  }
 }catch(e){s.say(err(e),true)}
}
function clear(){
 if(s.bottom==='monitor'){s.sim.stream.set([]);s.sim.samples.set([])}
 if(s.bottom==='device'){s.sim.monitor.set([]);s.sim.externalSamples.set([])}
 if(s.bottom==='build')s.sim.clearBuild()
 if(s.bottom==='http')s.sim.http.set([])
 if(s.bottom==='plot')s.sim.clearPlot()
}
export function Console(){
 const bad=s.problems.filter(a=>a.level!=='info').length
 return <section className={'console '+(s.minimized?'mini-console':'')}>
  <div className="bar tabs console-tabs">
   <div className="tab-list">{tabs.map(([k,label,Icon])=><button key={k} className={'tab '+(s.bottom===k&&!s.minimized?'selected':'')} title={label} onClick={()=>s.tab(k)}>
    {k==='build'&&s.busy?<Busy/>:<Icon/>}{label}
    {k==='issues'&&bad>0&&<b className="pill">{bad}</b>}
   </button>)}</div>
   <span className="grow"/>
   {s.busy&&<button disabled={s.busy==='upload'} className="btn small danger" onClick={()=>call('cancel')}><StopCircle/>Отменить</button>}
   {s.bottom!=='signals'&&<>{s.bottom!=='plot'&&s.bottom!=='issues'&&<IconBtn tip="Показывать время" active={s.prefs.timestamps} onClick={()=>s.pref('timestamps',!s.prefs.timestamps)}><Clock3/></IconBtn>}
    <IconBtn tip="Сохранить данные" onClick={download}><Download/></IconBtn>
    {s.bottom!=='issues'&&<IconBtn tip="Очистить" onClick={clear}><Trash2/></IconBtn>}</>}
   <span className="divider"/>
   <IconBtn tip={s.consoleMax?'Обычная высота':'Увеличить консоль'} onClick={()=>{s.consoleMax=!s.consoleMax;s.minimized=false;s.repaint()}}>{s.consoleMax?<Minimize2/>:<Maximize2/>}</IconBtn>
   <IconBtn tip={s.minimized?'Показать консоль':'Свернуть консоль'} onClick={()=>{s.minimized=!s.minimized;s.consoleMax=false;s.repaint()}}>{s.minimized?<ChevronUp/>:<ChevronDown/>}</IconBtn>
  </div>
  {!s.minimized&&(s.bottom==='monitor'?<TerminalOutput key="sim"/>:s.bottom==='device'?<TerminalOutput key="com" device/>:s.bottom==='plot'?<Plot/>:s.bottom==='issues'?<Issues/>:s.bottom==='http'?<Http/>:s.bottom==='signals'?<Signals/>:<BuildLines/>)}
 </section>
}
