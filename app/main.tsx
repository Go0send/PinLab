import React,{useEffect,useLayoutEffect,useRef,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {ClipboardList,FilePlus2,FolderOpen,Save,SaveAll,History,ChevronDown,Undo2,Redo2,Download,FilePenLine,ImageDown,
  Cpu,Play,Square,Pause,StepForward,RotateCcw,BookOpen,Settings2,CircleHelp,Volume2,VolumeX,Usb,
  CheckCheck,TriangleAlert,SquareCheck,BookOpenText,Microchip,Gauge,Settings,Blocks,Clock3,Power,Check,
  CircleAlert,X,Command,Component,Activity,Info,CircleCheck,PanelLeft,FileCode2,FolderKanban} from 'lucide-react'
import {store as s,useStudio} from './store'
import {useFrame,avrSupported} from './session'
import {call,targetName,native} from './bridge'
import {clamp} from './models/schema'
import {Library} from './ui/Library'
import {Workspace} from './ui/Workspace'
import {RightPane} from './ui/Inspector'
import {Console,timeText} from './ui/Console'
import {Dialogs} from './ui/Dialogs'
import {IconBtn,Drop,Menu,Busy} from './ui/kit'
import './style.css'

function ProjectMenu(){
 return <Drop button="project-button" trigger={<><span>{s.p.title}</span><ChevronDown size={15}/></>} tip="Проект и файлы">
  <Menu keys="Ctrl N" action={()=>s.show('new')}><FilePlus2/>Новый проект</Menu>
  <Menu keys="Ctrl O" action={()=>s.open()}><FolderOpen/>Открыть файл…</Menu>
  <Menu action={()=>s.show('recent')}><History/>Недавние проекты</Menu>
  <Menu action={()=>s.show('examples')}><BookOpen/>Примеры</Menu>
  <hr/>
  <Menu action={()=>s.show('name')}><FilePenLine/>Переименовать</Menu>
  <Menu keys="Ctrl S" action={()=>s.save()}><Save/>Сохранить</Menu>
  <Menu keys="Ctrl ⇧ S" action={()=>s.save(true)}><SaveAll/>Сохранить как…</Menu>
  <hr/>
  <Menu action={()=>s.show('wiring')}><ClipboardList/>План подключения</Menu>
  <Menu action={()=>s.exportCode()}><FileCode2/>{s.tabs?.length?'Экспорт скетча .zip':'Экспорт скетча .ino'}</Menu>
  <Menu action={()=>s.exported()}><ImageDown/>Сохранить схему .png</Menu>
 </Drop>
}
function Transport(){
 const {phase,sound,changed,active,mode}=s.sim
 const building=phase==='building',paused=phase==='paused',running=phase==='running'
 const label=building?'Сборка…':changed?'Перезапустить':paused?'Продолжить':running?'Пауза':'Запустить'
 const available=avrSupported(s.p)
 const choose=(v:'avr'|'wasm')=>{if(mode===v)return;s.sim.finish(false);s.sim.mode=v;s.repaint();s.say(v==='avr'?'Выбран режим ATmega328P. Нажмите «Запустить».':'Выбрана быстрая симуляция.')}
 return <div className="transport">
  <div className={'run-split '+(running&&!changed?'on':'')}>
   <button className="run" disabled={building} onClick={()=>s.play()} title={label+' симуляцию (F5)'}>{building?<Busy/>:changed?<RotateCcw/>:running?<Pause fill="currentColor"/>:<Play fill="currentColor"/>}<span>{label}</span></button>
   <Drop button="run-more" align="right" trigger={<ChevronDown size={15}/>} tip="Режим симуляции">
    <div className="small-cap">Симулятор</div>
    <Menu action={()=>choose('wasm')} active={mode==='wasm'}><Activity/>Быстрый · C++</Menu>
    <Menu action={()=>choose('avr')} active={mode==='avr'} disabled={!available}><Microchip/>ATmega328P · HEX</Menu>
    <p className="menu-note">{available?'В режиме HEX прошивка собирается для настоящего микроконтроллера. Нужен пакет Arduino AVR.':'Режим HEX доступен для классической Nano и Uno с совместимыми модулями.'}</p>
    <hr/>
    <Menu action={()=>s.run()} disabled={building} keys="Ctrl F5"><RotateCcw/>Начать заново</Menu>
    <Menu action={()=>s.sim.step()} keys="F10" disabled={!paused}><StepForward/>Шаг 100 мс</Menu>
    <Menu action={()=>s.sim.setSound(!sound)} active={sound}>{sound?<Volume2/>:<VolumeX/>}Звук зуммера</Menu>
   </Drop>
  </div>
  <IconBtn className="stop" tip="Остановить симуляцию (Shift+F5)" disabled={!active} onClick={()=>s.sim.finish()}><Square size={15} fill="currentColor"/></IconBtn>
  {paused&&<IconBtn className="step-btn" tip="Шаг 100 мс (F10)" onClick={()=>s.sim.step()}><StepForward/></IconBtn>}
 </div>
}
function TopBar(){
 return <header className="top">
  <button className="brand" onClick={()=>s.show('help')} title="PinLab · Быстрый старт"><img src="icon.svg" draggable="false"/><span>Pin<span>Lab</span></span></button>
  <span className="divider"/>
  <ProjectMenu/>
  <div className="row shortcuts">
   <IconBtn tip="Сохранить проект (Ctrl+S)" onClick={()=>s.save()}><Save/></IconBtn>
   <span className="divider"/>
   <IconBtn tip="Отменить (Ctrl+Z)" onClick={()=>s.undo()} disabled={!s.canUndo}><Undo2/></IconBtn>
   <IconBtn tip="Повторить (Ctrl+Y)" onClick={()=>s.undo(true)} disabled={!s.canRedo}><Redo2/></IconBtn>
  </div>
  <button className="examples-trigger plain" title="Открыть примеры" onClick={()=>s.show('examples')}><BookOpen/><span>Примеры</span></button>
  <span className="grow"/>
  <button className="btn board-choice" title={'Выбрать плату · '+s.board.name} onClick={()=>s.show('boards')}><Cpu/><span>{s.board.name}</span><ChevronDown size={14}/></button>
  <Transport/>
  <button className="btn hardware-btn" title="Плата, порт и прошивка" onClick={()=>{s.hwTab='board';s.show('hardware')}}>{s.busy?<Busy/>:<Usb/>}<span>{s.busy?'Сборка…':'Прошить'}</span></button>
  <span className="divider"/>
  <IconBtn tip="Настройки" onClick={()=>s.show('settings')}><Settings/></IconBtn>
  <IconBtn tip="Справка (F1)" onClick={()=>s.show('help')}><CircleHelp/></IconBtn>
 </header>
}
function Clock(){
 const r=useFrame(s.sim)
 return <span className="time" title={'Время симуляции · '+r.loops+' циклов loop()'}><Clock3 size={13}/>{timeText(r.time)}</span>
}
function Status(){
 const problems=s.problems.filter(a=>a.level!=='info'),errors=problems.filter(a=>a.level==='error')
 const {phase,mode,speed,sound}=s.sim
 return <footer className="status">
  <button title="Монитор симулятора" className={'phase '+phase} onClick={()=>s.tab('monitor')}><i/>{{idle:'Готово',running:mode==='avr'?'ATmega328P':'Симуляция',building:'Компиляция',paused:'Пауза'}[phase]}</button>
  <Clock/>
  <Drop button="speed" align="left" side="top" tip="Скорость симуляции" trigger={<><Gauge size={14}/>{speed}×<ChevronDown size={12}/></>}>
   <div className="small-cap">Скорость</div>
   {[0.1,0.25,0.5,1,2,4,8].map(n=><Menu action={()=>s.sim.setSpeed(n)} key={n} active={speed===n}>{n}×{n===1?' · Обычная':''}</Menu>)}
  </Drop>
  <button onClick={()=>s.sim.setSound(!sound)} aria-label="Звук" title={sound?'Выключить звук':'Включить звук'}>{sound?<Volume2 size={15}/>:<VolumeX size={15}/>}</button>
  <span className="divider"/>
  <button title="Диагностика" className={errors.length?'bad':problems.length?'yellow':''} onClick={()=>s.tab('issues')}>{problems.length?<><TriangleAlert size={14}/>Замечания · {problems.length}</>:<><CircleCheck size={14}/>Нет ошибок</>}</button>
  <span className="grow"/>
  <button className="draft" onClick={()=>s.save()} title={s.file?.name||'Сохранить проект в отдельный файл'}>{s.file&&!s.dirty?<><CheckCheck size={14}/>{s.file.name}</>:<><Save size={13}/>Локальный черновик</>}</button>
  <span className="divider"/>
  <button onClick={()=>{s.hwTab='board';s.show('hardware')}} title="Целевая плата для загрузки"><Cpu size={13}/><span className="ellipsis">{targetName(s.p)}</span></button>
  <button onClick={()=>s.tab('device')} title="Монитор физического порта"><Usb size={14}/>{s.connected||s.port||'Порт не выбран'}</button>
 </footer>
}
function Grip({which}:{which:'left'|'right'|'consoleHeight'}){
 const isSide=which!=='consoleHeight'
 const start=(e:React.PointerEvent)=>{
  e.preventDefault()
  const el=document.querySelector<HTMLElement>({left:'.library',right:'.rightpane',consoleHeight:'.console'}[which])!
  const startPos=isSide?e.clientX:e.clientY,old=isSide?el.offsetWidth:el.offsetHeight
  const factor=which==='left'?1:-1
  const min={left:197,right:325,consoleHeight:112}[which],max={left:415,right:window.innerWidth*.55,consoleHeight:window.innerHeight*.61}[which]
  document.body.style.cursor=isSide?'col-resize':'row-resize'
  const move=(v:PointerEvent)=>{
   if(!isSide){s.consoleMax=false;s.minimized=false}
   s.prefs[which]=clamp(old+((isSide?v.clientX:v.clientY)-startPos)*factor,min,max);s.repaint()
  }
  const done=()=>{s.pref(which,s.prefs[which]);document.body.style.cursor='';removeEventListener('pointermove',move);removeEventListener('pointerup',done);removeEventListener('blur',done)}
  addEventListener('pointermove',move);addEventListener('pointerup',done);addEventListener('blur',done)
 }
 return <div className={'grip grip-'+which} onPointerDown={start} onDoubleClick={()=>s.pref(which,{left:254,right:514,consoleHeight:196}[which])}/>
}
function Toast(){
 const t=s.toast
 if(!t)return null
 const close=()=>{s.toast=undefined;s.repaint()}
 return <div className={'toast '+(t.bad?'error':'')} role="status">{t.bad?<CircleAlert/>:<Info/>}<span>{t.text}</span>{t.action&&<button className="link" onClick={()=>{close();t.action?.()}}>{t.label}</button>}<IconBtn tip="Скрыть сообщение" onClick={close}><X/></IconBtn></div>
}
function shortcut(e:KeyboardEvent){
 if(s.modal||e.defaultPrevented)return
 const typing=(e.target as Element)?.closest('input,textarea,select,[contenteditable=true]')
 const code=(e.target as Element)?.closest('.cm-content')
 const ctrl=e.ctrlKey||e.metaKey
 let action:(()=>void)|undefined
 if(ctrl){
  if(e.code==='KeyS')action=()=>s.save(e.shiftKey)
  if(e.code==='KeyN')action=()=>s.show('new')
  if(e.code==='KeyO')action=()=>s.open()
  if(e.code==='Enter')action=()=>s.verify()
  if(!typing||code){
   if(e.code==='KeyZ')action=()=>s.undo(e.shiftKey)
   if(e.code==='KeyY')action=()=>s.undo(true)
  }
  if(e.code==='KeyD'&&!typing)action=()=>s.duplicate()
 }else if(!typing&&!e.altKey){
  if(e.code==='Delete')action=()=>s.remove()
  if(e.code==='KeyR')action=()=>s.rotate()
  if(['KeyV','KeyH','KeyW'].includes(e.code))action=()=>{s.tool=e.code==='KeyV'?'move':e.code==='KeyH'?'hand':'wire';s.from='';s.repaint()}
 }
 if(e.key==='F5')action=()=>e.shiftKey?s.sim.finish():ctrl?s.run():s.play()
 if(e.key==='F10')action=()=>s.sim.step()
 if(e.key==='F1')action=()=>s.show('help')
 if(action){e.preventDefault();e.stopPropagation();if(!e.repeat||['KeyZ','KeyY','F10'].includes(e.code))action()}
}
function App(){
 const state=useStudio()
 useEffect(()=>{s.init();addEventListener('keydown',shortcut,true);return ()=>removeEventListener('keydown',shortcut,true)},[])
 const p=state.prefs
 useLayoutEffect(()=>{document.documentElement.dataset.theme=p.theme;if(native)call('theme',{theme:p.theme}).catch(()=>{})},[p.theme])
 const left=s.leftHidden||s.maximized
 const right=s.rightHidden&&!s.maximized
 const classes='desktop'+(left?' no-lib':'')+(right?' no-right':'')+(s.maximized?' fullscreen-editor':'')+(s.minimized?' collapsed':'')+(s.consoleMax?' big-console':'')+(p.left!==254?' custom-left':'')+(p.right!==514?' custom-right':'')+(p.consoleHeight!==196?' custom-height':'')
 return <div className={classes} style={{'--left':p.left+'px','--right':p.right+'px','--bottom':p.consoleHeight+'px'} as React.CSSProperties}>
  <TopBar/>
  <main>
   <Library/><Grip which="left"/>
   <Workspace/><Grip which="right"/>
   <RightPane/>
   <Console/><Grip which="consoleHeight"/>
  </main>
  <Status/>
  <Dialogs key={s.modal}/>
  <Toast/>
 </div>
}
createRoot(document.getElementById('root')!).render(<App/>)
