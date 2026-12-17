import esbuild from 'esbuild';
import fs from 'node:fs';
import { Resvg } from '@resvg/resvg-js';
const dev = process.argv.includes('--dev');
fs.mkdirSync('dist',{recursive:true});
await esbuild.build({
 entryPoints:{main:'app/main.tsx',engine:'app/sim/engine.ts'},outdir:'dist',bundle:true,format:'iife',jsx:'automatic',
 target:'chrome120',minify:!dev,sourcemap:dev?'inline':false,define:{'process.env.NODE_ENV':JSON.stringify(dev?'development':'production')},
 loader:{'.woff2':'file','.woff':'file','.svg':'dataurl'},assetNames:'assets/[name]-[hash]',legalComments:'eof'
});
for(const f of ['index.html','assets/icon.svg'])fs.copyFileSync('app/'+f,'dist/'+f.split('/').pop());
const sizes=[16,24,32,48,64,128,256],header=Buffer.alloc(6+16*sizes.length);
header.writeUInt16LE(1,2);header.writeUInt16LE(sizes.length,4);
let offset=header.length,images=sizes.map((size,i)=>{
 const b=new Resvg(fs.readFileSync('app/assets/icon.svg'),{fitTo:{mode:'width',value:size}}).render().asPng();
 const n=6+i*16;header[n]=header[n+1]=size%256;header.writeUInt16LE(1,n+4);header.writeUInt16LE(32,n+6);
 header.writeUInt32LE(b.length,n+8);header.writeUInt32LE(offset,n+12);offset+=b.length;return b;
});
fs.writeFileSync('native/app.ico',Buffer.concat([header,...images]));
