import React,{useEffect,useLayoutEffect,useRef,useState} from 'react'
import {EditorState,Compartment,Transaction} from '@codemirror/state'
import {EditorView,keymap,drawSelection,highlightActiveLine,highlightActiveLineGutter,lineNumbers,rectangularSelection,highlightSpecialChars,dropCursor} from '@codemirror/view'
import {bracketMatching,syntaxHighlighting,defaultHighlightStyle,HighlightStyle,indentUnit,indentOnInput,foldGutter,foldKeymap} from '@codemirror/language'
import {cpp} from '@codemirror/lang-cpp'
import {highlightSelectionMatches,searchKeymap,openSearchPanel} from '@codemirror/search'
import {autocompletion,completionKeymap,closeBrackets,closeBracketsKeymap,snippetCompletion,Completion,CompletionContext,acceptCompletion,closeCompletion} from '@codemirror/autocomplete'
import {setDiagnostics,Diagnostic} from '@codemirror/lint'
import {defaultKeymap,indentWithTab,indentSelection} from '@codemirror/commands'
import {tags as t} from '@lezer/highlight'
import {FileCode2,Plus,Check,Copy,Search,WrapText,Maximize2,Minimize2,Ellipsis,Download,Code2,Braces,SquareCheck,ChevronDown,FileDown,Files,TextCursorInput,Sparkles,ExternalLink} from 'lucide-react'
import {store as s} from '../store'
import {Busy,IconBtn,Drop,Menu} from '../ui/kit'
const highlight=HighlightStyle.define([
 {tag:[t.keyword,t.controlKeyword,t.modifier,t.operatorKeyword],color:'var(--syntax-purple)'},
 {tag:[t.typeName,t.standard(t.typeName),t.className,t.definition(t.typeName)],color:'var(--syntax-blue)'},
 {tag:[t.number,t.bool,t.atom,t.null,t.constant(t.name)],color:'var(--syntax-orange)'},
 {tag:[t.string,t.special(t.string),t.character,t.regexp],color:'var(--syntax-green)'},
 {tag:[t.function(t.variableName),t.function(t.propertyName),t.labelName],color:'var(--syntax-yellow)'},
 {tag:[t.lineComment,t.blockComment,t.comment],color:'var(--syntax-comment)',fontStyle:'italic'},
 {tag:[t.meta,t.processingInstruction,t.macroName],color:'var(--syntax-purple)'},
 {tag:[t.operator,t.bracket,t.punctuation],color:'var(--syntax-sign)'},
 {tag:t.invalid,color:'var(--bad)'}
])
const uiTheme=EditorView.theme({
 '&':{height:'100%',fontSize:'var(--code-size)',color:'var(--code-text)',backgroundColor:'var(--editor)'},
 '&.cm-focused':{outline:'none'},'.cm-scroller':{fontFamily:'var(--mono)',lineHeight:'1.66',overflow:'auto'},
 '.cm-content':{padding:'14px 0 90px',caretColor:'var(--accent)'},'.cm-line':{padding:'0 14px 0 9px'},
 '.cm-gutters':{backgroundColor:'var(--editor)',border:'none',color:'var(--gutter)'},
 '.cm-lineNumbers .cm-gutterElement':{padding:'0 7px 0 13px',minWidth:'34px'},
 '.cm-foldGutter':{width:'12px'},'.cm-foldGutter .cm-gutterElement':{padding:'0',color:'var(--gutter)'},
 '.cm-activeLine':{backgroundColor:'var(--line)'},'.cm-activeLineGutter':{backgroundColor:'var(--line)',color:'var(--muted)'},
 '&.cm-focused .cm-selectionBackground, .cm-selectionBackground, .cm-content ::selection':{backgroundColor:'var(--selection) !important'},
 '.cm-selectionMatch':{backgroundColor:'var(--selection)'},'.cm-matchingBracket':{color:'var(--accent)',background:'var(--tint)'},
 '.cm-cursor':{borderLeftColor:'var(--accent)'},'.cm-placeholder':{color:'var(--muted)'},
 '.cm-tooltip,.cm-panels':{border:'1px solid var(--border)',background:'var(--raised)',color:'var(--text)',fontFamily:'var(--font)',fontSize:'13px'},
 '.cm-tooltip-autocomplete > ul > li[aria-selected]':{background:'var(--tint)',color:'var(--accent)'},
 '.cm-completionDetail':{color:'var(--muted)',fontSize:'11px'},'.cm-search input':{color:'var(--text)',background:'var(--base)',border:'1px solid var(--border)'},
 '.cm-search .cm-button':{background:'var(--panel)',border:'1px solid var(--border)',color:'var(--text)',fontSize:'12px'},
 '.cm-panel.cm-search label':{fontSize:'12px'},'.cm-panel.cm-search button[name=close]':{color:'var(--text)'}
})
const snippets:[string,string,string][]=[
 ['pinMode','pinMode(${pin}, ${OUTPUT});','Назначить режим пина'],
 ['digitalWrite','digitalWrite(${pin}, ${HIGH});','Записать HIGH или LOW'],
 ['digitalRead','digitalRead(${pin})','Прочитать уровень'],
 ['analogRead','analogRead(${A0})','Прочитать АЦП'],
 ['analogWrite','analogWrite(${pin}, ${128});','ШИМ от 0 до 255'],
 ['Serial.begin','Serial.begin(${115200});','Открыть порт'],
 ['Serial.println','Serial.println(${value});','Вывести строку'],
 ['Serial.print','Serial.print(${value});','Вывести значение'],
 ['Serial.available','Serial.available()','Байты в буфере'],
 ['Serial.read','Serial.read()','Получить байт'],
 ['delay','delay(${1000});','Пауза в миллисекундах'],
 ['delayMicroseconds','delayMicroseconds(${10});','Пауза в микросекундах'],
 ['millis','millis()','Миллисекунды от старта'],
 ['micros','micros()','Микросекунды от старта'],
 ['tone','tone(${pin}, ${440}, ${250});','Сгенерировать звук'],
 ['noTone','noTone(${pin});','Выключить звук'],
 ['map','map(${value}, ${0}, ${1023}, ${0}, ${255})','Преобразовать диапазон'],
 ['constrain','constrain(${value}, ${0}, ${255})','Ограничить значение'],
 ['pulseIn','pulseIn(${pin}, HIGH, 30000UL)','Измерить импульс'],
 ['for','for (int i = 0; i < ${10}; i++) {\n\t${}\n}','Цикл со счётчиком'],
 ['if','if (${condition}) {\n\t${}\n}','Условие'],
 ['timer','static unsigned long start = 0;\nif (millis() - start >= ${1000}) {\n\tstart = millis();\n\t${}\n}','Таймер без delay'],
 ['setup','void setup() {\n\t${}\n}','Настройка при старте'],
 ['loop','void loop() {\n\t${}\n}','Основной цикл']
]
const base:Completion[]=[...snippets.map(([label,txt,detail])=>snippetCompletion(txt,{label,detail,type:'function'})),
 ...'int unsigned long byte float double bool char String void const static HIGH LOW INPUT OUTPUT INPUT_PULLUP INPUT_PULLDOWN LED_BUILTIN true false return switch case while break else'.split(' ').map(label=>({label,type:'keyword'}))]
