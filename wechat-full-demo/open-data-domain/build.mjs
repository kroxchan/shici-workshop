import {build} from 'esbuild';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {dirname,resolve} from 'node:path';
import {mkdir,copyFile,writeFile,rm} from 'node:fs/promises';
import {catalog} from './catalog.mjs';

const dir=dirname(fileURLToPath(import.meta.url));
const source=resolve(process.env.SHICI_FROZEN_SOURCE||'/tmp/shici-full-work/source-v5');
const require=createRequire(import.meta.url);
const sharp=require('/tmp/shici-full-work/deps/node_modules/sharp');
const {THEMES,cabinetSVG}=await import(resolve(source,'collection-demo/src/cabinet-skins.mjs'));
await mkdir(resolve(dir,'cabinet-source'),{recursive:true});
await mkdir(resolve(dir,'cabinets'),{recursive:true});
await mkdir(resolve(dir,'portraits'),{recursive:true});
for (const theme of THEMES) {
  const svg=cabinetSVG(theme.key,{label:' ',prefix:'friends-'+theme.key,artifacts:false});
  await writeFile(resolve(dir,'cabinet-source',theme.key+'.svg'),svg);
  await sharp(Buffer.from(svg)).resize(780,1688).extract({left:0,top:424,width:780,height:1000})
    .png({compressionLevel:9,adaptiveFiltering:true}).toFile(resolve(dir,'cabinets',theme.key+'.png'));
  await rm(resolve(dir,'cabinets',theme.key+'.webp'),{force:true});
}
// The original cabinet is painted in the frozen room background, not a seventh invented skin.
await sharp(resolve(source,'collection-demo/assets/workshop-coherent.jpg'))
  .resize(780,1688).extract({left:0,top:424,width:780,height:1000})
  .jpeg({quality:98,mozjpeg:true,chromaSubsampling:'4:4:4'}).toFile(resolve(dir,'cabinets/original.jpg'));
await rm(resolve(dir,'cabinets/original.png'),{force:true});
await rm(resolve(dir,'cabinets/original.webp'),{force:true});
await rm(resolve(dir,'thumbnails'),{recursive:true,force:true});
for (const item of catalog.items)
  await copyFile(resolve(source,`wechat-friend-album/native/open-data-domain/portraits/${item.id}.jpg`),
    resolve(dir,`portraits/${item.id}.jpg`));
await build({entryPoints:[resolve(dir,'entry.mjs')],bundle:true,format:'iife',
  platform:'browser',target:'es2020',minify:true,outfile:resolve(dir,'index.js')});
console.log('Built standalone real friends domain and frozen v5 cabinet/grade assets. No cloud APIs called.');
