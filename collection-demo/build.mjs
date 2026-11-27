import {createRequire} from 'node:module';
import {readFile,writeFile,mkdir,copyFile} from 'node:fs/promises';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {extractCabinetSource} from '../skin-preview/extract-cabinet-source.mjs';
const root=dirname(fileURLToPath(import.meta.url)),home=resolve(root,'../ui-concept');
const require=createRequire(import.meta.url),nodePaths=['/Users/bytedance/.local/share/dsh-game-studio/node_modules'];
const {build}=require(require.resolve('esbuild',{paths:[root,...nodePaths]}));
await mkdir(resolve(root,'assets'),{recursive:true});
await extractCabinetSource();
const result=await build({
  absWorkingDir:root,entryPoints:['src/main.mjs'],outfile:'assets/demo.js',
  bundle:true,format:'iife',platform:'browser',target:'es2022',nodePaths,
  minify:true,legalComments:'inline',metafile:true,logLevel:'info'
});
const externals=Object.values(result.metafile.outputs).flatMap(o=>o.imports.filter(i=>i.external));
if(externals.length)throw new Error('Standalone script contains external imports.');
const script=s=>s.replace(/<\/script/gi,'<\\/script');
const json=s=>JSON.stringify(s).replaceAll('<','\\u003c');
const art={};
for(const filename of ['workshop-coherent.jpg','scroll-head.png','primary-control.png','worktable.jpg']){
  const bytes=await readFile(resolve(home,'assets',filename)),mime=filename.endsWith('.jpg')?'image/jpeg':'image/png';
  art[filename]=`data:${mime};base64,${bytes.toString('base64')}`;
  await copyFile(resolve(home,'assets',filename),resolve(root,'assets',filename));
}
let css=await readFile(resolve(root,'styles.css'),'utf8');
for(const [filename,data] of Object.entries(art))css=css.replaceAll(`./assets/${filename}`,data);
const js=script(await readFile(resolve(root,'assets/demo.js'),'utf8'));
let roomHTML=(await readFile(resolve(root,'index.html'),'utf8'))
  .replace('<link rel="stylesheet" href="./styles.css">',()=>`<style>${css}</style>`)
  .replace('<script type="module" src="./assets/demo.js"></script>',()=>`<script>window.__COLLECTION_ART=${json(art)};</script><script>${js}</script>`);
for(const [filename,data] of Object.entries(art))roomHTML=roomHTML.replaceAll(`./assets/${filename}`,data);
// Keep the existing approved homepage markup, original art, motion and viewer.
let html=await readFile(resolve(home,'index.html'),'utf8');
for(const filename of ['scene.css','reference-layout.css','interface-motion.css']){
  const text=await readFile(resolve(home,filename),'utf8');
  html=html.replace(`<link rel="stylesheet" href="${filename}">`,()=>`<style>${text}</style>`);
}
for(const filename of ['assets/viewer3d.js','scene.js','scene-motion.js']){
  let text=await readFile(resolve(home,filename),'utf8');
  if(filename==='scene.js')text=text.replace('  const art=kind=>{','  window.__WORKSHOP_VIEWER_PAUSE=value=>{viewer?.setPaused(value);if(!value)viewer?.renderNow();};\n  const art=kind=>{');
  html=html.replace(`<script src="${filename}"></script>`,()=>`<script>${script(text)}</script>`);
}
for(const [filename,mime] of [
  ['workshop-coherent.jpg','image/jpeg'],['workshop-backdrop.jpg','image/jpeg'],
  ['home-subjects.png','image/png'],['scroll-head.png','image/png'],['scroll-roller.png','image/png'],
  ['home-hands.png','image/png'],['home-table-front.png','image/png'],['worktable.jpg','image/jpeg'],
  ...['primary','cabinet','market','wallet','settings'].map(name=>[`${name}-control.png`,'image/png'])
]){
  const bytes=await readFile(resolve(home,'assets',filename));
  html=html.replaceAll(`assets/${filename}`,`data:${mime};base64,${bytes.toString('base64')}`);
}
const gatewayCSS=await readFile(resolve(root,'gateway.css'),'utf8');
const gatewayJS=await readFile(resolve(root,'gateway.js'),'utf8');
html=html.replace('</head>',()=>`<style>${gatewayCSS}</style></head>`);
html=html.replace('    <div class="modal" id="modal" hidden>',()=>`    <div id="collection-route" hidden><iframe id="collection-viewport" title="拾瓷工坊藏品室"></iframe></div><div id="collection-curtain" aria-hidden="true"></div>\n    <div class="modal" id="modal" hidden>`);
html=html.replace('</body>',()=>`<script>document.getElementById('collection-viewport').srcdoc=${json(roomHTML)};</script><script>${script(gatewayJS)}</script></body>`);
html=html.replace('<title>拾瓷工坊 · 画卷开场 Demo</title>','<title>拾瓷工坊 · 主页到藏品册 Demo</title>');
await writeFile(resolve(root,'拾瓷工坊-主页到藏品册Demo.html'),html);
await writeFile(resolve(root,'拾瓷工坊-藏品室与成就Demo.html'),html);
await writeFile(resolve(root,'藏品室内部页.html'),roomHTML);
console.log(`Built homepage → collection → homepage demo (${(Buffer.byteLength(html)/1024/1024).toFixed(2)} MB), original approved art and animation embedded.`);
