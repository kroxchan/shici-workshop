import {createRequire} from 'node:module';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {extractCabinetSource} from '../skin-preview/extract-cabinet-source.mjs';
import {AUCTION_PACING} from './auction-pacing.mjs';
import {prepareHandMask} from '../repair-module/prepare-hand-mask.mjs';

const dir=dirname(fileURLToPath(import.meta.url)),root=resolve(dir,'..');
const require=createRequire(import.meta.url),nodePaths=[resolve(root,'node_modules'),'/Users/bytedance/.local/share/dsh-game-studio/node_modules'];
const {build}=require(require.resolve('esbuild',{paths:nodePaths}));
const read=path=>readFile(resolve(root,path),'utf8');
const safeScript=text=>text.replace(/<\/script/gi,'<\\/script');
const safeJSON=value=>JSON.stringify(value).replaceAll('<','\\u003c');
const dataURL=async path=>{
  const bytes=await readFile(resolve(root,path)),ext=path.split('.').at(-1);
  return `data:image/${ext==='jpg'?'jpeg':ext};base64,${bytes.toString('base64')}`;
};
await mkdir(dir,{recursive:true});
await extractCabinetSource();
await prepareHandMask();
const compile=async(entry)=> {
  const result=await build({absWorkingDir:root,entryPoints:[entry],bundle:true,write:false,
    format:'iife',platform:'browser',target:'es2022',minify:true,legalComments:'inline',
    loader:{'.png':'dataurl','.jpg':'dataurl'},nodePaths});
  return safeScript(result.outputFiles[0].text);
};
// CSS is copied verbatim from the approved Demo sources, including their order.
let html=await read('repair-module/index.html');
const catalog=JSON.parse(await read('art-library/catalog.json')),textures={};
for(const item of catalog.items)for(const grade of item.grades){
  const key=`${item.id}_G${grade}`;textures[key]={};
  for(const face of ['inner','outer','lid'])textures[key][face]=await dataURL(`asset-demo/assets/textures/${key}_${key}_${face}.png`);
}
html=html.replace('</head>',()=>`<script>window.__ASSET_CATALOG=${safeJSON(catalog)};window.__ARTIFACT_TEXTURES=${safeJSON(textures)};</script></head>`);
const audioAssets={};
for(const asset of JSON.parse(await read('asset-demo/audio/assets/manifest.json')))
  audioAssets[asset.id]=(await readFile(resolve(root,'asset-demo/audio/assets',asset.file))).toString('base64');
const audioBundle=await compile('asset-demo/audio/integration.mjs');
html=html.replace('</head>',()=>`<script>window.__WORKSHOP_AUDIO_ASSETS=${safeJSON(audioAssets)};</script><script>${audioBundle}</script></head>`);
const repairBundle=await compile('repair-module/src/viewer3d.mjs');
for(const name of ['scene.css','reference-layout.css','interface-motion.css','repair.css']){
  const css=await read(`repair-module/${name}`);
  html=html.replace(`<link rel="stylesheet" href="${name}">`,()=>`<style>${css}</style>`);
}
const finishRevealCSS=await read('repair-module/finish-reveal.css');
html=html.replace('</head>',()=>`<style>${finishRevealCSS}</style></head>`);
html=html.replace('<script src="assets/viewer3d.js"></script>',()=>`<script>${repairBundle}</script>`);
for(const name of ['scene.js','scene-motion.js']){
  const text=await read(`repair-module/${name}`);
  html=html.replace(`<script src="${name}"></script>`,()=>`<script>${safeScript(text)}</script>`);
}
const marketCSS=await read('market-demo/market-home.css');
const gatewayCSS=await read('collection-demo/gateway.css');
const awaitedAuctionCSS=await read('asset-demo/auction.css');
const materialArtCSS=await read('asset-demo/material-art.css');
const leaderboardCSS=await read('asset-demo/leaderboard.css');
const toolsCSS=await read('asset-demo/tools.css');
const gatewayJS=safeScript((await read('collection-demo/gateway.js'))
  .replace('balance=1280','balance=window.MarketExperience.getStore().data.wallet')
  .replace("balance.toLocaleString('zh-CN')","window.MarketExperience.getStore().data.wallet.toLocaleString('zh-CN')")
  .replace('viewport.contentWindow.postMessage({type:\'collection-visibility\',visible:true},\'*\');',
    `viewport.contentWindow.postMessage({type:'asset-balance',coins:window.MarketExperience.getStore().data.wallet},'*');
      viewport.contentWindow.postMessage({type:'collection-visibility',visible:true},'*');`));
