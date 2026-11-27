import vm from 'node:vm';
import assert from 'node:assert/strict';
import {readFile,writeFile,readdir,stat} from 'node:fs/promises';
import {readFileSync} from 'node:fs';
import {createCanvas,Image} from '@napi-rs/canvas';
const root='/Users/bytedance/game/wechat-home-scene';
let canvasCount=0,ready,failed;
const readyPromise=new Promise((resolve,reject)=>{ready=resolve;failed=reject;});
const callbacks={},logs=[],frames=[];
const wx={
  createCanvas:()=>{canvasCount++;return createCanvas(390,844);},
  createImage:()=>new Image(),
  getWindowInfo:()=>({windowWidth:390,windowHeight:844,pixelRatio:1}),
  loadSubpackage:opts=>{assert.equal(opts.name,'home');opts.success();},
  getFileSystemManager:()=>({readFileSync:(path,encoding)=>readFileSync(root+'/'+path,encoding)}),
};
for(const event of ['TouchStart','TouchEnd','TouchCancel','Hide','Show','WindowResize'])wx['on'+event]=cb=>callbacks[event]=cb;
// Native images load from local package paths, with no network or browser globals.
wx.createImage=()=>{
  const image=new Image(),descriptor=Object.getOwnPropertyDescriptor(Image.prototype,'src');
  Object.defineProperty(image,'src',{set(path){descriptor.set.call(image,root+'/'+path);},get(){return descriptor.get.call(image);}});
  return image;
};
let now=6000;
const sandbox={wx,performance:{now:()=>now},requestAnimationFrame:cb=>frames.push(cb),console:{info:(...a)=>{logs.push(a);if(a[0]==='[home:ready]')ready();},error:(...a)=>failed(new Error(a.join(' ')))}};
sandbox.GameGlobal=sandbox;
vm.runInNewContext(await readFile(root+'/game.js','utf8'),sandbox,{timeout:5000});
await Promise.race([readyPromise,new Promise((_,reject)=>setTimeout(()=>reject(new Error('Native boot timed out')),15000))]);
assert.equal('document'in sandbox,false);assert.equal('window'in sandbox,false);
const scene=sandbox.__homeScene;assert.ok(scene);
for(const t of [6000,7250,8500,10800])scene.render(t);
callbacks.TouchStart({changedTouches:[{clientX:200,clientY:680}]});
scene.render(11000);
callbacks.TouchEnd({changedTouches:[{clientX:200,clientY:680}]});
assert.ok(logs.some(a=>a[0]==='[home:route]'&&a[1]==='primary'));
callbacks.Hide();now=30000;callbacks.Show();scene.tick(30500);
assert.equal(canvasCount,8); // First canvas is on-screen; two motion and five feedback canvases remain off-screen.
let packageBytes=0;
for(const file of await readdir(root+'/packages/home'))packageBytes+=(await stat(root+'/packages/home/'+file)).size;
const mainBytes=(await stat(root+'/game.js')).size+(await stat(root+'/game.json')).size;
assert.ok(mainBytes<4*1024*1024);assert.ok(mainBytes+packageBytes<30*1024*1024);
const result={dom:false,network:false,onScreenCanvases:1,offscreenCanvases:canvasCount-1,boot:true,touch:true,lifecycle:true,mainBytes,packageBytes,logs};
await writeFile(root+'/native-validation.json',JSON.stringify(result,null,2));
console.log(JSON.stringify(result,null,2));
