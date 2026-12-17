// Check proof of compilation against the exact sketch and target selected at test time.
const {pkg}=require('./compile.cjs'),crypto=require('node:crypto'),fs=require('node:fs'),assert=require('node:assert/strict')
let count=0
for(const [kind,id] of [['avr','nano'],['x32','esp32'],['x66','nodemcu'],['all'],['demos']]){
 const logs=JSON.parse(fs.readFileSync('../logs/check-'+kind+'/result.json','utf8'))
 const list=kind==='demos'?pkg.examples.map(q=>q.make()):kind==='all'?pkg.boards.map(b=>pkg.fixture(['led'],b.id)):pkg.catalog.map(m=>pkg.fixture([m.id],id))
 const names=new Set()
 for(const p of list){
  const name=kind==='all'?p.board:kind==='demos'?p.title:p.parts[0].type
  const hash=crypto.createHash('sha1').update(pkg.sketch(p)+pkg.boardFor(p.board).fqbn+(p.files?JSON.stringify(p.files):'')).digest('hex')
  assert(logs[name]?.ok&&logs[name].hash===hash&&logs[name].board===p.board,kind+' / '+name)
  assert(!names.has(name),kind+' / '+name+' duplicate')
  names.add(name);count++
 }
 console.log('Verified',kind,names.size)
}
console.log('Total',count)
