import {createRequire} from 'node:module';
import {readFileSync,writeFileSync} from 'node:fs';
import {extractCabinetSource} from '../skin-preview/extract-cabinet-source.mjs';
import {prepareHandMask} from './prepare-hand-mask.mjs';
await extractCabinetSource();
await prepareHandMask();
const require=createRequire(import.meta.url);
let esbuild;
try {esbuild=require('esbuild');}
catch {esbuild=require('/Users/bytedance/.local/share/dsh-game-studio/node_modules/esbuild');}
await esbuild.build({
  entryPoints:[new URL('./src/viewer3d.mjs',import.meta.url).pathname],
  outfile:new URL('./assets/viewer3d.js',import.meta.url).pathname,
  bundle:true,format:'iife',minify:true,legalComments:'eof',loader:{'.jpg':'dataurl','.png':'dataurl'},
  banner:{js:'/*!\n'+readFileSync(new URL('./assets/THREE-LICENSE.txt',import.meta.url),'utf8')+'\n*/'},
  nodePaths:['/Users/bytedance/.local/share/dsh-game-studio/node_modules']
});
let html=readFileSync(new URL('./index.html',import.meta.url),'utf8');
const bundle=readFileSync(new URL('./assets/viewer3d.js',import.meta.url),'utf8');
const css=readFileSync(new URL('./scene.css',import.meta.url),'utf8');
const referenceCss=readFileSync(new URL('./reference-layout.css',import.meta.url),'utf8');
const interfaceCss=readFileSync(new URL('./interface-motion.css',import.meta.url),'utf8');
const js=readFileSync(new URL('./scene.js',import.meta.url),'utf8');
const motion=readFileSync(new URL('./scene-motion.js',import.meta.url),'utf8');
const repairCss=readFileSync(new URL('./repair.css',import.meta.url),'utf8');
const finishRevealCss=readFileSync(new URL('./finish-reveal.css',import.meta.url),'utf8');
html=html.replace('<link rel="stylesheet" href="scene.css">',()=>'<style>'+css+'</style>')
  .replace('<link rel="stylesheet" href="reference-layout.css">',()=>'<style>'+referenceCss+'</style>')
  .replace('<link rel="stylesheet" href="interface-motion.css">',()=>'<style>'+interfaceCss+'</style>')
  .replace('<link rel="stylesheet" href="repair.css">',()=>'<style>'+repairCss+'</style><style>'+finishRevealCss+'</style>')
  .replace('<script src="scene.js"></script>',()=>'<script>'+js+'</script>')
  .replace('<script src="scene-motion.js"></script>',()=>'<script>'+motion+'</script>');
for(const [filename,mime] of [['workshop-coherent.jpg','image/jpeg'],['workshop-backdrop.jpg','image/jpeg'],['home-subjects.png','image/png'],['scroll-head.png','image/png'],['scroll-roller.png','image/png'],['home-hands-clean.png','image/png'],['home-table-front.png','image/png'],['worktable.jpg','image/jpeg'],
  ...['primary','cabinet','market','wallet','settings'].map(name=>[name+'-control.png','image/png'])]){
  const data=readFileSync(new URL('./assets/'+filename,import.meta.url)).toString('base64');
  html=html.replaceAll('assets/'+filename,'data:'+mime+';base64,'+data);
}
writeFileSync(new URL('./拾瓷工坊-修复全流程Demo.html',import.meta.url),html.replace(
  '<script src="assets/viewer3d.js"></script>',
  ()=>'<script>'+bundle.replaceAll('</script','<\\/script')+'</script>'
));
console.log('Built 拾瓷工坊-修复全流程Demo.html');
writeFileSync(new URL('./拾瓷工坊-组合吸附与覆灰Demo.html',import.meta.url),
  readFileSync(new URL('./拾瓷工坊-修复全流程Demo.html',import.meta.url)));
writeFileSync(new URL('./拾瓷工坊-刮平与柔光抛光Demo.html',import.meta.url),
  readFileSync(new URL('./拾瓷工坊-修复全流程Demo.html',import.meta.url)));
