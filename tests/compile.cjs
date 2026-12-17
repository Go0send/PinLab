const path=require('node:path'),fs=require('node:fs'),cp=require('node:child_process'),esbuild=require('esbuild')
const work=path.resolve('..'),tests=path.join(work,'tests')
esbuild.buildSync({entryPoints:['tests/fixtures.ts','app/sim/compiler.ts'],bundle:true,format:'cjs',outdir:tests,entryNames:'[name]',outExtension:{'.js':'.cjs'}})
const pkg=require(tests+'/fixtures.cjs'),{prepare,compilerFlags}=require(tests+'/compiler.cjs')
const clang=work+'/runtime/wasi/bin/clang++.exe'
const common=fs.readdirSync('firmware').filter(f=>f.endsWith('.h')).map(f=>fs.readFileSync('firmware/'+f,'utf8')).join('')
function compile(name,p,code=pkg.sketch(p)){
 const dir=path.join(tests,'wasm',name)
 fs.mkdirSync(dir,{recursive:true})
 const {source,board,files}=prepare(pkg.boardFor(p.board),code,p.files)
 const hash=require('node:crypto').createHash('sha1').update(source+board+common+(files.length?JSON.stringify(files):'')).digest('hex')
 if(fs.existsSync(dir+'/hash')&&fs.readFileSync(dir+'/hash','utf8')===hash&&fs.existsSync(dir+'/test.wasm'))return true
 fs.writeFileSync(dir+'/Board.h',board)
 fs.writeFileSync(dir+'/sketch.cpp',source)
 for(const f of files)fs.writeFileSync(dir+'/'+f.name,f.text)
 const args=compilerFlags.concat(['-I'+dir,'-I'+path.resolve('firmware'),'sketch.cpp',...files.filter(q=>q.name.endsWith('.cpp')).map(q=>q.name),'-o','test.wasm'])
 const r=cp.spawnSync(clang,args,{cwd:dir,encoding:'utf8',timeout:45000,windowsHide:true})
 if(r.status){console.error('FAIL',name,r.stderr?.slice(0,2600),r.error||'');return false}
 if(r.stderr)console.log('WARN',name,r.stderr.slice(-500))
 fs.writeFileSync(dir+'/hash',hash)
 return true
}
module.exports={compile,pkg,tests,work}
if(require.main===module){
 let list=process.argv.slice(2)
 if(!list.length)list=pkg.catalog.map(k=>k.id)
 let n=0
 for(const name of list){
  const p=pkg.fixture([name],name==='rfid'?'nano':'esp32')
  if(!compile(name,p)){if(++n>5)break}else console.log('OK',name)
 }
 if(n)process.exitCode=1
}
