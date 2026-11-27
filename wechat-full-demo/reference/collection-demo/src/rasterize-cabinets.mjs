import {mkdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {THEMES,cabinetSVG,cabinetDoorsSVG} from './cabinet-skins.mjs';

const require=createRequire(import.meta.url);
const sharp=require(process.env.SHARP_MODULE||'/tmp/shici-full-work/deps/node_modules/sharp');
const directory=fileURLToPath(new URL('../../../packages/art/',import.meta.url));
const manifest={
  version:1,coordinateSpace:{width:390,height:844,scale:2},
  cabinetCrop:{x:12,y:205,width:366,height:510},
  doorCoordinateSpace:{width:170,height:340,scale:2},
  rewardThemes:{R001:'shapes',R003:'ceramic',R005:'pottery',R007:'jade',R009:'bronze',R010:'legacy'},
  themes:{}
};
await mkdir(directory,{recursive:true});
for(const theme of THEMES){
  const svg=cabinetSVG(theme.key,{prefix:`asset-${theme.key}`,label:' ',artifacts:false});
  const doors=cabinetDoorsSVG(theme.key,`doors-${theme.key}`);
  const cabinet=`cabinet-${theme.key}.png`,door=`cabinet-doors-${theme.key}.png`;
  const preview=`cabinet-preview-${theme.key}.png`;
  const image=await sharp(Buffer.from(svg)).resize(780,1688).png().toBuffer();
  await writeFile(`${directory}/${cabinet}`,image);
  await sharp(Buffer.from(doors)).resize(340,680).png().toFile(`${directory}/${door}`);
  await sharp(image).extract({left:24,top:410,width:732,height:1020}).png().toFile(`${directory}/${preview}`);
  manifest.themes[theme.key]={
    name:theme.name,cabinet:`packages/art/${cabinet}`,doors:`packages/art/${door}`,
    preview:`packages/art/${preview}`,ink:theme.ink,
    sourceSHA256:createHash('sha256').update(svg).digest('hex')
  };
}
await writeFile(`${directory}/cabinet-skins.json`,JSON.stringify(manifest,null,2)+'\n');
console.log(`Rasterized ${THEMES.length} cabinets, doors and artifact-free previews into ${directory}`);
