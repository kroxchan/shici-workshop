import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdir, readFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import test from 'node:test';

const require = createRequire(import.meta.url);
const root = resolve(import.meta.dirname, '..');
const config = JSON.parse(await readFile(join(root, '../.trae/mcp.json'), 'utf8'));
let playwright;
try { playwright = require('playwright-core'); }
catch (_) {
  playwright = require(join(config.mcpServers['dsh-game-studio'].env.DSH_GAME_STUDIO_ROOT,
                            'node_modules/playwright-core'));
}
const output = '/Users/bytedance/.local/share/dsh-game-studio-tooling/repair-ui-check';
await mkdir(output, { recursive: true });

test('实际拖动清洗与刷新恢复；流拍改价；成交再购买；双击不重复扣款', { timeout: 60000 }, async () => {
  const browser = await playwright.chromium.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true
  });
  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 },
                                               deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    const page = await context.newPage();
    const errors = [], external = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('request', req => { if (/^https?:/.test(req.url())) external.push(req.url()); });
    await page.goto(pathToFileURL(join(root, 'dist/index.html')).href);
    await page.waitForFunction(() => !!window.__repairDebug);
    async function state() { return page.evaluate(() => window.__repairDebug.state()); }
    async function click(label, double = false) {
      const button = await page.evaluate(label =>
        window.__repairDebug.buttons().find(b => b.label === label), label);
      assert.ok(button, '按钮存在：' + label);
      await page.mouse.click(button.x + button.w / 2, button.y + button.h / 2,
                             { clickCount: double ? 2 : 1 });
    }
    async function drag(from, to) {
      await page.mouse.move(from.x, from.y);
      await page.mouse.down();
      await page.mouse.move(to.x, to.y, { steps: 8 });
      await page.mouse.up();
    }
    await click('拾起第一批碎片');
    for (let i = 0; i < 6; i++) {
      const s = await state();
      const p = s.artifact.pieces[i];
      if (i === 0) {
        await page.mouse.move(p.x, p.y); await page.mouse.down();
        await page.dispatchEvent('canvas#game', 'pointerdown', { pointerId: 77, clientX: 200, clientY: 300, button: 0 });
        await page.dispatchEvent('canvas#game', 'pointermove', { pointerId: 77, clientX: 350, clientY: 580, button: 0 });
        const untouched = await state();
        assert.equal(untouched.artifact.pieces[0].x, p.x, '第二根手指不能移动第一根的碎片');
        assert.equal(untouched.artifact.pieces[0].y, p.y);
        await page.dispatchEvent('canvas#game', 'pointerup', { pointerId: 77, clientX: 350, clientY: 580, button: 0 });
        await page.mouse.move(p.x, 679, { steps: 8 }); await page.mouse.up();
        await page.waitForFunction(() => window.__repairDebug.poses().progress.value >= 1/6-0.0001);
      } else await drag({ x: p.x, y: p.y }, { x: p.x, y: 679 });
    }
    assert.equal((await state()).stage, 'clean');
    const before = await state();
    await drag({ x: 360, y: 310 }, { x: 358, y: 330 });
    assert.deepEqual((await state()).artifact.pieces[0].clean, before.artifact.pieces[0].clean);
    const local = await page.evaluate(() => {
      const model = window.__repairDebug.model;
      const point = model.geometry(0).pieces[0].cells[Math.floor(model.geometry(0).pieces[0].cells.length / 2)];
      return window.__repairDebug.localPoint(point);
    });
    await drag(local, { x: local.x + 24, y: local.y + 12 });
    const washed = await state();
    assert.ok(washed.artifact.pieces[0].clean.some(Boolean));
    await page.screenshot({ path: join(output, 'cleaning.png') });
    await page.reload();
    await page.waitForFunction(() => !!window.__repairDebug);
    assert.deepEqual((await state()).artifact.pieces[0].clean, washed.artifact.pieces[0].clean);
    await page.evaluate(async()=>{
      for(let i=0;i<1000&&window.__gameState().stage!=='assemble';i++){
        window.__autoplay();await new Promise(requestAnimationFrame);
      }
    });
    await page.waitForFunction(()=>{
      const d=window.__repairDebug,p=d.state().artifact.pieces[0],v=d.poses().selected;
      return !d.motion().transition&&Math.abs(v.x-p.x)<.01&&Math.abs(v.y-p.y)<.01;
    });
    await page.screenshot({path:join(output,'assembly.png')});
    const loose=(await state()).artifact.pieces[0];
    await drag({x:loose.x,y:loose.y},{x:330,y:300});
    const regrab=await page.evaluate(()=>{
      const d=window.__repairDebug,v=d.poses().selected;
      d.pointer.press(v.x,v.y);
      const p=d.state().artifact.pieces[0];
      d.pointer.release(true);
      return {visible:{x:v.x,y:v.y},grabbed:{x:p.x,y:p.y}};
    });
    assert.deepEqual(regrab.grabbed,regrab.visible,'归位动画中按可见位置重新抓取，工件不会跳到隐藏目标');
    const completed = await page.evaluate(async () => {
      for (let i = 0; i < 1600; i++) {
        if (window.__gameState().stage === 'finished') return window.__gameState();
        window.__autoplay();
        await new Promise(requestAnimationFrame);
      }
      throw new Error('自动操作未完成修复：' + JSON.stringify(window.__gameState()));
    });
    assert.equal(completed.stage, 'finished');
    const motion = await page.evaluate(() => window.__repairDebug.motion());
    assert.ok(motion.events > 12, '修复实际触发换片、吸合和工序过渡');
    const workButtons = await page.evaluate(() => window.__repairDebug.buttons().map(b=>b.label));
    assert.ok(!workButtons.includes('左转') && !workButtons.includes('撤回'));
    await page.waitForFunction(() => !window.__repairDebug.motion().transition);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.waitForFunction(() => window.__repairDebug.motion().reduced);
    assert.equal(await page.evaluate(()=>window.__repairDebug.motion().flies),0);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.waitForFunction(() => !window.__repairDebug.motion().reduced);
    await page.screenshot({ path: join(output, 'finished.png') });
    await click('为它定价，送去拍卖');
    await click('输入金额');
    await click('清空');
    await click('使用这个底价');
    await click('确认底价，开始拍卖');
    assert.equal((await state()).stage, 'finished', '空底价不能送拍');
    await click('输入金额');
    await click('1'); await click('3'); await click('0');
    await click('使用这个底价');
    await click('确认底价，开始拍卖');
    await page.waitForFunction(() => window.__gameState().stage === 'finished');
    const failed = await state();
    assert.equal(failed.balance, 0);
    assert.equal(failed.artifact.id, 1);
    assert.equal(failed.auction.price, 0);
    await click('为它定价，送去拍卖');
    await click('输入金额'); await click('清空'); await click('8'); await click('0');
    await click('使用这个底价');
    await click('确认底价，开始拍卖');
    await click('加速看完');
    await page.waitForFunction(() => window.__gameState().stage === 'sold');
    assert.equal((await state()).balance, 110);
    await page.waitForFunction(() => !window.__repairDebug.motion().transition);
    await page.screenshot({ path: join(output, 'auction-result.png') });
    await page.reload();
    await page.waitForFunction(() => !!window.__repairDebug);
    assert.equal((await state()).balance, 110);
    assert.equal((await state()).records.filter(r => r.sold).length, 1);
    await click('去市场，挑下一批碎片');
    await page.waitForFunction(() => !window.__repairDebug.motion().transition);
    await page.screenshot({ path: join(output, 'market.png') });
    await click('观察碎片');
    await click('买下这批碎片', true);
    const next = await state();
    assert.equal(next.artifact.id, 2);
    assert.equal(next.balance, 55);
    assert.equal(next.stage, 'clean');
    await page.setViewportSize({ width: 720, height: 960 });
    const bounds = await page.locator('canvas#game').boundingBox();
    assert.equal(Math.round(bounds.width), 720);
    assert.equal(Math.round(bounds.height), 960);
    await page.screenshot({ path: join(output, 'desktop.png') });
    assert.deepEqual(errors, []);
    assert.deepEqual(external, []);
    console.log(JSON.stringify({
      result: 'PASS', stage: next.stage, artifactId: next.artifact.id, balance: next.balance,
      pageErrors: errors, externalRequests: external, screenshots: output
    }));
    await context.close();
  } finally { await browser.close(); }
});

