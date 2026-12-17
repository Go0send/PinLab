const {start}=require('./sim.cjs'),{pkg:k}=require('./compile.cjs'),assert=require('node:assert/strict')
async function test(){
 for(const [id,values,rx] of [
  ['ina226',[11.98,-12.5],/busVoltage1:11.98.*shuntMv1:-12.50/],
  ['tmp117',[-7.5],/temp1:-7.50/],
  ['lm75',[-3.5],/temp1:-3.50/],
  ['as5600',[270],/angle1:270.00/]]){
  const proj=k.setup('esp32',id,[id])
  const {c,step}=await start('reg_'+id,proj,undefined,true)
  c.update('m1',values);const f=await step()
  assert.match(f.text,rx);console.log('OK',id,f.text.trim())
 }
 const formats=['u8','i8','u16le','i16le','u16be','i16be']
 const regs=formats.map((format,i)=>({name:'Данные '+i,reg:10+i,format,unit:'u',scale:0.25,offset:-10}))
 const m=k.registerModule('Тест',52,regs)
 assert.throws(()=>k.registerModule('Тест',1,regs))
 assert.throws(()=>k.registerModule('Тест',52,[regs[1],regs[1]]))
 assert.throws(()=>k.registerModule('Тест',52,[{...regs[0],scale:0}]))
 const p=k.addPart(k.empty('nano'),'custom',undefined,true,m)
 const copy=k.parseProject(JSON.stringify(p))
 assert.deepEqual(copy.parts[0].custom.registers,m.registers)
 const {c,step}=await start('reg_mix',copy,undefined,true)
 const values=[12.5,-21.5,396.25,-259.5,1200.5,-8202]
 c.update(copy.parts[0].id,values)
 const r=await step()
 for(const [i,v] of values.entries())assert(r.text.includes('reg'+(10+i)+'_1:'+v.toFixed(2)),r.text)
 console.log('OK 6 formats, signed, offset and scaling')
 const wire=await start('reg_bytes',copy,'#include <Wire.h>\nvoid setup(){Wire.begin();Serial.begin(9600);}\nvoid loop(){ Wire.beginTransmission(52); Wire.write((uint8_t)12); Wire.endTransmission(false); Wire.requestFrom(52,2); Serial.print(Wire.read());Serial.print(",");Serial.println(Wire.read());delay(10);}')
 wire.c.update(copy.parts[0].id,values)
 assert.match((await wire.step()).text,/89,6/)
 console.log('OK little-endian bytes')
}
test().catch(e=>{console.error(e);process.exit(1)})
