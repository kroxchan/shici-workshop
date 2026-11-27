import { createServer } from 'node:http';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { resolve, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const root = dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const { chromium } = require('/Users/bytedance/.local/share/dsh-game-studio/node_modules/playwright-core');
const catalog = JSON.parse(await readFile(resolve(root,'catalog.json'),'utf8'));
const idFlag=process.argv.find(x=>x.startsWith('--ids='));
const selectedIds=idFlag?new Set(idFlag.slice(6).split(',')):null;
const types={'.html':'text/html','.js':'text/javascript','.json':'application/json','.css':'text/css','.png':'image/png','.jpg':'image/jpeg'};
const server=createServer(async(req,res)=>{
  try {
    const path=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));
    if(!path.startsWith(root+'/'))throw new Error('path');
    res.setHeader('Content-Type',types[extname(path)]||'application/octet-stream');
    res.end(await readFile(path));
  } catch {res.statusCode=404;res.end('Not found');}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:{width:1440,height:1080},deviceScaleFactor:1});
const errors=[];
page.on('pageerror',e=>errors.push(e.message));
const saveData=async(path,url)=>writeFile(path,Buffer.from(url.split(',')[1],'base64'));
const captureArtifact=()=>page.evaluate(()=>{
  const api=window.__assetPreview;
  const furniture=api.scene.children.filter(o=>o.isMesh);
  const visibility=furniture.map(o=>o.visible);
  furniture.forEach(o=>o.visible=false);
  const png=api.capture();
  furniture.forEach((o,i)=>o.visible=visibility[i]);
  return png;
});
const saveGLB=async(path,options)=> {
  const data=await page.evaluate(async options=>{
    const buffer=await window.__assetPreview.exportGLB(options);
    const url=await new Promise(r=>{const f=new FileReader();f.onload=()=>r(f.result);f.readAsDataURL(new Blob([buffer]));});
    return url;
  },options);
  await saveData(path,data);
};
async function run() {
try {
  await page.goto(`http://127.0.0.1:${server.address().port}/index.html`);
  await page.waitForFunction(()=>window.__assetPreview);
  await page.evaluate(()=>window.__assetPreview.ready);
  await page.screenshot({path:resolve(root,'预览-桌面.png'),fullPage:true});
  if(process.argv.includes('--inspect')) {
    console.log(JSON.stringify(await page.evaluate(()=>({current:window.__assetPreview.current(),textures:window.__assetPreview.getModel().textures.map(t=>({name:t.name,width:t.image?.width})),errors:document.querySelector('#stage-message')?.textContent}))));
  } else {
    for(const dir of ['models','fragments','animations','textures','thumbnails','comparisons','details','silhouettes'])await mkdir(resolve(root,'assets',dir),{recursive:true});
    if(process.argv.includes('--animation-only')) {
      for(const item of catalog.items)for(const grade of item.grades) {
        await page.evaluate(async({id,grade})=>{await window.__assetPreview.load(id,grade);window.__assetPreview.setState({spread:1,dirt:0,seam:0,polish:1});},{id:item.id,grade});
        await saveGLB(resolve(root,'assets/animations',`${item.id}_G${grade}_assembly.glb`),{animations:true});
        console.log(`ANIMATION ${item.id}_G${grade}`);
      }
      return;
    }
    for(const category of catalog.categories) {
      const svg=await readFile(resolve(root,`assets/categories/${category.id}.svg`),'utf8');
      const png=await page.evaluate(async svg=>{
        const img=new Image();img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);await img.decode();
        const canvas=document.createElement('canvas');canvas.width=canvas.height=512;canvas.getContext('2d').drawImage(img,0,0,512,512);return canvas.toDataURL();
      },svg);
      await saveData(resolve(root,`assets/categories/${category.id}.png`),png);
    }
    const existing=selectedIds?JSON.parse(await readFile(resolve(root,'export-manifest.json'),'utf8')).variants:[];
    const manifest=existing.filter(entry=>!selectedIds.has(entry.key.split('_')[0]));
    for(const item of catalog.items.filter(item=>!selectedIds||selectedIds.has(item.id)))for(const grade of item.grades) {
      const key=`${item.id}_G${grade}`;
      await page.evaluate(async({id,grade})=>{await window.__assetPreview.load(id,grade);window.__assetPreview.setState({spread:0,dirt:0,seam:0,polish:1});window.__assetPreview.resetView();},{id:item.id,grade});
      await page.waitForFunction(()=>document.querySelector('#stage-message')?.hidden===true);
      const png=await captureArtifact();
      await saveData(resolve(root,'assets/thumbnails',key+'.png'),png);
      await saveGLB(resolve(root,'assets/models',key+'.glb'),{animations:false});
      const textures=await page.evaluate(()=>window.__assetPreview.getModel().textures.filter(t=>t.image?.toDataURL).map(t=>({name:t.name,data:t.image.toDataURL('image/png')})));
      for(const t of textures)await saveData(resolve(root,'assets/textures',`${key}_${t.name.replace(/[^a-zA-Z0-9_-]/g,'_')}.png`),t.data);
      // Stable viewing direction, framing expands to accommodate separated fragments.
      await page.evaluate(()=>window.__assetPreview.setState({spread:.48,dirt:1,seam:1,polish:0}));
      await saveData(resolve(root,'assets/comparisons',key+'_before.png'),await captureArtifact());
      await saveData(resolve(root,'assets/comparisons',key+'_after.png'),png);
      await page.evaluate(()=>window.__assetPreview.setState({spread:1,dirt:0,seam:1,polish:0}));
      await saveGLB(resolve(root,'assets/fragments',key+'_fragments.glb'),{animations:false});
      await saveGLB(resolve(root,'assets/animations',key+'_assembly.glb'),{animations:true});
      const info=await page.evaluate(()=>{const a=window.__assetPreview.getModel();let triangles=0;a.root.traverse(o=>{if(o.isMesh&&!o.name.includes('soil'))triangles+=(o.geometry.index?.count??o.geometry.getAttribute('position').count)/3;});return{pieces:a.pieces.map(p=>({name:p.group.name,home:p.home.toArray()})),triangles,textures:a.textures.length};});
      manifest.push({key,...info});
      await writeFile(resolve(root,'export-manifest.json'),JSON.stringify({variants:manifest,errors},null,2));
      console.log(`EXPORTED ${key}: ${info.pieces.length} pieces / ${textures.length} texture maps`);
    }
    await page.evaluate(()=>window.__assetPreview.load('C001',3));
    await page.screenshot({path:resolve(root,'预览-桌面.png'),fullPage:true});
    await page.setViewportSize({width:390,height:844});
    await page.screenshot({path:resolve(root,'预览-手机.png'),fullPage:true});
    console.log(`COMPLETE ${manifest.length} variants; page errors ${errors.length}`);
    if(errors.length)throw new Error(errors.join('\n'));
  }
} finally {await browser.close();await new Promise(r=>server.close(r));}
}
await run();
