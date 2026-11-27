import {createRequire} from 'node:module';
import {readFile,writeFile,mkdir,copyFile,readdir,stat} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
const root=dirname(fileURLToPath(import.meta.url)),workspace=resolve(root,'..');
const require=createRequire(import.meta.url);
const {build}=require('esbuild');
const web=resolve(root,'dist/web'),wechat=resolve(root,'dist/wechat');
const categoryPackage={CERAMIC:'ceramic',PAINTED_POTTERY:'pottery',JADE:'jade',BRONZE:'bronze'};
await mkdir(resolve(root,'assets'),{recursive:true});
if(!process.argv.includes('--code-only')){
const coreArt=[
  ...['workshop-backdrop.jpg','home-subjects.png','home-hands.png','home-table-front.png','scroll-head.png','scroll-roller.png','worktable.jpg',
    'primary-control.png','cabinet-control.png','market-control.png','wallet-control.png','settings-control.png'].map(name=>({name,source:`repair-module/assets/${name}`,size:name.includes('control')?256:name.startsWith('scroll-')?640:844})),
  ...['market-courtyard.jpg','market-shards-ceramic.png','market-shards-pottery.png','market-shards-jade.png','market-shards-bronze.png'].map(name=>({name,source:`market-demo/assets/${name}`,size:500}))
];
for(const art of coreArt){
  const output=resolve(root,'assets',art.name);
  const result=spawnSync('sips',['-Z',String(art.size),resolve(workspace,art.source),'--out',output],{encoding:'utf8'});
  if(result.status!==0)throw new Error(result.stderr||result.stdout);
}
const manifest={art:coreArt.map(a=>a.name),variants:{},thumbnails:{},rewards:{}};
const catalog=JSON.parse(await readFile(resolve(workspace,'art-library/catalog.json'),'utf8'));
for(const item of catalog.items)for(const grade of item.grades){
  const key=`${item.id}_G${grade}`,pack=categoryPackage[item.category],textures={};
  for(const side of ['outer','inner','lid']){
    const actual=`${key}_${key}_${side}.png`,source=resolve(workspace,'art-library/assets/textures',actual);
    await stat(source);
    const path=`packages/${pack}/${key}_${side}.jpg`;
    for(const dist of [web,wechat]){
      const dest=resolve(dist,path);await mkdir(dirname(dest),{recursive:true});
      const result=spawnSync('sips',['-s','format','jpeg','-s','formatOptions','78','-Z','512',source,'--out',dest],{encoding:'utf8'});
      if(result.status!==0)throw new Error(result.stderr||result.stdout);
    }
    textures[side]=path;
  }
  manifest.variants[key]={package:pack,...textures};
  const path=`assets/thumb-${key}.jpg`;
  for(const dist of [web,wechat]){
    await mkdir(resolve(dist,'assets'),{recursive:true});
    const result=spawnSync('sips',['-s','format','jpeg','-s','formatOptions','80','-Z','128',
      resolve(workspace,`art-library/assets/thumbnails/${key}.png`),'--out',resolve(dist,path)],{encoding:'utf8'});
    if(result.status!==0)throw new Error(result.stderr||result.stdout);
  }
  manifest.thumbnails[key]=path;
}
for(const reward of catalog.rewards){
  const id=reward.id,path=`assets/reward-${id}.png`;
  const source=resolve(workspace,`art-library/assets/rewards/${id}.png`);
  for(const dist of [web,wechat]){
    const result=spawnSync('sips',['-Z','192',source,'--out',resolve(dist,path)],{encoding:'utf8'});
    if(result.status!==0)throw new Error(result.stderr||result.stdout);
  }
  manifest.rewards[id]=path;
}
const raster=(await readdir(resolve(root,'assets'))).filter(n=>n.startsWith('npc-')||n.startsWith('venue-')||n==='market-table.png');
manifest.art.push(...raster);
await writeFile(resolve(root,'assets/manifest.json'),JSON.stringify(manifest,null,2));
for(const dist of [web,wechat]){
  await mkdir(resolve(dist,'assets'),{recursive:true});
  for(const name of manifest.art)await copyFile(resolve(root,'assets',name),resolve(dist,'assets',name));
}
}
await build({absWorkingDir:root,entryPoints:['main.mjs'],outfile:resolve(web,'game.js'),bundle:true,format:'iife',
  target:'es2020',minify:true,legalComments:'eof'});
await copyFile(resolve(web,'game.js'),resolve(wechat,'core-game.js'));
await copyFile(resolve(root,'index.html'),resolve(web,'index.html'));
for(const name of ['打开试玩.command','start-web.py','交付与验证说明.md'])await copyFile(resolve(root,name),resolve(web,name));
await copyFile(resolve(root,'交付与验证说明.md'),resolve(wechat,'交付与验证说明.md'));
await copyFile(resolve(workspace,'repair-demo/wx-minigame/weapp-adapter.js'),resolve(wechat,'weapp-adapter.js'));
await writeFile(resolve(wechat,'game.js'),"require('./weapp-adapter.js');\nrequire('./core-game.js');\n");
await writeFile(resolve(wechat,'game.json'),JSON.stringify({
  deviceOrientation:'portrait',showStatusBar:false,
  subpackages:Object.values(categoryPackage).map(name=>({name,root:`packages/${name}`}))},null,2));
for(const name of Object.values(categoryPackage))await writeFile(resolve(wechat,`packages/${name}/game.js`),'/* Delivered artifact texture subpackage. */\n');
await writeFile(resolve(wechat,'project.config.json'),JSON.stringify({
  description:'拾瓷工坊 · 三场景完整循环',compileType:'game',appid:process.env.SHICI_APPID||'wxfc0fd783a299d869',
  projectname:'shici-game',libVersion:'3.5.8',setting:{es6:false,minified:true,urlCheck:true},
  packOptions:{ignore:[{type:'file',value:'build-report.json'}]}},null,2));
async function bytes(folder,skipPackages=false){
  let total=0;
  for(const entry of await readdir(folder,{withFileTypes:true})){
    if(skipPackages&&entry.name==='packages')continue;
    const path=resolve(folder,entry.name);total+=entry.isDirectory()?await bytes(path):(await stat(path)).size;
  }
  return total;
}
const mainBytes=await bytes(wechat,true),totalBytes=await bytes(wechat);
const report={mainBytes,totalBytes,mainLimit:4194304,packages:{}};
for(const name of Object.values(categoryPackage))report.packages[name]=await bytes(resolve(wechat,`packages/${name}`));
await writeFile(resolve(root,'build-report.json'),JSON.stringify(report,null,2));
if(mainBytes>4194304)throw new Error(`微信主包 ${mainBytes} 超过 4 MiB，请继续压缩`);
if(totalBytes>20971520)throw new Error(`微信总包 ${totalBytes} 超过当前 20 MiB 验收预算`);
console.log(JSON.stringify(report,null,2));
console.log('Built dist/web and dist/wechat.');
