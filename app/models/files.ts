import type {SourceFile,Project} from './schema'
export const mainName='sketch.ino'
export const activeFiles=(p:Project)=>p.mode==='code'?p.files:undefined
export const joinedSource=(p:Project,code:string)=>[code,...(activeFiles(p)||[]).map(f=>f.text)].join('\n')
export function validateFiles(input:unknown,base=''):SourceFile[]{
 if(input===undefined||input===null)return []
 if(!Array.isArray(input)||input.length>24)throw Error('Можно добавить до 24 файлов к основному скетчу.')
 const used=new Set<string>()
 let total=base.length
 const files:SourceFile[]=[]
 for(const raw of input){
  if(typeof raw?.name!=='string'||typeof raw?.text!=='string'||raw.text.includes('\0'))throw Error('Не удалось прочитать исходный файл.')
  const name=raw.name.trim(),key=name.toLowerCase()
  if(!/^[a-zA-Z0-9_][a-zA-Z0-9_.-]{0,47}\.(ino|h|hpp|cpp)$/.test(name)||name.includes('..'))throw Error('Проверьте имя «'+name.slice(0,55)+'». Допустимы латинские буквы, цифры, дефис, точка и подчёркивание, расширения .ino, .h, .hpp, .cpp.')
  if(/^(?:con|nul|prn|aux|com\d|lpt\d)\./i.test(name)||['sketch.ino','pinlabsketch.ino','sketch.cpp','sketch.ino.cpp','pinlabsketch.ino.cpp','pinlab.h','runtime.cpp','graphics.h','network.h'].includes(key))throw Error('Имя «'+name+'» зарезервировано. Выберите другое.')
  if(used.has(key))throw Error('Файл «'+name+'» уже есть в скетче.')
  used.add(key)
  const text=raw.text.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n')
  total+=text.length
  if(total>800000)throw Error('В одном скетче может быть до 800 000 символов.')
  files.push({name,text})
 }
 return files
}
export function renameInclude(source:string,old:string,name:string){
 return source.replace(/^([ \t]*#[ \t]*include[ \t]*[<"])([^">\n]+)([>"])/gm,(m,l,n,r)=>n===old?l+name+r:m)
}
export function templateFor(name:string,files:SourceFile[]){
 if(/\.h(pp)?$/.test(name))return '#pragma once\n#include <Arduino.h>\n\n'
 if(name.endsWith('.cpp')){
  const h=files.find(v=>v.name.replace(/\.h(pp)?$/,'.cpp')===name)
  return '#include <Arduino.h>\n'+(h?'#include "'+h.name+'"\n':'')+'\n'
 }
 return '// Дополнительные функции скетча\n\n'
}