html=html.replace('</head>',()=>`<style>${marketCSS}</style><style>${gatewayCSS}</style><style>${awaitedAuctionCSS}</style><style>${materialArtCSS}</style><style>${leaderboardCSS}</style><style>${toolsCSS}</style></head>`);
html=html.replace('    <div class="stage" id="stage">',()=>`    <button class="friend-scroll" id="friend-scroll" aria-label="打开白色好友册，查看好友排行榜" aria-haspopup="dialog"><span class="friend-scroll-object"><strong>好友册</strong></span></button>\n    <div class="stage" id="stage">`);
html=html.replace('    <div class="stage" id="stage">',()=>`    <section class="market-experience" id="market-experience" hidden aria-label="旧物市场"></section>\n    <div class="stage" id="stage">`);
html=html.replace('    <div class="modal" id="modal" hidden>',()=>`    <div id="collection-route" hidden><iframe id="collection-viewport" title="拾瓷工坊藏品室"></iframe></div><div id="collection-curtain" aria-hidden="true"></div>\n    <div class="modal" id="modal" hidden>`);
const marketImages={};
for(const item of JSON.parse(await read('art-library/catalog.json')).items)
  marketImages[item.id]=await dataURL(`asset-demo/assets/${item.id}-dirty-shards.png`);
const npcImages=[];
for(const name of ['zhoubo','lin','xu','shen'])npcImages.push(await dataURL(`asset-demo/assets/npc/${name}-v3.png`));
const marketBackgrounds={};
for(const m of ['M1','M2','M3','M4'])marketBackgrounds[m]=await dataURL(`asset-demo/assets/market-${m}.jpg`);
let marketScript=`<script>${safeScript(await read('market-demo/market-data.js'))}</script>
<script>window.__MARKET_ASSET_IMAGES=${safeJSON(marketImages)};</script>
<script>window.__MARKET_NPC_IMAGES=${safeJSON(npcImages)};</script>
<script>window.__MARKET_BACKGROUNDS=${safeJSON(marketBackgrounds)};</script>
<script>${await compile('asset-demo/market-assets.mjs')}</script>`;
for(const name of ['market-state.js','market-artwork.js','market-home.js']){
  if(name==='market-home.js')marketScript+=`<script>${await compile('asset-demo/auction-state.mjs')}</script>`;
  marketScript+=`<script>${safeScript(await read(`market-demo/${name}`))}</script>`;
}
marketScript+=`<script>window.__AUCTION_PACING=${safeJSON(AUCTION_PACING)};</script><script>${safeScript(await read('asset-demo/auction-home.js'))}</script>`;
marketScript+=`<script>${await compile('asset-demo/tools-home.mjs')}</script>`;
marketScript+=`<script>${await compile('asset-demo/leaderboard-home.mjs')}</script>`;
const collectionBundle=await compile('collection-demo/src/main.mjs');
let room=await read('collection-demo/index.html');
const collectionCSS=await read('collection-demo/styles.css');
room=room.replace('<link rel="stylesheet" href="./styles.css">',()=>`<style>${collectionCSS}</style>`);
room=room.replace('<script type="module" src="./assets/demo.js"></script>',()=>`<script>${collectionBundle}</script>`);
const collectionAudioBridge=safeScript(await read('asset-demo/audio/collection-bridge.js'));
room=room.replace('</body>',()=>`<script>${collectionAudioBridge}</script></body>`);
for(const filename of ['workshop-coherent.jpg','scroll-head.png','primary-control.png','worktable.jpg']){
  const url=await dataURL(`ui-concept/assets/${filename}`);
  room=room.replaceAll(`./assets/${filename}`,url);
}
const art={};
for(const filename of ['workshop-coherent.jpg','scroll-head.png','primary-control.png','worktable.jpg'])
  art[filename]=await dataURL(`ui-concept/assets/${filename}`);
