// Remove the old plate fringe from the original hand/brush foreground.
// Keep the original image and all coordinates for reproducible, local rebuilds.
import {createRequire} from 'node:module';
import {writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
const require=createRequire(new URL('../wechat-home-scene/package.json',import.meta.url));
const {createCanvas,loadImage}=require('@napi-rs/canvas');
export async function prepareHandMask(){
  const source=await loadImage(fileURLToPath(new URL('./assets/home-hands.png',import.meta.url)));
  const canvas=createCanvas(source.width,source.height),c=canvas.getContext('2d');c.drawImage(source,0,0);
  const image=c.getImageData(0,0,source.width,source.height),d=image.data;
  const mask=createCanvas(source.width,source.height),m=mask.getContext('2d');
  m.fillStyle='#fff';m.beginPath();
  m.moveTo(390,975);m.lineTo(482,975);m.lineTo(482,1025);
  m.lineTo(478,1028);m.lineTo(467,1031);m.lineTo(456,1037);
  m.lineTo(453,1035);m.lineTo(452,1045);m.lineTo(450,1050);
  m.lineTo(447,1043);m.lineTo(447,1033);m.lineTo(432,1036);
  m.lineTo(420,1032);m.lineTo(390,1020);m.closePath();m.fill();
  const shape=m.getImageData(0,0,source.width,source.height).data;
  for(let y=1030;y<1093;y++)for(let x=380;x<483;x++){
    const i=(y*source.width+x)*4;
    const finger=x>=432,brush=x<432&&y>=1044;
    if(finger)d[i+3]=Math.round(d[i+3]*shape[i+3]/255);
    // Warm skin and brown brush strokes remain; cool porcelain fringe does not.
    if((finger&&y>=1032||brush)&&d[i]-d[i+2]<18)d[i+3]=0;
  }
  c.putImageData(image,0,0);
  await writeFile(new URL('./assets/home-hands-clean.png',import.meta.url),canvas.toBuffer('image/png'));
}
if(process.argv[1]===fileURLToPath(import.meta.url))await prepareHandMask();
