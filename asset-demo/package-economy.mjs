import {mkdir,copyFile,cp,readFile,writeFile,readdir,stat} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {dirname,resolve} from 'node:path';
import {createHash} from 'node:crypto';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..'),target=resolve(root,'economy-v2'),native=resolve(target,'wechat');
await mkdir(native,{recursive:true});
await copyFile(resolve(root,'asset-demo/拾瓷工坊-原布局素材接入Demo.html'),resolve(target,'拾瓷工坊-经营经济v2.html'));
for(const name of ['game.js','runtime.js','game.json','project.config.json'])
  await copyFile(resolve(root,'wechat-full-demo',name),resolve(native,name));
await cp(resolve(root,'wechat-full-demo/packages'),resolve(native,'packages'),{recursive:true});
await cp(resolve(root,'wechat-full-demo/open-data-domain'),resolve(native,'open-data-domain'),{recursive:true,
  filter:path=>!path.includes('cabinet-source')&&!path.endsWith('.mjs')});
async function bytes(path){
  const info=await stat(path);
  if(!info.isDirectory())return info.size;
  return (await Promise.all((await readdir(path)).map(name=>bytes(resolve(path,name))))).reduce((a,b)=>a+b,0);
}
const packageBytes={};
for(const name of await readdir(resolve(native,'packages')))packageBytes[name]=await bytes(resolve(native,'packages',name));
const mainBytes=(await Promise.all(['game.js','runtime.js','game.json','project.config.json','open-data-domain'].map(name=>bytes(resolve(native,name))))).reduce((a,b)=>a+b,0);
const totalBytes=mainBytes+Object.values(packageBytes).reduce((a,b)=>a+b,0);
if(mainBytes>4*1048576||Object.values(packageBytes).some(n=>n>4*1048576)||totalBytes>30*1048576)
  throw new RangeError('微信本地包体超出限制');
const report={checkedAt:new Date().toISOString(),mainBytes,packageBytes,totalBytes,
  measurement:'本地运行文件字节数；不含微信编译器开销，不是新上传/真机回执',
  htmlSHA256:createHash('sha256').update(await readFile(resolve(target,'拾瓷工坊-经营经济v2.html'))).digest('hex')};
await writeFile(resolve(target,'本地包体验证.json'),JSON.stringify(report,null,2));
console.log(JSON.stringify(report,null,2));
