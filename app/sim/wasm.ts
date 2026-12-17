import {Circuit} from './circuit'
export type VM={init:()=>Promise<void>;setup:()=>Promise<void>;loop:()=>Promise<void>}
type API=typeof WebAssembly & {Suspending:new(fn:(...args:any[])=>Promise<any>)=>Function;promising:(fn:Function)=>()=>Promise<void>}
export async function makeVM(bin:Uint8Array,c:Circuit,wait:(ms:number)=>Promise<void>):Promise<VM>{
 const api=WebAssembly as API
 if(!api.Suspending||!api.promising)throw Error('Для симулятора требуется WebView2 с поддержкой JSPI. Обновите Microsoft Edge WebView2.')
 let mem:WebAssembly.Memory
 const view=()=>new DataView(mem.buffer)
 const bytes=(addr:number,n:number)=>new Uint8Array(mem.buffer,addr,n)
 const wasi:Record<string,Function>={
  fd_close:()=>8,fd_seek:()=>8,poll_oneoff:()=>52,
  clock_time_get:(_:number,_precision:bigint,res:number)=>{view().setBigUint64(res,BigInt(Math.floor(c.now*1e6)),true);return 0},
  random_get:(addr:number,len:number)=>{crypto.getRandomValues(bytes(addr,Math.min(len,65536)));return len<=65536?0:28},
  proc_exit:(code:number)=>{throw Error('Скетч завершился с кодом '+code)},
  fd_write:(fd:number,io:number,n:number,out:number)=>{
   if(fd!==1&&fd!==2)return 8
   const v=view();let size=0
   for(let i=0;i<Math.min(n,256);i++){const pos=v.getUint32(io+8*i,true),len=v.getUint32(io+8*i+4,true);c.writeText(0,bytes(pos,len));size+=len}
   v.setUint32(out,size,true);return 0
  }
 }
 const pl={
  sleep:new api.Suspending(wait),
  now:()=>c.now+c.micros,
  read:(op:number,pin:number,arg:number)=>c.read(op,pin,arg),
  send:(op:number,pin:number,x:number,y:number)=>c.send(op,pin,x,y),
  text:(port:number,p:number,n:number)=>c.writeText(port,bytes(p,n)),
  serial:(port:number,op:number)=>c.serialRead(port,op),
  display:(kind:number,id:number,ptr:number,n:number,a:number,b:number)=>c.display(kind,id,bytes(ptr,n*(kind===0?4:1)),a,b),
 }
 const mod=await WebAssembly.compile(bin as Uint8Array<ArrayBuffer>)
 for(const desc of WebAssembly.Module.imports(mod)){
  if(desc.module==='wasi_snapshot_preview1'&&!Object.hasOwn(wasi,desc.name))wasi[desc.name]=()=>52
 }
 const result=await WebAssembly.instantiate(mod,{pl,wasi_snapshot_preview1:wasi} as WebAssembly.Imports)
 const exp=result.exports
 mem=exp.memory as WebAssembly.Memory
 return {init:api.promising(exp._initialize as Function),setup:api.promising(exp.pl_setup as Function),loop:api.promising(exp.pl_loop as Function)}
}
