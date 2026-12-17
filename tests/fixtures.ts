import {catalog,makePart} from '../app/data/catalog'
import {boards,boardFor} from '../app/data/boards'
import {analyze,rewireAll} from '../app/models/net'
import {generate,syncRules,sketch} from '../app/models/generate'
import type {Project} from '../app/models/schema'
export {catalog,boards,boardFor,analyze,generate,sketch}
export function fixture(ids:string[],board='esp32'){
 const p:Project={board,title:'Проверка',parts:ids.map((k,i)=>makePart(k,i*160,40)),wires:[],rules:[],version:1,mode:'rules',code:'',interval:100,log:true,origin:{x:0,y:0}}
 return syncRules(rewireAll(p))
}
export {examples,example} from '../app/data/examples'
export {parseProject,setup,empty,addPart,assignPin,changeBoard,deleteItem} from '../app/models/project'
export {registerModule,gpioModule,customModule,model,makePart} from '../app/data/catalog'
export {wire,autoConnect,rewireAll,connect} from '../app/models/net'
export {csv,assembly} from '../app/models/wiring'
export {sampleSignal,traceSpec,decodeCSV,parseSignals} from '../app/models/waves'