function suggest(cx:CompletionContext){
 const term=cx.matchBefore(/[a-zA-Z_][\w.]*/)
 if(!term&&!cx.explicit||term&&term.text.length<2&&!cx.explicit)return null
 const vars=Array.from(new Set(Array.from(cx.state.doc.toString().matchAll(/\b(?:int|byte|float|double|long|String|bool|char|void|uint\d+_t)\s+([A-Za-z_]\w*)/g),m=>m[1])))
 return {from:term?.from??cx.pos,options:[...base,...Object.keys(s.board.aliases).map(label=>({label,type:'constant',detail:'Вывод платы'})),...vars.map(label=>({label,type:'variable'}))],validFor:/^[\w.]*$/}
}
const phrases:Record<string,string>={'Find':'Найти','Replace':'Заменить','next':'Далее','previous':'Назад','all':'Все','replace':'Заменить','replace all':'Заменить всё','match case':'Регистр','regexp':'Регулярное выражение','by word':'Целое слово','Go to line':'К строке','No diagnostics':'Нет ошибок','close':'Закрыть'}
export function Code(){
 const mount=useRef<HTMLDivElement>(null),view=useRef<EditorView|undefined>(undefined),wrap=useRef(new Compartment()),persist=useRef(false)
 const [cursor,setCursor]=useState('1:1')
 const scrolls=useRef(new Map<string,{pos:number;top:number}>())
 const tabs=useRef<HTMLDivElement>(null)
 useLayoutEffect(()=>{scrolls.current.clear()},[s.viewEpoch])
 useLayoutEffect(()=>{
  if(!mount.current)return
  const on=EditorView.updateListener.of(v=>{
   if(v.docChanged&&!persist.current)s.edit(v.state.doc.toString())
   if(v.docChanged||v.selectionSet){
    const pos=v.state.selection.main.head,line=v.state.doc.lineAt(pos)
    setCursor(`${line.number}:${pos-line.from+1}`)
   }
  })
  const instance=new EditorView({
   parent:mount.current,
   state:EditorState.create({doc:s.document,extensions:[
    lineNumbers(),highlightActiveLineGutter(),highlightSpecialChars(),foldGutter({openText:'⌄',closedText:'›'}),drawSelection(),dropCursor(),EditorState.allowMultipleSelections.of(true),
    indentUnit.of('  '),indentOnInput(),bracketMatching(),closeBrackets(),rectangularSelection(),highlightActiveLine(),highlightSelectionMatches(),
    syntaxHighlighting(highlight),cpp(),uiTheme,EditorState.phrases.of(phrases),
    wrap.current.of(s.prefs.wrap?EditorView.lineWrapping:[]),
    autocompletion({override:[suggest],activateOnTyping:true,defaultKeymap:true}),
    keymap.of([{key:'Tab',run:acceptCompletion},indentWithTab,...closeBracketsKeymap,...defaultKeymap,...searchKeymap,...foldKeymap,...completionKeymap]),
    EditorView.contentAttributes.of({'aria-label':'Редактор скетча Arduino',spellcheck:'false'}),on
   ]})
  })
  view.current=instance
  const name=s.tabName,previous=scrolls.current.get(name)
  setCursor('1:1')
  if(previous){
   instance.dispatch({selection:{anchor:Math.min(instance.state.doc.length,previous.pos)}})
   instance.scrollDOM.scrollTop=previous.top
  }
  tabs.current?.querySelector('[aria-selected=true]')?.scrollIntoView({block:'nearest',inline:'nearest'})
  return ()=>{scrolls.current.set(name,{pos:instance.state.selection.main.head,top:instance.scrollDOM.scrollTop});instance.destroy();view.current=undefined}
 },[s.viewEpoch,s.tabName])
 useLayoutEffect(()=>{
  const v=view.current
  if(v&&v.state.doc.toString()!==s.document){
   persist.current=true
   const old=v.state.doc.toString()
   let a=0,z=0;while(a<old.length&&a<s.document.length&&old[a]===s.document[a])a++
   while(z<old.length-a&&z<s.document.length-a&&old[old.length-z-1]===s.document[s.document.length-z-1])z++
   v.dispatch({changes:{from:a,to:old.length-z,insert:s.document.slice(a,s.document.length-z)},annotations:Transaction.addToHistory.of(false)})
   persist.current=false
  }
 },[s.document])
 useEffect(()=>{view.current?.dispatch({effects:wrap.current.reconfigure(s.prefs.wrap?EditorView.lineWrapping:[])})},[s.prefs.wrap])
 useEffect(()=>{
  const v=view.current
  if(!v||s.panel!=='code')return
  requestAnimationFrame(()=>v.requestMeasure())
  if(s.focusCode){
   const line=v.state.doc.line(Math.min(v.state.doc.lines,Math.max(1,s.focusCode.line)))
   v.dispatch({selection:{anchor:line.from,head:line.to},scrollIntoView:true});v.focus();s.focusCode=undefined
  }
 },[s.panel,s.focusCode,s.maximized,s.prefs.font])
 useEffect(()=>{
  const v=view.current;if(!v)return
  const items:Diagnostic[]=s.sim.faults.filter(f=>(f.file||'')===s.tabName&&f.line&&f.line<=v.state.doc.lines).map(f=>{
   const line=v.state.doc.line(f.line!);return {from:line.from,to:line.to,severity:f.level,message:f.text}
  })
  v.dispatch(setDiagnostics(v.state,items))
 },[s.sim.faults,s.tabName,s.viewEpoch])
 const indent=()=>{
  const v=view.current;if(!v)return
  const pos=v.state.selection.main.head
  v.dispatch({selection:{anchor:0,head:v.state.doc.length}});indentSelection(v);v.dispatch({selection:{anchor:Math.min(pos,v.state.doc.length)}});v.focus()
 }
 return <div className="code-pane" hidden={s.panel!=='code'}>
  <div className="file-bar">
   <button className="file-open" title="Файлы скетча" onClick={()=>s.show('files')}><FileCode2 size={16}/><span>{s.tabName||'sketch.ino'}</span>{s.dirty&&<i className="unsaved" title="Изменения в локальном черновике"/>}</button>
   <IconBtn className="add-source" tip="Добавить файл в скетч" onClick={()=>s.show('files')}><Plus/></IconBtn>
   {s.p.mode==='rules'&&<button className="generated" title="Первое изменение вручную переключит редактор в режим кода" onClick={()=>s.setPanel('logic')}><Sparkles size={12}/>Из правил</button>}
   <span className="grow"/>
   <IconBtn tip="Проверить для симулятора (Ctrl+Enter)" disabled={s.checking||s.sim.phase==='building'} onClick={()=>s.verify()}>{s.checking?<Busy/>:<Check/>}</IconBtn>
   <IconBtn tip="Поиск по коду (Ctrl+F)" onClick={()=>view.current&&openSearchPanel(view.current)}><Search/></IconBtn>
   <IconBtn tip="Перенос строк" active={s.prefs.wrap} onClick={()=>s.pref('wrap',!s.prefs.wrap)}><WrapText/></IconBtn>
   <Drop button="icon" align="right" tip="Действия со скетчем" trigger={<Ellipsis/>}>
    <Menu action={async()=>{try{await navigator.clipboard.writeText(s.document);s.say('Скетч скопирован.')}catch{s.say('Выделите код и нажмите Ctrl+C.',true)}}}><Copy/>Скопировать код</Menu>
    <Menu action={()=>s.show('files')}><Files/>Файлы скетча</Menu>
    <Menu action={indent}><Braces/>Выровнять отступы</Menu>
    <Menu action={()=>s.exportCode()}><Download/>{s.tabs?.length?'Экспортировать .zip':'Экспортировать .ino'}</Menu>
    <Menu action={()=>s.hardware('compile')} disabled={!!s.busy}><SquareCheck/>Собрать для платы</Menu>
    <hr/><Menu action={()=>s.show('settings')}><TextCursorInput/>Настроить редактор</Menu>
   </Drop>
  </div>
  {!!s.tabs?.length&&<div className="source-tabs" ref={tabs} role="tablist" aria-label="Исходники" onWheel={e=>{if(tabs.current)tabs.current.scrollLeft+=e.deltaY}}>
   {['',...s.tabs.map(f=>f.name)].map(n=><button key={n} role="tab" aria-selected={n===s.tabName} onClick={()=>s.chooseTab(n)}>{n||'sketch.ino'}</button>)}
  </div>}
  <div className="editor-host" ref={mount} style={{'--code-size':s.prefs.font+'px'} as React.CSSProperties}/>
  <div className="editor-foot"><span>Arduino C++</span><span className="grow"/><span>UTF-8</span><span>Стр {cursor.split(':')[0]}, столбец {cursor.split(':')[1]}</span></div>
 </div>
}