test('点一下拾取；修复只保留按需提示；减少动态效果也能完成全件', { timeout: 45000 }, async () => {
  const browser = await playwright.chromium.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true
  });
  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 },
      reducedMotion: 'reduce' });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(pathToFileURL(join(root, 'dist/index.html')).href);
    await page.mouse.click(195, 779);
    for (let i=0;i<6;i++) {
      const p = await page.evaluate(i=>window.__repairDebug.state().artifact.pieces[i], i);
      await page.mouse.click(p.x,p.y);
    }
    assert.equal(await page.evaluate(()=>window.__gameState().stage), 'clean');
    const controls = await page.evaluate(()=>window.__repairDebug.buttons().map(b=>b.label));
    assert.deepEqual(controls, ['···','提示']);
    assert.deepEqual(await page.evaluate(()=>window.__repairDebug.motion()),
      { events:0, transition:false, flies:0, reduced:true });
    await page.evaluate(async()=>{
      for(let i=0;i<400&&window.__gameState().stage!=='assemble';i++){
        window.__autoplay();await new Promise(requestAnimationFrame);
      }
    });
    assert.equal(await page.evaluate(()=>window.__gameState().stage),'assemble');
    await page.evaluate(()=>{
      for(let i=0;i<1000;i++)window.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight'}));
    });
    assert.equal(await page.evaluate(()=>window.__repairDebug.state().artifact.pieces[0].x),356);
    await page.reload();
    await page.waitForFunction(()=>!!window.__repairDebug);
    assert.equal(await page.evaluate(()=>window.__gameState().stage),'assemble','长按方向键后仍恢复原修复进度');
    const joinedByKeys = await page.evaluate(()=>{
      window.dispatchEvent(new KeyboardEvent('keydown',{key:'R',shiftKey:true}));
      for(let i=0;i<150;i++){
        const s=window.__repairDebug.state(),p=s.artifact.pieces[0];
        if(p.joined)return s.selected;
        const c=window.__repairDebug.model.geometry(0).pieces[0].centroid;
        const dx=s.group.x+c.x-p.x,dy=s.group.y+c.y-p.y;
        const key=Math.abs(dx)>Math.abs(dy)?(dx>0?'ArrowRight':'ArrowLeft'):(dy>0?'ArrowDown':'ArrowUp');
        window.dispatchEvent(new KeyboardEvent('keydown',{key}));
      }
      return -1;
    });
    assert.equal(joinedByKeys,1,'键盘拼好后自动选择下一块碎片');
    const result = await page.evaluate(async()=>{
      for(let i=0;i<800;i++){
        if(window.__gameState().stage==='finished')return window.__gameState().stage;
        window.__autoplay();await new Promise(requestAnimationFrame);
      }
      return window.__gameState().stage;
    });
    assert.equal(result,'finished');
    assert.deepEqual(errors,[]);
    await context.close();
  } finally { await browser.close(); }
});
