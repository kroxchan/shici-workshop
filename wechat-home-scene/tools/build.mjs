import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {createRequire} from 'node:module';
const require=createRequire('/Users/bytedance/.local/share/dsh-game-studio/package.json');
const {build}=require('esbuild'),root='/Users/bytedance/game/wechat-home-scene';
await mkdir(root+'/reference',{recursive:true});
let original;
try{original=await readFile(root+'/reference/scene-motion.js','utf8');}
catch{
  const frozen=await readFile('/Users/bytedance/game/design/baselines/shici-home-reference.html','utf8');
  original=[...frozen.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].find(m=>m[1].includes('Scene animation could not start:'))?.[1];
  if(original)await writeFile(root+'/reference/scene-motion.js',original);
}
if(!original)throw new Error('Frozen original motion script not found');
// The algorithm is embedded unchanged. This small host only supplies its canvas,
// image readiness, phase and frame callbacks; there is no DOM in the native app.
await writeFile(root+'/src/original-motion.mjs',`
export async function createMotion(host,images){
  const layers=[],queue=[];let resolveReady;
  const ready=new Promise(resolve=>resolveReady=resolve);
  const app={dataset:{phase:'ready',view:'home'},classList:{contains:()=>false}};
  const backdrop=images['home-subjects.png'],hands=images['home-hands.png'];
  for(const image of [backdrop,hands]){if(!image.style)image.style={};image.decode=()=>Promise.resolve();image.after=c=>layers.push(c);}
  const document={hidden:false,getElementById:()=>app,querySelector:s=>s==='.home-subjects'?backdrop:hands,createElement:()=>{const c=host.createCanvas();if(!c.dataset)c.dataset={};c.setAttribute=()=>{};return c;}};
  const matchMedia=()=>({matches:false}),devicePixelRatio=host.dpr;
  const requestAnimationFrame=cb=>{queue.push(cb);resolveReady();};
  ${original}
  await ready;
  return{layers,paint:time=>{const q=queue.splice(0);q.forEach(cb=>cb(time));}};
}
`);
await build({entryPoints:[root+'/src/native.mjs'],bundle:true,format:'iife',platform:'browser',outfile:root+'/game.js'});
await writeFile(root+'/game.json',JSON.stringify({deviceOrientation:'portrait',showStatusBar:false,subpackages:[{name:'home',root:'packages/home/'}]},null,2));
await writeFile(root+'/project.config.json',JSON.stringify({
  description:'拾瓷工坊原布局首页验证场景',compileType:'game',appid:'wxfc0fd783a299d869',projectname:'shici-original-home',miniprogramRoot:'./',
  setting:{es6:true,minified:false,urlCheck:false},packOptions:{ignore:[
    ...['tools','src','tests','validation','reference','node_modules'].map(value=>({type:'folder',value})),
    ...['index.html','package.json','package-lock.json','validation.json','native-validation.json','README.md','验证结果.md'].map(value=>({type:'file',value}))
  ]}
},null,2));
await writeFile(root+'/packages/home/game.js','// Local homepage assets. Loaded before scene creation.\n');
console.log('Built native home scene');
