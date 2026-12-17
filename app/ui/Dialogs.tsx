import React,{useEffect,useMemo,useState} from 'react'
import {BookOpen,Keyboard,FolderOpen,FolderPlus,FilePenLine,Download,ChevronRight,ChevronDown,X,LibraryBig,Plus,Cpu,
  SlidersHorizontal,SquareCheck,RefreshCw,History,FilePlus2,Settings2,Moon,Sun,Box,Workflow,Power,ArrowRight,ArrowUpRight,Usb,
  CircleHelp,TriangleAlert,SquarePlay,CircuitBoard,Check,ChartLine,Code2,House,Undo2,PanelsTopLeft,Braces,SquareMousePointer,Info} from 'lucide-react'
import {store as s} from '../store'
import {call,savePref,err,native} from '../bridge'
import {BoardDialog,BoardSelect,MiniBoard,SearchBox,HardwareDialog} from './Hardware'
import {Dialog,IconBtn,Switch,FieldRow,NumberBox} from './kit'
import {examples} from '../data/examples'
import {boards,boardFor} from '../data/boards'
import {catalog,byId,customModule} from '../data/catalog'
import {Mini} from '../art/ModuleArt'
import {Builder} from './ModuleBuilder'
import {SketchFiles} from '../editor/SketchFiles'
import {Wiring} from './Wiring'
import {simHeaders} from '../sim/compiler'
const close=()=>s.show(null)
const cancel=<button className="btn" onClick={close}>Отмена</button>
function Examples(){
 const [category,choose]=useState('Все'),[q,setQ]=useState('')
 const match=q.toLowerCase().trim().replace(/[\s-]/g,'')
 const items=examples.filter(e=>(category==='Все'||e.category===category)&&[e.name,e.description,e.category,boardFor(e.board).name,...e.types.map(t=>t+byId[t]?.name)].join(' ').toLowerCase().replace(/[\s-]/g,'').includes(match))
 return <Dialog wide title="Примеры" icon={<BookOpen/>} subtitle="Откройте готовую схему, запустите её и меняйте код или правила.">
  <div className="picker-row filter-row">
   <select aria-label="Тема примера" value={category} onChange={e=>choose(e.target.value)}>{Array.from(new Set(['Все',...examples.map(v=>v.category)])).map(t=><option key={t} value={t}>{t==='Все'?'Все темы · '+examples.length:t}</option>)}</select>
   <SearchBox placeholder="Плата, модуль или название" value={q} change={setQ} focus/>
  </div>
  <div className="scroll dlg-body fixed-body">
   <div className="examples-grid">{items.map(e=><button key={e.id} className="example" onClick={()=>s.openExample(e.id)}>
    <div className="example-art">{e.types.slice(0,4).map((t,i)=><Mini type={t} key={i}/>)}</div>
    <div className="example-info"><div className="row"><span className="tag">{boardFor(e.board).name}</span><span className="grow"/><ArrowUpRight size={16}/></div>
     <b>{e.name}</b><p>{e.description}</p></div>
   </button>)}</div>
   {!items.length&&<div className="empty small-empty">Примеров с такими параметрами нет.<button className="btn" onClick={()=>{choose('Все');setQ('')}}>Сбросить фильтры</button></div>}
  </div>
  <footer className="dlg-foot"><span className="subtle">Текущий проект останется в «Недавних»</span><span className="grow"/><button className="btn" onClick={()=>s.show('new')}><FilePlus2/>Пустой проект</button></footer>
 </Dialog>
}
function ProjectDialog({rename=false}:{rename?:boolean}){
 const [title,setTitle]=useState(rename?s.p.title:'Новый проект')
 const [board,select]=useState(s.prefs.defaultBoard)
 const [mode,setMode]=useState<'rules'|'code'>('rules')
 const b=boardFor(board)
 const ok=()=>{
  if(!title.trim())return
  if(rename){s.change({...s.p,title:title.trim()});close();return}
  s.create(board,title)
  if(mode==='code'){s.recoverCode();s.setPanel('code')}
 }
 return <Dialog narrow title={rename?'Название проекта':'Новый проект'} icon={rename?<FilePenLine/>:<FilePlus2/>} footer={<>{cancel}<button className="btn primary" onClick={ok} disabled={!title.trim()}>{rename?'Применить':'Создать проект'}</button></>}>
  <form className="dlg-body scroll project-form" onSubmit={e=>{e.preventDefault();ok()}}>
   <label>Название<input data-focus required value={title} maxLength={100} onChange={e=>setTitle(e.target.value)}/></label>
   {!rename&&<>
    <label>Плата<BoardSelect value={board} change={select}/></label>
    <div className="actual-board"><MiniBoard b={b}/><div><b>{b.chip}</b><small>{b.note}</small><small>{b.volts} В · {b.analog.length} вход. АЦП</small></div></div>
    <label>Начать с</label>
    <div className="option-pair"><button type="button" className={mode==='rules'?'current':''} onClick={()=>setMode('rules')}><Workflow/>Конструктора</button><button type="button" className={mode==='code'?'current':''} onClick={()=>setMode('code')}><Code2/>Кода C++</button></div>
    <p className="subtle">В одном проекте можно переключаться между схемой, правилами и кодом. Текущий черновик появится в «Недавних».</p>
   </>}
  </form>
 </Dialog>
}
function Recent(){
 return <Dialog title="Недавние проекты" icon={<History/>} subtitle="Локальные копии последних 12 проектов с разными именами." footer={<><button className="plain" onClick={()=>s.open()}><FolderOpen/>Открыть файл</button><span className="grow"/><button className="btn" onClick={close}>Закрыть</button></>}>
  <div className="scroll dlg-body">
   {s.recent.length?<div className="recent">{s.recent.map(({time,p},i)=><button key={i} onClick={()=>{s.setProject(p);s.say('Открыта локальная копия. Сохраните её в файл через Ctrl+S.')}}>
    <MiniBoard b={boardFor(p.board)}/><span><b>{p.title}</b><small>{boardFor(p.board).name} · Модулей {p.parts.length}</small></span><time>{new Date(time).toLocaleString('ru-RU',{dateStyle:'short',timeStyle:'short'})}</time><ChevronRight size={15}/>
   </button>)}</div>:<div className="empty small-empty">Здесь появятся проекты после сохранения или переключения.</div>}
  </div>
 </Dialog>
}
function Custom(){
 const [kind,pick]=useState<Parameters<typeof customModule>[1]>('analog')
 const [name,setName]=useState('Мой датчик'),[unit,setUnit]=useState('%')
 const [min,low]=useState('0'),[max,high]=useState('100')
 const ok=!!name.trim()&&(kind!=='analog'||!!min&&!!max&&Number.isFinite(+min)&&Number.isFinite(+max)&&+min<+max&&+min>=-1000000&&+max<=1000000)
 const make=()=>{
  if(!ok)return
  const m=customModule(name.trim(),kind,unit.trim(),+min,+max)
  s.customs=[m,...s.customs]
  if(!savePref('custom',s.customs))s.say('Библиотека заполнена. Модуль сохранится в проекте.',true)
  close();s.add(m.id,undefined,m)
 }
 return <Dialog narrow title="Свой модуль" icon={<Box/>} subtitle="Один сигнал, набор контактов или датчик I²C." footer={<>{cancel}<button className="btn primary" disabled={!ok} onClick={make}>Добавить на схему</button></>}>
  <form className="dlg-body scroll project-form" onSubmit={e=>{e.preventDefault();make()}}>
   <label>Название<input data-focus value={name} onChange={e=>setName(e.target.value)} maxLength={32}/></label>
   <label>Сигнал<select value={kind} onChange={e=>pick(e.target.value as typeof kind)}>
    <option value="analog">Аналоговый датчик · АЦП</option><option value="logic">Цифровой датчик · 0 / 1</option>
    <option value="digital">Управляемое устройство · вкл / выкл</option><option value="pwm">Регулируемый выход · ШИМ</option>
   </select></label>
   {kind==='analog'&&<div className="row gap">
    <label>Минимум<input type="number" step="any" value={min} onChange={e=>low(e.target.value)}/></label>
    <label>Максимум<input type="number" step="any" value={max} onChange={e=>high(e.target.value)}/></label>
    <label>Единица<input value={unit} maxLength={10} onChange={e=>setUnit(e.target.value)}/></label></div>}
   {kind==='analog'&&!ok&&name.trim()&&<div className="bad">Проверьте диапазон от −1 000 000 до 1 000 000.</div>}
   <button type="button" className="btn full" onClick={()=>s.builder()}><SlidersHorizontal/>Несколько контактов, I²C или файл .pinpart<ChevronRight/></button>
   <p className="subtle">Модуль сохранится в «Моих модулях» и внутри проекта. Для сложного протокола или нелинейного преобразования понадобится код драйвера.</p>
  </form>
 </Dialog>
}
function Settings(){
 const p=s.prefs
 const switches=[['auto','Автоподключение','Подбирать провода при добавлении модуля'],['labels','Подписи и регуляторы','Выводить показания под модулями'],['grid','Сетка схемы','Показывать ориентиры на рабочем поле'],['snapping','Привязка','Перемещать модули с шагом в 10 точек'],['wrap','Перенос длинных строк','В редакторе Arduino C++'],['timestamps','Время сообщений','Показывать в мониторе порта']] as const
 return <Dialog title="Настройки" icon={<Settings2/>} footer={<><button className="plain" onClick={()=>{s.pref('left',254);s.pref('right',514);s.pref('consoleHeight',196);s.maximized=s.consoleMax=s.rightHidden=s.leftHidden=s.minimized=false;s.fit++;s.repaint()}}><PanelsTopLeft/>Сбросить панели</button><span className="grow"/><button className="btn primary" onClick={close}>Готово</button></>}>
  <div className="scroll dlg-body prefs">
   <FieldRow label="Оформление"><div className="lib-mode"><button className={p.theme==='dark'?'selected':''} onClick={()=>s.pref('theme','dark')}><Moon size={14}/>Тёмное</button><button className={p.theme==='light'?'selected':''} onClick={()=>s.pref('theme','light')}><Sun size={14}/>Светлое</button></div></FieldRow>
   <FieldRow label="Плата для новых проектов"><BoardSelect value={p.defaultBoard} change={v=>s.pref('defaultBoard',v)}/></FieldRow>
   <FieldRow label="Размер шрифта в редакторе"><NumberBox value={p.font} on={v=>s.pref('font',Math.round(v))} min={10} max={26} label="Размер шрифта" unit="px"/></FieldRow>
   {switches.map(([key,label,help])=><FieldRow key={key} label={label} help={help}><Switch value={p[key]} label={label} onChange={v=>s.pref(key,v)}/></FieldRow>)}
   <FieldRow label="Инструменты Arduino" help={s.info.cores.length+' пакета · '+s.info.libs.length+' библиотек'}><button className="btn small" onClick={()=>{s.hwTab='libraries';s.show('hardware')}}><LibraryBig/>Открыть</button></FieldRow>
  </div>
 </Dialog>
}
const steps=[
 ['Выберите плату','Создайте проект через меню с названием. Выберите профиль платы и режим «Конструктор». Для первого опыта подойдёт Arduino Nano.'],
 ['Добавьте модули','Нажмите на кнопку и светодиод в каталоге или перетащите их на поле. Автоподключение подберёт свободные контакты. Схему можно передвигать и масштабировать колесом.'],
 ['Задайте логику','На вкладке «Логика» выберите условие для светодиода. Укажите кнопку как источник. Посмотрите результат во вкладке «Код». Ручная правка переключает проект в режим C++.'],
 ['Проверьте поведение','Нажмите F5 и зажмите кнопку на схеме. Датчики меняются ползунками или через «Свойства». Внизу видны вывод Serial, график чисел, уровни сигналов и диагностика.'],
 ['Сохраните работу','Ctrl+S сохранит схему, скетч и настройки в файле .pinlab. В меню проекта доступны исходники, изображение PNG и план подключения. Для реальной платы откройте «Прошить».']
]
const hotkeys=[['Ctrl N / O','Новый проект / открыть'],['Ctrl S / Ctrl Shift S','Сохранить / сохранить как'],['Ctrl Z / Y','Отменить / повторить'],['Ctrl K','Найти модуль'],['F5 / Shift F5','Запуск, пауза / остановка'],['Ctrl F5 / F10','Перезапуск / шаг 100 мс на паузе'],['Ctrl Enter','Проверить для симулятора'],['Ctrl F','Найти в редакторе'],['V / H / W','Выбор, рука, провод'],['Пробел + мышь','Передвинуть схему'],['F','Вписать всё в окно'],['R / Ctrl D','Повернуть / дублировать модуль'],['Delete','Удалить выделенное'],['Esc','Отменить провод или закрыть окно'],['F1','Открыть справку']]
function Help(){
 const [tab,setTab]=useState(0)
 return <Dialog title="Справка PinLab" icon={<CircleHelp/>} subtitle={`Версия ${s.info.version} · ${catalog.length} моделей · ${boards.length} профилей · Примеры (${examples.length})`}
  footer={<><button className="plain" onClick={()=>s.show('examples')}><BookOpen/>Примеры</button><span className="grow"/><button className="btn primary" onClick={close}>К проекту</button></>}>
  <div className="bar dialog-tabs tabs">{['Быстрый старт','Схема','Симулятор','Прошивка','Клавиши'].map((t,i)=><button key={t} className={'tab '+(i===tab?'selected':'')} onClick={()=>setTab(i)}>{t}</button>)}</div>
  <div className="scroll dlg-body help-body" key={tab}>
   {tab===0&&steps.map(([name,text],i)=><div className="step" key={i}><span>{i+1}</span><div><b>{name}</b><p>{text}</p></div></div>)}
   {tab===1&&<>
    <h3>Соединения</h3><p>Нажмите на два контакта по очереди или протяните провод от одного к другому. Нажмите на провод, чтобы увидеть его концы и поменять цвет. Двойной щелчок добавляет точку изгиба. Меню открывается правой кнопкой мыши.</p>
    <h3>Настройка деталей</h3><p>Выберите модуль или нажмите на него в списке «В схеме». В свойствах меняются выводы, начальные значения, цвета и адреса. Положение модулей можно менять мышью. Автоматическая расстановка доступна над схемой.</p>
    <h3>Управление</h3><p>Во время запуска нажимайте кнопки и клавиши мышью. Двигайте регуляторы под датчиками. Для точных значений и дополнительных параметров откройте «Свойства». Звук зуммера выключен при старте. Его можно включить в нижней строке.</p>
    <h3>Свои модули</h3><p>Откройте «Свой модуль». Простой датчик можно описать одним входом. В расширенном конструкторе задайте до восьми линий GPIO или до восьми регистров I²C. Для I²C возьмите адрес, формат и множитель из документации. Если при запуске чипу нужны особые команды, добавьте их в код. Файл .pinpart переносит шаблон между компьютерами.</p>
    <h3>План подключения</h3><p>Меню с названием проекта открывает таблицы проводов и комплектующих. Их можно сохранить в CSV. При смене платы контакты подбираются заново. Свой код с номерами GPIO обновите вручную.</p>
    <h3>Сигналы</h3><p>Проверка отмечает занятые выводы, питание, конфликты адресов и отсутствующие подключения. Форма платы и расположение выводов у части профилей условны. Сверяйте контакты с документацией своей ревизии.</p>
   </>}
   {tab===2&&<>
    <h3>Быстрый режим</h3><p>Clang компилирует C++ локально. Скетч выполняется в WebAssembly с моделями функций Arduino. Модели имитируют ввод, вывод, показания датчиков и работу части драйверов. Время, напряжения и механика приближённые. Аналоговые цепи поддерживаются частично.</p>
    <p>Wi-Fi и HTTP работают внутри симулятора. Вкладка HTTP позволяет обратиться к виртуальному серверу. Реальные радиосигналы, произвольные сетевые библиотеки, тайминги шин, токи, нагрев и повреждения схемы не воспроизводятся.</p>
    <h3>Показания и графики</h3><p>Откройте свойства датчика. Вместо ручного значения выберите волну, импульсы, случайные числа или запись CSV. Подойдёт таблица со столбцами «Время, мс» и «Свет». Отдельно можно взять сигнал с графика или из COM. Для графика выберите «Симулятор» для чисел из Serial, «Пины · В» для уровней на контактах или «COM» для подключённой платы. У кнопки паузы на графике свой стоп-кадр. Для ШИМ отображается усреднённое напряжение. Короткие импульсы между кадрами могут пропадать.</p>
    <h3>Файлы программы</h3><p>Знак «+» у sketch.ino добавляет .h, .hpp, .cpp и дополнительные .ino. Пример «Скетч из трёх файлов» показывает их совместную работу. Ctrl+O открывает проект, один скетч, набор исходников в одной папке или их ZIP. Экспорт нескольких вкладок создаёт ZIP с папкой PinLabSketch.</p>
    <h3>ATmega328P</h3><p>На Nano и Uno для совместимой схемы выберите HEX в меню рядом с кнопкой запуска. Arduino CLI соберёт прошивку, а AVR8js исполнит инструкции. Для сложных внешних устройств используйте быстрый режим.</p>
    <details className="opt-box"><summary>Заголовки с поддержкой отдельных функций<ChevronDown size={16}/></summary><div className="tags">{[...simHeaders].filter(Boolean).sort().map(v=><code key={v}>{v}</code>)}</div></details>
    <p>Если нужной функции нет, проверьте скетч командой «Прошить → Собрать» с настоящими библиотеками платы. Установка библиотеки для прошивки не расширяет модели симулятора.</p>
   </>}
   {tab===3&&<>
    <h3>Подготовка</h3><p>Откройте «Прошить». В разделе «Пакеты плат» установите подходящую платформу. В «Библиотеках» проверьте зависимости скетча. Для установки нужен интернет. Пакеты хранятся отдельно в %LOCALAPPDATA%\PinLab.</p>
    <h3>Плата и порт</h3><p>Выберите точную модель и параметры вашей платы. Сначала нажмите «Собрать» и проверьте журнал. Затем подключите плату по USB, обновите список портов и выберите нужный COM-порт. Подтверждение записи заменит текущую прошивку.</p>
    <h3>Готовые файлы</h3><p>Кнопка «Прошивка ZIP» собирает и сохраняет файлы прошивки, модель платы и контрольные суммы. Для сборки USB-порт не требуется. Архив прошивки отличается от архива исходников.</p>
    <h3>Веб-панель ESP</h3><p>В «Логике» включите локальную панель для совместимой ESP. Удалённый выход получает кнопку на вкладке HTTP. После прошивки подключитесь с телефона к созданной платой сети и откройте адрес из Serial. Пароль хранится в проекте, скетче и прошивке. Перед передачей файлов замените его. Управление доступно участникам этой сети.</p>
    <h3>Перед подключением</h3><p>Сверьте схему с документацией конкретной платы и модулей. Проверьте уровни сигналов, пределы тока, питание, резисторы и драйверы нагрузки. Симулятор не проверяет все электрические параметры.</p>
    <h3>Данные с устройства</h3><p>Для чтения данных откройте вкладку COM. Скорость должна совпадать с Serial.begin в скетче. Закройте порт в других приложениях перед подключением.</p>
   </>}
   {tab===4&&hotkeys.map(([keys,label])=><div key={keys} className="fieldrow">{label}<kbd>{keys}</kbd></div>)}
  </div>
 </Dialog>
}
export function Dialogs(){
 switch(s.modal){
  case 'files':return <SketchFiles/>
  case 'builder':return <Builder/>
  case 'wiring':return <Wiring/>
  case 'boards':return <BoardDialog/>
  case 'examples':return <Examples/>
  case 'hardware':return <HardwareDialog/>
  case 'settings':return <Settings/>
  case 'help':case 'guide':return <Help/>
  case 'name':return <ProjectDialog rename/>
  case 'new':return <ProjectDialog/>
  case 'recent':return <Recent/>
  case 'custom':return <Custom/>
  case 'confirm':{
   const i=s.intent!
   return <Dialog narrow title={i.title} icon={<TriangleAlert/>} footer={<>{cancel}<button className="btn primary" onClick={()=>{close();i.action()}}>{i.accept}</button></>}>
    <p className="confirm-text">{i.text}</p>
   </Dialog>
  }
  default:return null
 }
}
