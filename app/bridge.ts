import type {Board,Project} from './models/schema'
import {boardFor} from './data/boards'
export type BoardTarget={name:string;fqbn:string;chip?:string;variant?:string}
export type Lib={name:string;version:string;description:string}
export type Core={name:string;id:string;version:string}
export type Option={key:string;label:string;values:{id:string;label:string}[]}
export type Inventory={extra?:string[];version:string;cli:string;boards:BoardTarget[];cores:Core[];libs:Lib[];ports:string[]}
export type Result={ok:boolean;log:string;hex?:string;bytes?:string}
export type FileData={name:string;token:string;text:string;kind:string;files?:{name:string;text:string}[]}
const callbacks=new Map<number,{resolve:(r:any)=>void;reject:(e:Error)=>void}>()
const listeners=new Map<string,(data:any)=>void>()
const chromeView=(window as any).chrome?.webview
let id=0
chromeView?.addEventListener('message',({data:reply}:{data:any})=>{
 if(reply.event){listeners.get(reply.event)?.(reply.data);return}
 const fn=callbacks.get(reply.id)
 callbacks.delete(reply.id)
 if(!fn)return
 if(reply.ok)fn.resolve(reply.result)
 else fn.reject(new Error(reply.error))
})
export function call<T=any>(method:string,args:Record<string,unknown>={}):Promise<T>{
 if(!chromeView)return Promise.reject(Error('Откройте PinLab.exe для доступа к этой функции.'))
 return new Promise((resolve,reject)=>{
  callbacks.set(++id,{resolve,reject})
  chromeView.postMessage({id,method,args})
 })
}
export function event<T=any>(name:string,fn:(v:T)=>void){listeners.set(name,fn)}
export const native=!!chromeView
export const targetId=(p:Project)=>p.target||boardFor(p.board).fqbn.split(':').slice(0,3).join(':')
export const targetName=(p:Project)=>p.targetName||boardFor(p.board).name
export const defaultMenu=(p:Project)=>Object.fromEntries((p.target?'':boardFor(p.board).fqbn.split(':')[3]||'').split(',').filter(Boolean).map(s=>s.split('=')))
export const fqbn=(p:Project)=>{
 const values={...defaultMenu(p),...p.options}
 return targetId(p)+(Object.keys(values).length?':'+Object.entries(values).map(([k,v])=>k+'='+v).join(','):'')
}
export const err=(e:unknown)=>e instanceof Error?e.message:String(e)
export async function writeFile(kind:string,name:string,text:string,token?:string){
 return await call<{token:string;name:string;path:string}|null>('save',{kind,name,text,token})
}
export function readPref<T>(name:string,fallback:T):T{
 try{const x=localStorage.getItem('pinlab.'+name);return x?JSON.parse(x):fallback}catch{return fallback}
}
export function savePref(name:string,v:any){
 try{localStorage.setItem('pinlab.'+name,JSON.stringify(v));return true}catch{return false}
}
