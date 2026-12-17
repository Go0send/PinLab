const fs=require('node:fs'),path=require('node:path')
for(const chip of ['esp32c2','esp32c61']){
 const dir=path.resolve('..',chip,'build')
 if(!fs.existsSync(dir))continue
 const file=path.join(dir,'build.ninja')
 const data=fs.readFileSync(file,'utf8')
 const inc=new Map()
 const next=data.replace(/^  INCLUDES = (.{29600,})$/gm,(_,line)=>{
  if(!inc.has(line)){
   const response='pinlab-'+(1+inc.size)+'.rsp'
   fs.writeFileSync(path.join(dir,response),line.replaceAll(' -I','\n-I')+'\n')
   inc.set(line,response)
  }
  return '  INCLUDES = @'+inc.get(line)
 })
 if(next!==data){fs.writeFileSync(file,next);console.log(chip,inc.size)}
}
