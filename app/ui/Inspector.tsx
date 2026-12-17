import React,{useEffect,useState} from 'react'
import {ArrowRight,Cable,Check,ChevronDown,ChevronRight,ChevronLeft,Code2,Copy,Cpu,GitFork,Info,Layers,Lightbulb,Maximize2,Minimize2,Minus,MousePointer2,PanelRightClose,Plug,Plus,RotateCw,Settings2,Sparkles,Trash2,Unplug,WandSparkles,TriangleAlert,Undo2,ArrowDown,SlidersHorizontal,FileCode2,ChartNoAxesCombined,CircleHelp,Link2,Link2Off,Workflow,Box,Eye,ArrowDownToLine} from 'lucide-react'
import {Wifi,EyeOff,RefreshCw,Globe} from 'lucide-react'
import {empty} from '../models/project'
import {webEnabled,hasWireless,makeNetwork,validWiFi} from '../models/dashboard'
import {store as s} from '../store'
import {FieldRow,IconBtn,NumberBox,Switch,Drop,Menu} from './kit'
import {SignalEditor} from './SignalEditor'
import {canVary} from '../models/waves'
import {Code} from '../editor/Code'
import {Mini} from '../art/ModuleArt'
import {pointLabel} from '../art/layout'
import {model,getLibrary,byId,isOutput,isInput,keypadKeys} from '../data/catalog'
import {boardFor,pinNum,pinName,pinText,boardInfo} from '../data/boards'
import {suitable,palette,wireColor,modes,opposite,isBoard} from '../models/net'
import type {Part,Model,Rule,Wire,Project} from '../models/schema'
import {clamp,fmt,hex} from '../models/schema'
import {generate,channels,Channel,outputRange,minInterval,libraries} from '../models/generate'
import {useFrame} from '../session'
export function RightPane(){
 return <aside className="rightpane">
  <div className="tabs bar righttabs">
   <button className={s.panel==='code'?'tab selected':'tab'} onClick={()=>s.setPanel('code')}><Code2/>Код</button>
   <button className={s.panel==='logic'?'tab selected':'tab'} onClick={()=>s.setPanel('logic')}><Workflow/>Логика</button>
   <button className={s.panel==='pins'?'tab selected':'tab'} onClick={()=>s.setPanel('pins')}><Settings2/>Свойства</button>
   <span className="grow"/>
   <IconBtn tip={s.maximized?'Вернуться к схеме':'Развернуть редактор'} onClick={()=>{s.maximized=!s.maximized;s.repaint()}}>{s.maximized?<Minimize2/>:<Maximize2/>}</IconBtn>
   {!s.maximized&&<IconBtn tip="Скрыть редактор" onClick={()=>{s.rightHidden=true;s.repaint()}}><PanelRightClose/></IconBtn>}
  </div>
  <Code/>
  {s.panel==='logic'&&<Logic/>}
  {s.panel==='pins'&&<Inspector key={s.selection}/>}
 </aside>
}
function WebSettings(){
 const p=s.p,network=p.web,[show,setShow]=useState(false)
 const capable=hasWireless(s.board)
 if(!capable&&!network)return null
 const change=(web:Project['web'])=>s.change({...p,web},{group:'network'})
 const enable=(yes:boolean)=>{
  if(yes){change(makeNetwork());s.tab('http');return}
  const disable=()=>{
   s.change({...p,web:undefined,rules:p.rules.map(q=>q.when==='remote'?{...q,when:'always',on:q.off}:q)})
   if(s.bottom==='http')s.tab('monitor')
  }
  if(p.rules.some(q=>q.when==='remote'))s.ask('Отключить веб-панель?','Для выходов, которыми управляли кнопки на панели, будет установлено значение «Выключено».','Отключить',disable)
  else disable()
 }
 return <div className={'web-settings'+(network?' enabled':'')}>
  <div className="row gap"><Wifi size={16}/> <strong>Веб-панель Wi-Fi</strong><span className="grow"/>
   <Switch label="Веб-панель Wi-Fi" value={!!network} disabled={!capable&&!network} onChange={enable}/>
  </div>
  {network&&(capable?<>
   <label className="rule-field"><span>Имя сети</span><input aria-label="Имя сети" autoComplete="off" spellCheck={false} value={network.name} maxLength={30} onChange={e=>change({...network,name:e.target.value})}/></label>
   <div className="rule-field"><span>Пароль</span><div className="row">
    <input aria-label="Пароль сети" type={show?'text':'password'} autoComplete="new-password" spellCheck={false} value={network.password} maxLength={40} onChange={e=>change({...network,password:e.target.value})}/>
    <IconBtn tip={show?'Скрыть пароль':'Показать пароль'} onClick={()=>setShow(!show)}>{show?<EyeOff/>:<Eye/>}</IconBtn>
    <IconBtn tip="Сгенерировать другой пароль" onClick={()=>{change({...network,password:makeNetwork().password});setShow(true)}}><RefreshCw/></IconBtn>
   </div></div>
   {!validWiFi(network)&&<small className="warn-text">Имя сети от 1 до 30 символов. Для пароля нужно 8–40 символов. Используйте латинские буквы и цифры.</small>}
   <small>После прошивки подключитесь к этой сети и откройте <b>http://192.168.4.1</b>. Доступ есть у всех в этой сети. Пароль сохраняется в проекте и коде.</small>
   <small>Для управления выходом выберите режим «Кнопка на веб-панели».</small>
   <button className="btn small" onClick={()=>{s.tab('http');if(!s.sim.active||s.sim.changed)s.run()}}><Globe/>Проверить в симуляторе</button>
  </>:<small className="warn-text">У выбранного профиля нет встроенного Wi-Fi. Смените плату или отключите панель.</small>)}
 </div>
}
function Logic(){
 const p=s.p,inputs=channels(p)
 const manual=p.mode==='code'
 const outputs=p.parts.filter(c=>isOutput(model(c)))
 return <div className="pane-scroller pad logic-pane">
  <div className="section-title"><h2>Конструктор</h2><span className="grow"/><button className="btn small" onClick={()=>s.setPanel('code')}><Code2/>К коду</button></div>
  {manual?<div className="info-box">
   <strong>Сейчас выполняется ваш скетч</strong>
   <p>Конструктор создаёт новый скетч из правил. При переключении сохраним ручной код в проекте.</p>
   <button className="btn primary" onClick={()=>s.activateRules()}><Sparkles/>Создать из схемы</button>
  </div>:<p className="muted note">Выберите условие и действие. Скетч во вкладке «Код» обновится автоматически.</p>}
  {manual&&<pre className="preview-code">{generate(p,s.net).split('\n').slice(-17).join('\n').trim()}</pre>}
  {!manual&&<>
   <WebSettings/>
   {outputs.length===0&&<div className="info-box"><strong>{inputs.length?'Подключите устройство вывода':'Добавьте первый модуль'}</strong>
    <p>{inputs.length?'Данные с датчиков уже можно смотреть в мониторе. Добавьте, например, лампу и настройте, когда она должна включаться.':'Нажмите на модуль слева. Для начала подойдут кнопка и светодиод.'}</p>
    <div className="row gap">{!inputs.length&&<button className="btn" onClick={()=>s.add('button')}><Plus/>Кнопка</button>}<button className="btn" onClick={()=>s.add('led')}><Plus/>Светодиод</button></div>
    {!p.parts.length&&<button className="btn link" onClick={()=>s.show('examples')}>Начать с готовой схемы <ChevronRight/></button>}
   </div>}
   {p.rules.map((r,i)=>{
    const target=p.parts.find(c=>c.id===r.target)
    return target?<RuleCard key={r.id} r={r} n={i} target={target} inputs={inputs}/>:null
   })}
   {!!inputs.length&&<div className="line-top"><h4>Данные датчиков</h4>
    <FieldRow label="Выводить в монитор" help="Значения также появятся на графике"><Switch label="Выводить в монитор" value={p.log} onChange={v=>s.change({...p,log:v})}/></FieldRow></div>}
   <FieldRow label="Интервал цикла" help={minInterval(p)>5?'Ограничение датчика от '+minInterval(p)+' мс':'Задержка в конце loop()'}><NumberBox label="Интервал цикла" min={minInterval(p)} max={60000} on={v=>s.change({...s.p,interval:v},{group:'delay'})} value={Math.max(minInterval(p),p.interval)} unit="мс"/></FieldRow>
   <button className="btn full" onClick={()=>s.manual()}><FileCode2/>Перейти к ручному коду</button>
   {p.code&&p.code!==s.code&&p.code!==empty().code&&<button className="btn link full" onClick={()=>s.ask('Вернуть ручной код?','Правила останутся в проекте. Снова будет выполняться предыдущий ручной скетч.','Вернуть',()=>s.recoverCode())}><Undo2/>Вернуть предыдущий код</button>}
  </>}
 </div>
}
function RuleCard({r,n,target,inputs}:{r:Rule;n:number;target:Part;inputs:Channel[]}){
 const link=s.net.links.find(x=>x.id===target.id),m=model(target),d=m.driver
 const [lo,hi,unit]=outputRange(target,r.port)
 const bool=lo===0&&hi===1,display=['oled','lcd','tm','tft'].includes(d)
 const src=inputs.find(t=>t.id===r.source&&t.field===r.field)
 const trigger=r.when==='compare'||r.when==='toggle'||r.when==='pulse'
 const hasSource=trigger||r.when==='follow'
 const extra=r.criteria||[]
 const set=(change:Partial<Rule>)=>s.rule(r.id,change)
 const pick=(k:Channel|undefined)=>!k?{}:{source:k.id,field:k.field,value:k.max<=1?1:+((k.min+k.max)/2).toFixed(2),op:k.max<=1?'==' as const:'>' as const}
 const control=(name:string,which:'on'|'off')=><label className="rule-field"><span>{name}</span>{bool?
  <select value={r[which]?1:0} onChange={e=>set({[which]:+e.target.value})}><option value={1}>Включить</option><option value={0}>Выключить</option></select>:
  <NumberBox label={name} value={r[which]} min={lo} max={hi} on={v=>set({[which]:Math.round(v)})} unit={unit}/>}</label>
 const source=hasSource&&<label className="rule-field"><span>Получить от</span><select value={src?src.id+':'+src.field:''} onChange={e=>set({...pick(inputs.find(k=>k.id+':'+k.field===e.target.value)),hysteresis:0})}>
  {inputs.map(t=><option key={t.id+':'+t.field} value={t.id+':'+t.field}>{t.label}</option>)}
 </select></label>
 return <article className="rule-card">
  <button className="rule-head" onClick={()=>s.select(target.id)}><Mini part={target}/><span><b>{target.name}{r.port?' · '+(m.gpio?.find(q=>q.id===r.port)?.name||r.port):''}</b><small>{link?.power?m.name:'Проверьте подключение'}</small></span><ChevronRight size={16}/></button>
  <div className="rule-body">
   <label className="rule-field"><span>Режим</span><select value={r.when} onChange={e=>{
    const when=e.target.value as Rule['when']
    const reset={on:d==='tone'?880:d==='stepper'?20:hi,off:0}
    set({when,...reset,...(!['blink','always','remote'].includes(when)&&!src?pick(inputs[0]):{})})
   }}>
    <option value="always">{display?'Постоянное значение':'Постоянно'}</option>
    <option value="blink">Чередовать по таймеру</option>
    {(webEnabled(s.p)||r.when==='remote')&&<option value="remote" disabled={!webEnabled(s.p)}>Кнопка на веб-панели</option>}
    <option value="compare" disabled={!inputs.length}>Если выполнено условие</option>
    <option value="toggle" disabled={!inputs.length}>Переключать по событию</option>
    <option value="pulse" disabled={!inputs.length}>Включать на время</option>
    {!bool&&<option value="follow" disabled={!inputs.length}>{display?'Показывать показания':'Следовать за датчиком'}</option>}
   </select></label>
   {source}
   {trigger&&src&&<div className="rule-field"><span>Условие</span><div className="row gap condition">
    <select aria-label="Сравнение" value={r.op} onChange={e=>set({op:e.target.value as Rule['op']})}>{['>','>=','<','<=','==','!='].map((v,i)=><option key={v} value={v}>{['>','≥','<','≤','=','≠'][i]}</option>)}</select>
    {src.max===1&&src.min===0?<select value={r.value} aria-label="Состояние входа" onChange={e=>set({value:+e.target.value})}><option value={1}>Активен</option><option value={0}>Неактивен</option></select>:<NumberBox label="Порог" value={r.value} min={src.min} max={src.max} unit={src.unit} step={.01} on={v=>set({value:v})}/>}
   </div></div>}
   {trigger&&src&&src.max-src.min>1&&['>','>=','<','<='].includes(r.op)&&<details className="detail-rule" open={(r.hysteresis||0)>0||undefined}>
    <summary>Гистерезис<ChevronDown size={13}/></summary>
    <div className="rule-field"><span>Возврат</span><NumberBox label="Гистерезис" min={0} max={Math.max(0,Math.round((src.max-src.min)*100)/100)} step={.01} unit={src.unit} value={r.hysteresis||0} on={v=>set({hysteresis:v})}/></div>
    <small>{r.hysteresis?'Обратное переключение около '+fmt(r.value+(r.op.startsWith('>')?-1:1)*r.hysteresis,2)+' '+src.unit+'.':'Задайте разницу порогов, чтобы выход не переключался при небольшом колебании сигнала.'}</small>
   </details>}
   {trigger&&extra.length>0&&<div className="rule-field"><span>Совпадение</span><select aria-label="Объединение условий" value={r.join||'and'} onChange={e=>set({join:e.target.value as Rule['join']})}><option value="and">Все условия · И</option><option value="or">Любое условие · ИЛИ</option></select></div>}
   {trigger&&extra.map((item,i)=>{
    const channel=inputs.find(t=>t.id===item.source&&t.field===item.field)
    if(!channel)return null
    const edit=(patch:Partial<typeof item>)=>set({criteria:extra.map((a,n)=>i===n?{...a,...patch}:a)})
    return <div key={i} className="extra-rule">
     <div className="rule-field"><span>{r.join==='or'?'ИЛИ':'И'}</span><div className="row gap">
      <select className="grow" aria-label={'Дополнительный источник '+(i+1)} value={channel.id+':'+channel.field} onChange={e=>edit(pick(inputs.find(k=>k.id+':'+k.field===e.target.value)))}>
       {inputs.map(t=><option key={t.id+':'+t.field} value={t.id+':'+t.field}>{t.label}</option>)}
      </select>
      <IconBtn tip="Убрать условие" onClick={()=>set({criteria:extra.filter((_,n)=>n!==i)})}><Trash2/></IconBtn>
     </div></div>
     <div className="rule-field"><span>Условие {i+2}</span><div className="row gap condition">
      <select aria-label={'Сравнение '+(i+2)} value={item.op} onChange={e=>edit({op:e.target.value as Rule['op']})}>{['>','>=','<','<=','==','!='].map((v,i)=><option key={v} value={v}>{['>','≥','<','≤','=','≠'][i]}</option>)}</select>
      {channel.min===0&&channel.max===1?<select aria-label={'Состояние входа '+(i+2)} value={item.value} onChange={e=>edit({value:+e.target.value})}><option value={1}>Активен</option><option value={0}>Неактивен</option></select>:<NumberBox label={'Порог '+(i+2)} value={item.value} min={channel.min} max={channel.max} step={.01} unit={channel.unit} on={v=>edit({value:v})}/>}
     </div></div>
    </div>
   })}
   {trigger&&extra.length<5&&<button className="btn link add-criterion" onClick={()=>{
    const selected=inputs.find(t=>t!==src&&!extra.some(a=>a.source===t.id&&a.field===t.field))||inputs[0]
    set({criteria:[...extra,{source:selected.id,field:selected.field,op:selected.max<=1?'==':'>',value:selected.max<=1?1:+((selected.min+selected.max)/2).toFixed(2)}]})
   }}><Plus/>Добавить условие</button>}
   {r.when==='toggle'&&<small>Выход изменит состояние один раз в момент, когда условие станет истинным.</small>}
   {r.when==='pulse'&&<div className="rule-field"><span>Длительность</span><NumberBox label="Длительность" value={r.period} min={2} max={500000} on={period=>set({period})} unit="мс"/></div>}
   {r.when==='blink'&&<div className="rule-field"><span>Полный цикл</span><NumberBox label="Период" value={r.period} min={2} max={500000} on={period=>set({period})} unit="мс"/></div>}
   {r.when==='blink'&&r.period/2<Math.max(s.p.interval,minInterval(s.p))&&<p className="warn-text">Задержка loop() больше половины периода. Уменьшите интервал цикла.</p>}
   {['oled','lcd','tft'].includes(d)&&<label className="rule-field"><span>Подпись</span><input value={r.text} maxLength={20} onChange={e=>set({text:e.target.value})} placeholder="Латиница"/></label>}
   {!(display&&r.when==='follow')&&<>
    {r.when==='follow'&&control('При минимуме','off')}
    {control(r.when==='always'?'Значение':r.when==='compare'?'Тогда':trigger||r.when==='remote'?'Включено':r.when==='blink'?'Сначала':'При максимуме','on')}
    {trigger||r.when==='remote'||r.when==='blink'?control(r.when==='compare'?'Иначе':trigger||r.when==='remote'?'Выключено':'Затем','off'):null}
   </>}
   {['rgb','pixel'].includes(d)&&<label className="rule-field"><span>Цвет</span><div className="row gap"><input type="color" value={r.color||'#66efbc'} onChange={e=>set({color:e.target.value})}/><code>{r.color}</code></div></label>}
  </div>
 </article>
}
function Inspector(){
 const p=s.p,c=s.part,w=s.selectedWire
 if(w)return <WireInspector wire={w}/>
 if(!c){
  const m=s.board
  return <div className="pane-scroller pad">
   <div className="section-title"><h2>Подключения</h2><span className="grow"/><span className="count">{p.wires.length} проводов</span></div>
   <button className="board-choice" onClick={()=>s.show('boards')}><Cpu/><span><b>{m.name}</b><small>{m.chip} · {m.volts} В · АЦП {m.max===4095?'12':'10'} бит</small></span><ChevronRight/></button>
   <p className="note">SDA {pinText(m,pinName(m,m.i2c[0]))} · SCL {pinText(m,pinName(m,m.i2c[1]))} · ШИМ {m.pwm.length} выводов</p>
   <div className="row gap"><button className="btn" onClick={()=>s.autoWire()}><WandSparkles/>Подключить</button><button className="btn" onClick={()=>s.arrange()}>Расставить</button></div>
   <h4>Модули в схеме</h4>
   {!p.parts.length&&<p className="note">Добавьте модуль из библиотеки слева.</p>}
   {p.parts.map(part=>{
    const m=model(part),pins=m.pins.filter(k=>!['power','ground'].includes(k.mode)),link=s.net.links.find(l=>l.id===part.id)!
    return <button key={part.id} className="board-choice small" onClick={()=>s.select(part.id)}><Mini part={part}/><span><b>{part.name}</b><small>{link.power?pins.map(k=>k.id+' → '+(pinText(s.board,s.net.pin[part.id+':'+k.id]||'—'))).join(' · '):'Не все выводы подключены'}</small></span><ChevronRight/></button>
   })}
   {!!p.wires.length&&<h4>Провода</h4>}
   {p.wires.map(w=><button key={w.id} className="lead-row" onClick={()=>s.select(w.id)}><i style={{background:wireColor(w,p)}}/>{pointLabel(p,w.a)}<ArrowRight size={13}/>{pointLabel(p,w.b)}</button>)}
  </div>
 }
 return <PartInspector c={c}/>
}
function Back(){return <button className="plain-btn" onClick={()=>{s.selection='';s.repaint()}}><ChevronLeft/>Все подключения</button>}
function WireInspector({wire:w}:{wire:Wire}){
 const col=wireColor(w,s.p)
 const patch=(fields:Partial<Wire>)=>s.change({...s.p,wires:s.p.wires.map(a=>a.id===w.id?{...a,...fields}:a)})
 return <div className="pane-scroller pad"><Back/>
  <h2>Провод</h2>
  <p className="route-label">{pointLabel(s.p,w.a)} <ArrowRight size={15}/> {pointLabel(s.p,w.b)}</p>
  <h4>Цвет изоляции</h4>
  <Colors value={col} change={c=>patch({color:c})} choices={palette}/>
  <button className="btn link" onClick={()=>patch({color:undefined})}>Автоматический цвет</button>
  <p className="note">Дважды щёлкните по проводу, чтобы добавить изгиб. Перетащите точку или дважды щёлкните по ней для удаления.</p>
  <div className="row gap"><button className="btn" onClick={()=>patch({via:undefined})}>Сбросить изгибы</button>
   <button className="btn danger" onClick={()=>s.remove()}><Trash2/>Удалить</button></div>
 </div>
}
function Colors({value,change,choices}:{value:string;change:(c:string)=>void;choices?:string[]}){
 return <div className="colors">{(choices||['#ff514d','#ffbb42','#ffef73','#59ee83','#55e8ea','#62a5ff','#b98afa','#ff76bc','#f9fafb']).map(v=><button key={v} title={v} style={{background:v}} className={value===v?'picked':''} onClick={()=>change(v)}/>)}<input type="color" aria-label="Свой цвет" value={value} onChange={e=>change(e.target.value)}/></div>
}
export function Inputs({c}:{c:Part}){
 const m=model(c),frame=useFrame(s.sim)
 return <div className="controls-list">{m.fields.map((f,i)=>{
  const v=frame.inputs?.[c.id]?.[i]??c.values[i]
  if(c.type==='ads'){
   const source=s.p.wires.map(w=>opposite(w,c.id+':A'+i)).find(Boolean)
   if(source)return <div className="property" key={i}><div className="row"><label>{f.name}</label><span className="grow"/><span className="accent">{pointLabel(s.p,source)}</span></div></div>
  }
  return <div className="property" key={i}>
   <div className="row"><label htmlFor={'field-'+i}>{f.name}</label><span className="grow"/>
   {f.max===1&&f.min===0?<Switch label={f.name} value={!!v} onChange={b=>s.value(c.id,i,+b)}/>:<NumberBox label={f.name} value={v} min={f.min} max={f.max} unit={f.unit} step={f.step} on={n=>s.value(c.id,i,n)}/>}</div>
   {f.max!==1&&<input id={'field-'+i} type="range" min={f.min} max={f.max} step={f.step} value={v} onChange={e=>s.value(c.id,i,+e.target.value)}/>}
   {canVary(m)&&<SignalEditor c={c} i={i} f={f} time={frame.time}/>}
  </div>
 })}</div>
}
function Uart({c}:{c:Part}){
 const frame=useFrame(s.sim)
 const [txt,set]=useState('')
 return <><h4>Терминал модуля</h4><pre className="preview-code">{frame.visuals[c.id]?.text?.[0]||'Нет данных на RX'}</pre>
  <form className="row gap" onSubmit={e=>{e.preventDefault();s.sim.send(txt+'\n',c.id);set('')}}><input className="grow" placeholder="Строка для TX" value={txt} onChange={e=>set(e.target.value)}/><button className="btn" disabled={!s.sim.running}>Передать</button></form></>
}
function PartInspector({c}:{c:Part}){
 const m=model(c),b=s.board,p=s.p,link=s.net.links.find(x=>x.id===c.id)!
 const warnings=s.net.problems.filter(a=>a.part===c.id&&a.text!==c.name+' · '+m.warning)
 const lib=getLibrary(m,b.family)
 return <div className="pane-scroller pad">
  <div className="row"><Back/><span className="grow"/>
   <IconBtn tip="Повернуть (R)" onClick={()=>s.rotate()}><RotateCw/></IconBtn>
   <IconBtn tip="Дублировать (Ctrl+D)" onClick={()=>s.duplicate()}><Copy/></IconBtn>
   <IconBtn tip="Удалить (Del)" className="red-hover" onClick={()=>s.remove()}><Trash2/></IconBtn>
  </div>
  <div className="part-top"><Mini part={c}/><div>
   <input className="part-name" aria-label="Имя на схеме" value={c.name} maxLength={32} onChange={e=>s.patch(c.id,{name:e.target.value},false,'name')}/>
   <div className="muted">{m.name}</div></div>
  </div>
  <p className="note">{m.hint}</p>
  {m.fields.length>0&&<Inputs c={c}/>}
  {m.driver==='uart'&&<Uart c={c}/>}
  {(m.gpio||m.registers)&&<button className="btn full spaced" onClick={()=>s.builder({...m,address:c.address??m.address})}><Box/>Создать модуль по образцу</button>}
  {c.color&&['button','led','pwm'].includes(m.driver)&&<><h4>Цвет</h4><Colors value={c.color} change={color=>s.patch(c.id,{color},false,'color')}/></>}
  {c.resistance!==undefined&&<FieldRow label="Сопротивление"><NumberBox label="Сопротивление" value={c.resistance} min={1} max={10000000} unit="Ом" on={resistance=>s.patch(c.id,{resistance},true,'ohms')}/></FieldRow>}
  {c.count!==undefined&&<FieldRow label="Количество пикселей"><NumberBox label="Количество пикселей" value={c.count} min={1} max={64} on={n=>s.patch(c.id,{count:Math.round(n)},true,'count')}/></FieldRow>}
  {c.address!==undefined&&<FieldRow label={'Адрес I²C · '+hex(c.address)} help="Значение в десятичной системе"><NumberBox label="Адрес I²C" value={c.address} min={1} max={126} on={n=>s.patch(c.id,{address:Math.round(n)},true,'addr')}/></FieldRow>}
  {['logic','digital','pump'].includes(m.driver)&&<FieldRow label="Активный уровень LOW"><Switch label="Активный уровень LOW" value={!!c.activeLow} onChange={activeLow=>s.patch(c.id,{activeLow},true)}/></FieldRow>}
  {isOutput(m)&&<button className="btn full spaced" onClick={()=>s.setPanel('logic')}><Workflow/>Настроить поведение</button>}
  <div className="line-top">
   <div className="row"><h3>Выводы</h3><span className="grow"/><button className="btn small" onClick={()=>s.wirePart(c.id)}><WandSparkles/>Подобрать</button></div>
   <p className="note">{p.mode==='code'?'При смене пина обновите его номер в ручном скетче.':'Номера выводов в сгенерированном скетче обновятся автоматически.'}</p>
   {m.pins.map(pin=>{
    const ref=c.id+':'+pin.id,key=p.wires.map(w=>opposite(w,ref)).find(Boolean)||'',ok=suitable(b,m,pin.mode)
    const options=pin.mode==='channel'?[]:b.rows.flat().filter(x=>pinNum(b,x)!==-1)
    const supplyPin=m.driver==='supply'&&pin.mode==='power'
    const extra=p.parts.filter(other=>other.id!==c.id).flatMap(other=>model(other).pins.filter(t=>pin.mode==='channel'&&t.mode==='analog'||pin.mode==='analog'&&t.mode==='channel'||pin.mode==='power'&&other.type==='supply'&&t.mode==='power').map(t=>other.id+':'+t.id)).filter(k=>k!==key&&(pin.mode==='power'||!p.wires.some(w=>opposite(w,k))))
    if(supplyPin)return <div className="pin-row" key={pin.id}><span><b>{pin.id}</b><small>Питание модулей</small></span><ArrowRight size={14}/><small>{p.wires.filter(w=>opposite(w,ref)).length} соединений · подключите на схеме</small></div>
    return <div className="pin-row" key={pin.id}>
     <span><b>{pin.id}</b><small>{modes[pin.mode]}</small></span><ArrowRight size={14}/>
     <select aria-label={pin.id} value={key} onChange={e=>s.assign(c.id,pin.id,e.target.value.replace(/^b:/,''))}>
      <option value="">Не подключён</option>
      {key&&!isBoard(key)&&<option value={key}>{pointLabel(p,key)}</option>}
      {extra.length>0&&<optgroup label="Модули">{extra.map(k=><option key={k} value={k}>{pointLabel(p,k)}</option>)}</optgroup>}
      <optgroup label="Подходящие выводы">{options.filter(n=>ok.includes(pinNum(b,n))).map(n=><option key={n} value={'b:'+n}>{boardInfo(b,n)}</option>)}</optgroup>
      <optgroup label="Прочие выводы">{options.filter(n=>!ok.includes(pinNum(b,n))).map(n=><option key={n} value={'b:'+n}>{boardInfo(b,n)}</option>)}</optgroup>
     </select>
    </div>
   })}
  </div>
  {warnings.map((w,i)=><p key={i} className={'note '+(w.level==='info'?'':'warn-text')}>{w.text}</p>)}
  {m.warning&&<div className="notice"><Info size={15}/><span>{m.warning}</span></div>}
  {lib&&<button className="btn link full spaced" onClick={()=>{s.hwTab='libraries';s.show('hardware')}}><Box/>{lib} · Библиотеки</button>}
  {p.mode==='code'&&<button className="btn full spaced" onClick={()=>{
   const parts=p.parts.filter(k=>k.id===c.id||['ads','supply','res'].includes(k.type)&&p.wires.some(w=>[w.a.split(':')[0],w.b.split(':')[0]].sort().join() === [k.id,c.id].sort().join()))
   const keep=new Set(['b',...parts.map(i=>i.id)])
   const demo=syncRules({...p,title:c.name,parts,wires:p.wires.filter(w=>keep.has(w.a.split(':')[0])&&keep.has(w.b.split(':')[0])),rules:[],mode:'rules',web:undefined,log:true})
   const code=generate(demo)
   s.ask('Открыть пример для модуля?','В текущую схему будет загружен скетч для «'+c.name+'». Вернуть прежний код можно через Ctrl+Z.','Открыть пример',()=>{s.edit(code);s.setPanel('code')})
  }} disabled={!link.power||['resistor','probe','supply'].includes(m.driver)}><FileCode2/>Скетч для этого модуля</button>}
 </div>
}
import {syncRules} from '../models/generate'
