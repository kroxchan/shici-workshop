// Generate the WeChat module wrappers from the approved H5 business rules.
import {readFile,writeFile,copyFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,dirname} from 'node:path';
const base=dirname(fileURLToPath(import.meta.url)),root=resolve(base,'..');
const read=p=>readFile(resolve(root,p),'utf8'),out=(p,s)=>writeFile(resolve(base,p),s);
await out('src/reference/market-data.mjs',(await read('market-demo/market-data.js')).replace('window.MarketData =','export const MarketData ='));
await out('src/reference/market-state.mjs',(await read('market-demo/market-state.js'))
  .replace('(() => {','export function createMarketStore(window, localStorage, Math, Date) {')
  .replace('window.MarketStore=Store;','return Store;').replace(/\}\)\(\);\s*$/,'}\n'));
let assets=await read('asset-demo/market-assets.mjs');
assets=assets.replace("import catalog from '../art-library/catalog.json';","import catalog from './catalog.mjs';");
assets=assets.replace("const machineCategory=","export function createMarketAssets(window, Math) {\nconst machineCategory=");
assets=assets.replace('window.MarketAssets={','const result={');
assets=assets.replace('drawGrade(market.odds)','drawGrade(market.odds,Math.random)').replaceAll('drawUnit()','drawUnit(Math.random)');
assets=assets.replace('Object.assign(window.MarketAssets,inspectionFragments(catalog,window.MarketData,window.MarketAssets.validLot));',
  'Object.assign(result,inspectionFragments(catalog,window.MarketData,result.validLot));\nreturn result;\n}');
await out('src/reference/market-assets.mjs',assets);
await copyFile(resolve(root,'asset-demo/inspection-fragments.mjs'),resolve(base,'src/reference/inspection-fragments.mjs'));
await copyFile(resolve(root,'asset-demo/economy-config.mjs'),resolve(base,'src/reference/economy-config.mjs'));
await copyFile(resolve(root,'asset-demo/tool-state.mjs'),resolve(base,'src/reference/tool-state.mjs'));
await out('src/reference/auction-state.mjs',(await read('asset-demo/auction-state.mjs'))
  .replace("import catalog from '../art-library/catalog.json' with {type:'json'};","import catalog from './catalog.mjs';")
  .replace("../repair-module/src/condition-appearance.mjs","../../reference/repair-module/src/condition-appearance.mjs"));
for(const name of ['repair-model.mjs','repair-identity.mjs'])
  await copyFile(resolve(root,'repair-module/src',name),resolve(base,'reference/repair-module/src',name));
console.log('Synced economic rules, tools and repair coverage to WeChat sources.');
