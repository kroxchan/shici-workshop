import {createRequire} from 'node:module';
import {readFile,writeFile,mkdir,copyFile} from 'node:fs/promises';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
const dir=dirname(fileURLToPath(import.meta.url)),root=resolve(dir,'..'),require=createRequire(import.meta.url);
const {build}=require('esbuild'),catalog=JSON.parse(await readFile(resolve(root,'art-library/catalog.json'),'utf8'));
const publicItems=catalog.items.map(({id,name,grades})=>({id,name,grades}));
await writeFile(resolve(dir,'open-data-domain/catalog.mjs'),
  `// Public catalog and packaged portraits only.\nexport const catalog=${JSON.stringify({gradeNames:['普品','佳品','珍品','名品','传世品'],items:publicItems})};\nexport const portraits=Object.fromEntries(catalog.items.map(i=>[i.id,'open-data-domain/portraits/'+i.id+'.jpg']));\n`);
const out=resolve(dir,'native');await mkdir(resolve(out,'open-data-domain/portraits'),{recursive:true});
await build({entryPoints:[resolve(dir,'open-data-domain/entry.mjs')],bundle:true,format:'iife',platform:'browser',target:'es2020',
  outfile:resolve(out,'open-data-domain/index.js'),minify:true});
await build({entryPoints:[resolve(dir,'main-bridge.mjs')],bundle:true,format:'cjs',platform:'browser',target:'es2020',
  outfile:resolve(out,'album-bridge.js'),minify:true});
for(const item of publicItems){
  const target=resolve(out,`open-data-domain/portraits/${item.id}.jpg`);
  await copyFile(resolve(root,`art-library/assets/portraits/${item.id}.jpg`),target);
  // Native cards display portraits at 98px; retain 256px without changing originals.
  await promisify(execFile)('sips',['-Z','256','-s','formatOptions','82',target,'--out',target]);
}
await writeFile(resolve(out,'game-json配置片段.json'),JSON.stringify({openDataContext:'open-data-domain'},null,2));
await copyFile(resolve(dir,'README.md'),resolve(out,'README.md'));
console.log('Packaged native album bridge, open data bundle and',publicItems.length,'local portraits; no upload or cloud write.');
