import {build} from 'esbuild';
import {readFile, writeFile} from 'node:fs/promises';
const globals=['window','document','Image','navigator','localStorage','parent','matchMedia','devicePixelRatio','performance','innerWidth','innerHeight','structuredClone','globalThis'];
await build({entryPoints:['open-data-domain/entry.mjs'],outfile:'open-data-domain/index.js',
  bundle:true,format:'iife',platform:'browser',target:'es2020',minify:true});
await build({entryPoints:['src/native.mjs'],outfile:'runtime.js',bundle:true,format:'iife',target:'es2022',minify:true,
  banner:{js:'(function('+globals.join(',')+'){'},
  footer:{js:'})('+globals.map(name=>'GameGlobal.__shiciHost.'+name).join(',')+');'}});
await writeFile('game.js',(await readFile('native-prefix.js','utf8'))+"\nrequire('./runtime.js');\n");
