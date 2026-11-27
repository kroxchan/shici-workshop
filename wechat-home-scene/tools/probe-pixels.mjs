import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';
const require=createRequire('/Users/bytedance/.local/share/dsh-game-studio/package.json'),{PNG}=require('pngjs');
const root='/tmp/shici-home-validation';
const a=PNG.sync.read(await readFile(root+'/375-10800-original.png')),b=PNG.sync.read(await readFile(root+'/375-10800-native.png'));
const result=[];
for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){
  let sum=0,count=0;
  for(let y=2;y<a.height-2;y++)for(let x=2;x<a.width-2;x++)for(let k=0;k<3;k++){
    sum+=Math.abs(a.data[(y*a.width+x)*4+k]-b.data[((y+dy)*b.width+x+dx)*4+k]);count++;
  }
  result.push({dx,dy,mae:sum/count});
}
console.log(result.sort((a,b)=>a.mae-b.mae).slice(0,5));
for(const width of [390,375])for(const t of [6000,7250,8500,10800]){
  const a=PNG.sync.read(await readFile(root+'/layer-'+width+'-original-'+t+'.png')),b=PNG.sync.read(await readFile(root+'/layer-'+width+'-native-'+t+'.png'));
  let sum=0;for(let i=0;i<a.data.length;i++)sum+=Math.abs(a.data[i]-b.data[i]);
  console.log({width,t,layerMae:sum/a.data.length});
}
