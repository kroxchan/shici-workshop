import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {readFile,readdir,stat} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';

const dir=dirname(fileURLToPath(import.meta.url)),root=resolve(dir,'..');
const frozen='/tmp/shici-full-work/source-v5';
const digest=value=>createHash('sha256').update(value).digest('hex');
const summary=await readFile(resolve(dir,'summary.mjs'));
assert.equal(digest(summary),digest(await readFile(resolve(frozen,'wechat-friend-album/summary.mjs'))));
const result=await build({entryPoints:[resolve(root,'src/native-friends.mjs')],bundle:true,
  write:false,format:'cjs',platform:'browser',target:'es2022',metafile:true,minify:true});
const main=result.outputFiles[0].text;
assert.equal(/getFriendCloudStorage|getUserCloudStorage|getUserInfo|getSharedCanvas|drawImage|getImageData|readPixels/.test(main),false);
const od=await readFile(resolve(dir,'index.js'),'utf8');
assert.equal(/require\(|import |setUserCloudStorage|removeUserCloudStorage|getOpenDataContext|DEMO_FRIENDS|DEMO_ALBUMS|getImageData|readPixels/.test(od),false);
const {openDataContext}=JSON.parse(await readFile(resolve(root,'game.json'),'utf8'));
assert.equal(openDataContext,'open-data-domain');
let assetsBytes=0;
const sharp=createRequire(import.meta.url)('/tmp/shici-full-work/deps/node_modules/sharp');
for (const folder of ['cabinets','portraits']) {
  const files=await readdir(resolve(dir,folder));
  assert.equal(files.length,folder==='cabinets'?7:14);
  for (const file of files) {
    const path=resolve(dir,folder,file);
    assetsBytes+=(await stat(path)).size;
    const metadata=await sharp(path).metadata();
    assert.ok(metadata.width && metadata.height);
    if (folder==='portraits') assert.equal(digest(await readFile(path)),
      digest(await readFile(resolve(frozen,'wechat-friend-album/native/open-data-domain/portraits',file))));
  }
}
assert.ok(assetsBytes<3*1024*1024,'Open-domain asset budget exceeded');
console.log(JSON.stringify({
  evidence:'CLI static build + asset decode; wx capability behavior is covered by mocks, not a device claim',
  mainBundleBytes:result.outputFiles[0].contents.length,openDomainBundleBytes:Buffer.byteLength(od),
  assetsBytes,requiredSDK:'>=3.6.6',sharedCanvasMode:'screenCanvas',
  mainFriendReadAPIs:0,mainSharedCanvasReads:0,ODCloudWrites:0,
  summarySHA256:digest(summary),realAccountCalls:0,guiActions:0,previewUploads:0
},null,2));