room=room.replace('</head>',()=>`<script>window.__COLLECTION_ART=${safeJSON(art)};
window.__COLLECTION_STORAGE_KEY='shici-original-layout-assets-collection-v2';
window.__COLLECTION_INITIAL_COINS=parent.MarketExperience.getStore().data.wallet;
window.__ARTIFACT_TEXTURES=parent.__ARTIFACT_TEXTURES;
window.__COLLECTION_EMPTY_START=true;</script></head>`);
room=room.replace('</head>',()=>`<script>window.__COLLECTION_LEDGER_SNAPSHOT=parent.MarketExperience.getStore().collectionSnapshot();</script></head>`);
const collectionAssets={};
for(const path of new Set([...catalog.rewards.map(r=>r.file),...catalog.achievements.map(a=>a.icon),
  ...catalog.items.map(i=>i.portrait),...catalog.categories.map(c=>`assets/categories/${c.id}.png`),
  ...Array.from({length:5},(_,i)=>`assets/grades/G${i+1}.png`)]))
  collectionAssets[path]=await dataURL(`art-library/${path}`);
room=room.replace('</head>',()=>`<script>window.__COLLECTION_ASSETS=parent.__COLLECTION_ASSETS;</script></head>`);
html=html.replace('</body>',()=>`<script>window.__COLLECTION_ASSETS=${safeJSON(collectionAssets)};
window.__AUCTION_PORTRAITS=Object.fromEntries(window.__ASSET_CATALOG.items.map(i=>[i.id,window.__COLLECTION_ASSETS[i.portrait]]));</script>${marketScript}
<script>(()=>{const setup=()=>{
document.getElementById('market').onclick=window.MarketExperience.open;
const collectionViewport=document.getElementById('collection-viewport');
window.__COLLECTION_ROOM_HTML=${safeJSON(room)};
collectionViewport.srcdoc=window.__COLLECTION_ROOM_HTML;
const store=window.MarketExperience.getStore();
const inspection=window.MarketAssets.grantInspection(store);
if(inspection.count)window.WorkshopUI.toast('已收到 '+inspection.count+' 组巡检碎片');
else if(!inspection.ok)window.WorkshopUI.toast(inspection.message);
const sync=reward=>{
  window.MarketExperience.updateWallet();
  collectionViewport.contentWindow.postMessage({type:'asset-sync',snapshot:store.collectionSnapshot(),reward},'*');
};
window.addEventListener('artifact-recorded',e=>{
  const existed=Boolean(store.getRepair(e.detail?.batchId));
  const result=store.recordRepair(e.detail);
  if(!result.ok){window.WorkshopUI.toast(result.message);return;}
  if(!existed&&!e.detail.audioReveal)void window.WorkshopAudio?.play('record',{onceKey:'record:'+e.detail.batchId});
  sync();
});
window.addEventListener('auction-ledger-changed',()=>sync());
window.addEventListener('message',async e=>{
  if(e.source!==collectionViewport.contentWindow)return;
  if(window.WorkshopCollection?.getInfo().friendMode)return;
  if(e.data?.type==='collection-ready')sync();
  if(e.data?.type==='collection-claim')sync(store.claimAwards(e.data.ids));
  if(e.data?.type==='collection-auction'){
    if(typeof e.data.batchId!=='string'||!store.getRepair(e.data.batchId))return;
    await window.WorkshopCollection.back();
    window.WorkshopAuction.open(e.data.batchId);
  }
});
window.WorkshopUI.recordFinished();
window.dispatchEvent(new Event('auction-ledger-changed'));
};if(window.WorkshopUI)setup();else window.addEventListener('workshop-ready',setup,{once:true});})();</script>
<script>(()=>{const setup=()=>{${gatewayJS}};if(window.WorkshopUI)setup();else window.addEventListener('workshop-ready',setup,{once:true});})();</script>
</body>`);
for(const path of new Set([...html.matchAll(/(?:\.\/)?assets\/[a-zA-Z0-9_-]+\.(?:png|jpg)/g)].map(m=>m[0]))){
  const name=path.replace(/^(?:\.\/)?assets\//,'');
  const source=name.startsWith('market-')?`market-demo/assets/${name}`:`repair-module/assets/${name}`;
  html=html.replaceAll(path,await dataURL(source));
}
html=html.replace('<title>拾瓷工坊 · 修复全流程 Demo</title>','<title>拾瓷工坊 · 原布局素材接入 Demo</title>');
await writeFile(resolve(dir,'拾瓷工坊-原布局素材接入Demo.html'),html);
console.log(`Built original-layout asset Demo (${(Buffer.byteLength(html)/1024/1024).toFixed(2)} MiB)`);
