import {createRequire} from 'node:module';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const dir=dirname(fileURLToPath(import.meta.url)),root=resolve(dir,'..');
const require=createRequire(import.meta.url);
const {build}=require('esbuild'),{chromium}=require('playwright-core');
const result=await build({entryPoints:[resolve(dir,'market-preview.mjs')],bundle:true,write:false,format:'iife',platform:'browser',nodePaths:[resolve(root,'node_modules')]});
const browser=await chromium.launch({channel:'chrome',headless:true}),page=await browser.newPage();
await page.setContent('<!doctype html><html><body></body></html>');
await page.addScriptTag({content:result.outputFiles[0].text});
const catalog=JSON.parse(await readFile(resolve(root,'art-library/catalog.json'),'utf8')),textures={};
for(const item of catalog.items){
  const grade=item.grades[0],key=`${item.id}_G${grade}`;textures[key]={};
  for(const face of ['inner','outer','lid']){
    const bytes=await readFile(resolve(dir,'assets/textures',`${key}_${key}_${face}.png`));
    textures[key][face]='data:image/png;base64,'+bytes.toString('base64');
  }
}
await page.evaluate(textures=>{window.__ARTIFACT_TEXTURES=textures;},textures);
const output=resolve(dir,'assets');await mkdir(output,{recursive:true});
for(const {id,grades} of catalog.items){
  // One anonymous preview per item, independent of the hidden purchased grade.
  const grade=grades[0];
  const url=await page.evaluate(([id,grade])=>window.renderMarketLot(id,grade),[id,grade]);
  await writeFile(`${output}/${id}-dirty-shards.png`,Buffer.from(url.split(',')[1],'base64'));
  console.log(id,'saved from delivered fragment geometry');
}
await browser.close();
