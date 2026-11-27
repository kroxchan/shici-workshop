import {readFile,writeFile,mkdir,copyFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {createCanvas,loadImage} from '@napi-rs/canvas';
const root='/Users/bytedance/game/wechat-home-scene',out=root+'/validation';
await mkdir(out,{recursive:true});
const result=JSON.parse(await readFile(root+'/validation.json'));
const native=JSON.parse(await readFile(root+'/native-validation.json'));
const manifest=JSON.parse(await readFile(root+'/packages/home/manifest.json'));
const source=await readFile('/Users/bytedance/game/design/baselines/shici-home-reference.html');
if(createHash('sha256').update(source).digest('hex')!==manifest.sourceSha256)throw new Error('Frozen baseline hash mismatch');
const ranges=[];
for(const width of [390,375]){
  const samples=result.samples.filter(s=>s.width===width);
  ranges.push(`| ${width}×${samples[0].height}，DPR 1 | ${Math.min(...samples.map(s=>s.mae)).toFixed(4)}～${Math.max(...samples.map(s=>s.mae)).toFixed(4)} | ${Math.min(...samples.map(s=>s.changedOver8Percent)).toFixed(3)}%～${Math.max(...samples.map(s=>s.changedOver8Percent)).toFixed(3)}% |`);
  const height=samples[0].height,gap=12,margin=18;
  const canvas=createCanvas(width*3+gap*2+margin*2,height+100),c=canvas.getContext('2d');
  c.fillStyle='#f5f0e5';c.fillRect(0,0,canvas.width,canvas.height);c.fillStyle='#423f35';c.font='20px sans-serif';
  for(const [i,name]of ['original','native','diff'].entries()){
    c.fillText(['Original','Native scene renderer','Difference ×4'][i],margin+i*(width+gap),31);
    c.drawImage(await loadImage('/tmp/shici-home-validation/'+width+'-6600-'+name+'.png'),margin+i*(width+gap),48,width,height);
  }
  c.font='14px sans-serif';c.fillText(width+' × '+height+' · t = 6.600 s · DPR 1',margin,height+78);
  await writeFile(out+'/'+width+'-comparison.png',canvas.toBuffer('image/png'));
  for(const name of ['original','native'])await copyFile('/tmp/shici-home-validation/'+width+'-pressed-'+name+'.png',out+'/'+width+'-pressed-'+name+'.png');
}
const text=`# 首页适配验证结果

当前交付为独立首页适配验证版。布局使用原页面实测坐标，人物源代码保持原样；最终合成存在像素细节差异，尚未按“完全一致、零差异”验收通过。

基线文件：\`/Users/bytedance/game/design/baselines/shici-home-reference.html\`

SHA-256：\`${manifest.sourceSha256}\`

完整 Demo 在实施期间被其他工作更新过，因此此报告只比较上述冻结版本，未覆盖原网页。

## 已验证

- 原布局等比缩放、触摸命中、循环与延迟、按压曲线、后台暂停恢复共 5 项单元测试通过。
- 两种尺寸各 5 个时刻（6.000、6.600、7.250、8.500、10.800 秒），原网页与移植场景的人物离屏画布编码完全相同。
- 最终合成截图使用相同的时间、DPR 和入口状态；包含正常画面与开始修复按钮按压画面对照。
- 无 DOM 的 wx 宿主验证通过启动、分包、本地图片、触摸及后台事件检查；${native.onScreenCanvases} 个上屏 Canvas，${native.offscreenCanvases} 个离屏 Canvas。
- 主入口及配置 ${(native.mainBytes/1024).toFixed(1)} KiB；首页分包 ${(native.packageBytes/1024/1024).toFixed(2)} MiB。工具和开发依赖不进微信包。
- 微信开发者工具通过 CLI 打开成功。未上传、未发布。

## 最终合成差异

RGB 平均绝对误差按 0～255 计；“差异像素”指任一 RGB 通道绝对误差大于 8。下表记录实测，不把均值换算成像素相同率。

| 尺寸 | RGB 平均绝对误差 | 差异像素比例 |
|---|---:|---:|
${ranges.join('\n')}

剩余差异主要集中在图层边缘、透明度合成与动态画布缩放。375×812 使用源页面直接捕获的静态绘制结果；实时人物仍执行原算法。GPU 合成及像素吸附的尝试没有消除剩余差异，未将它们纳入交付。

390-comparison.png 和 375-comparison.png 从左到右为原网页、原生场景合成器、放大 4 倍的差分。

## 本轮边界

首页从画卷展开完成的状态开始。按钮输出路由事件，尚未接入完整材料夹、交易、图鉴或修复业务。盘片与扫光以 60Hz 时间采样合成局部帧；人物保留原 24Hz 网格变形，飞鸟按原路径与翼动周期运行。

微信工具内的实际运行画面没有通过 UI 采集；无 DOM 宿主结果不替代微信模拟器或真机图像验证。手机真机、DPR 2/3 视觉一致性尚未验证。微信原生胶囊可能覆盖原设置按钮，原坐标保留。
`;
await writeFile(root+'/验证结果.md',text);
console.log('Saved comparisons and validation report: '+out);
