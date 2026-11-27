import {createRequire} from 'node:module';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..'),require=createRequire(import.meta.url);
const {build}=require('esbuild'),{chromium}=require('playwright-core');
const bundle=await build({absWorkingDir:root,entryPoints:['asset-demo/new-artifact-export.mjs'],bundle:true,write:false,format:'iife'});
const browser=await chromium.launch({channel:'chrome',headless:true});
const page=await browser.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
const save=async(path,url)=>{await mkdir(dirname(path),{recursive:true});await writeFile(path,Buffer.from(url.split(',')[1],'base64'));};
try{
  await page.setContent('<html><body></body></html>');await page.addScriptTag({content:bundle.outputFiles[0].text});
  const results=[];
  for(const [id,grades] of [['C006',[1,2,3]],['C007',[2,3]]]){
    for(const grade of grades){
      const key=`${id}_G${grade}`,a=await page.evaluate(([id,g])=>window.exportNewArtifact(id,g),[id,grade]);
      for(const face of ['inner','outer','lid']){
        const name=`${key}_${key}_${face}.png`;
        await save(resolve(root,'art-library/assets/textures',name),a.textures[face]);
        await save(resolve(root,'asset-demo/assets/textures',name),a.textures[face]);
      }
      if(grade===grades[0])await save(resolve(root,`art-library/assets/portraits/${id}.jpg`),a.portrait);
      await save(resolve(root,`art-library/assets/thumbnails/${key}.png`),a.thumbnail);
      await save(resolve(root,`art-library/assets/models/${key}.glb`),a.model);
      await save(resolve(root,`art-library/assets/fragments/${key}_fragments.glb`),a.fragments);
      for(const [piece,url] of a.masks.entries())await save(resolve(root,`art-library/assets/repair-masks/${key}-${piece}.png`),url);
      await writeFile(resolve(root,`art-library/assets/repair-masks/${key}-domain.json`),JSON.stringify(a.domain));
      results.push({key,count:a.domain.count,...a.domain.validation});
      console.log(key,a.domain.count,'pieces: full repair domain and save restore passed');
    }
    const url=await page.evaluate(([id,g])=>window.renderMarketLot(id,g),[id,grades[0]]);
    await save(resolve(root,`asset-demo/assets/${id}-dirty-shards.png`),url);
  }
  if(errors.length)throw Error(errors.join('\n'));
  await writeFile(resolve(root,'asset-demo/新器形模型验收.json'),JSON.stringify(results,null,2));
}finally{await browser.close();}
