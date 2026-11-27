import {CollectionRoom,ArtifactViewer} from './room.mjs';
import {items,gradeNames,categories,state,summary,collected,totalRepairs,achievements,progress,status,claim,addDemoRecord,reset,persist,canPersist,friendMode} from './state.mjs';
import catalog from '../../art-library/catalog.json';
import {cabinetPages} from './shelf-pages.mjs';
import {THEMES,cabinetSVG} from './cabinet-skins.mjs';
import {selectRecord,recordCondition} from './collection-records.mjs';
import {conditionAppearance,conditionLabel} from '../../repair-module/src/condition-appearance.mjs';
const asset=path=>window.__COLLECTION_ASSETS?.[path];
const $=id=>document.getElementById(id);
const fmt=n=>n.toLocaleString('zh-CN');
const themes={original:'原木陈列',ceramic:'青花相映',pottery:'远古彩绘',jade:'玉色温润',bronze:'铜纹有声',shapes:'盘碗瓶主题',legacy:'传世纪念陈列'};
// Book covers remain actual reward assets; these six grants dress the cabinet.
const skinRewards={R001:'shapes',R003:'ceramic',R005:'pottery',R007:'jade',R009:'bronze',R010:'legacy'};
const themeDetails=Object.fromEntries(THEMES.map(t=>[t.key,t]));
const shelfCopy=['平常器物，也值得修好','温润成器 · 留住日常之美','珍藏一抹重见的光','名器入室 · 细看匠心','传世之作 · 静待相逢'];
let activeGrade=3,taskFilter='all',categoryFilter='all',room,viewer,toastTimer,returnFocus,drawerKind,closingTimer,activeItemId,activeRecordId;
if(friendMode){
  activeGrade=state.records.length?Math.max(...state.records.map(r=>r.grade)):3;
  for(const id of ['wallet','achievement-button','demo-controls'])$(id).hidden=true;
  document.querySelector('.heading h1').textContent=`${state.name}的藏品册`;
  document.querySelector('.heading small').textContent='好友公开留影 · 只读浏览';
  document.querySelector('#room-caption span').textContent='每种器物最高品级 · 与工坊相同的陈列柜';
}
const cabinetByGrade=[0,0,0,0,0];
function escape(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function cabinetPreview(theme,prefix,large=false){
  const holder=document.createElement('div');holder.innerHTML=cabinetSVG(theme,{prefix,artifacts:false});
  const svg=holder.firstElementChild;
  svg.setAttribute('viewBox','12 205 366 510');
  svg.setAttribute('aria-label',`${themes[theme]}陈列柜预览`);
  svg.style.cssText=large?'display:block;width:100%;height:245px':'display:block;width:45px;height:63px;flex-shrink:0';
  return svg.outerHTML;
}
function rewardPreview(reward,large=false){
  const theme=skinRewards[reward.id];
  if(theme)return cabinetPreview(theme,`reward-${large?'detail':'thumb'}-${reward.id}`,large);
  return asset(reward.file)?`<img src="${asset(reward.file)}" alt="${large?escape(reward.name):''}">`:'';
}
function notify(text){$('toast').textContent=text;$('toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('show'),3200);}
function updateUI(){
  $('coins').textContent=fmt(state.coins);
  if(!friendMode&&parent!==window&&!window.__COLLECTION_LEDGER_SNAPSHOT)parent.postMessage({type:'collection-coins',coins:state.coins},'*');
  $('room-stats').textContent=`已点亮 ${collected().length} / ${items.length} 种 · 修复 ${totalRepairs()} 次`;
  const ready=achievements.filter(a=>status(a)==='ready').length;
  $('ready-count').textContent=ready||'';
  $('achievement-button').setAttribute('aria-label',`修复成就，${ready}项奖励可领取`);
  $('grades').innerHTML=gradeNames.map((name,i)=>`<button data-grade="${i+1}" class="${activeGrade===i+1?'active':''}" aria-pressed="${activeGrade===i+1}">${asset(`assets/grades/G${i+1}.png`)?`<img src="${asset(`assets/grades/G${i+1}.png`)}" alt="" style="height:14px;width:14px;object-fit:contain;vertical-align:middle">`:''}${name}<i>${items.filter(item=>summary(item.id).heldBest===i+1).length} 种</i></button>`).join('');
  $('shelf-name').textContent=`${gradeNames[activeGrade-1]}架`;
  $('shelf-subtitle').textContent=shelfCopy[activeGrade-1];
  $('shelf-count').textContent=`${items.filter(i=>summary(i.id).heldBest===activeGrade).length} 种在藏 · 仅陈列未售文物`;
  if(friendMode){
    $('room-stats').textContent=`已点亮 ${collected().length} / ${items.length} 种 · 公开留影`;
    $('shelf-count').textContent=`${items.filter(i=>summary(i.id).heldBest===activeGrade).length} 种公开留影 · ${themes[state.theme]}`;
  }
  const pages=cabinetPages(items,state.records,activeGrade);
  const page=cabinetByGrade[activeGrade-1]=Math.min(cabinetByGrade[activeGrade-1],pages.length-1);
  $('hint').textContent=`${gradeNames[activeGrade-1]} · 第 ${page+1} / ${pages.length} 柜 · ${state.theme==='original'?'左右翻柜':themes[state.theme]}`;
  $('prev').disabled=page===0;$('next').disabled=page===pages.length-1;
  room?.select(activeGrade,page);
  room?.setTheme(state.theme);
}
function selectGrade(g){activeGrade=Math.max(1,Math.min(5,g));updateUI();}
function selectCabinet(dir){
  const pages=cabinetPages(items,state.records,activeGrade),index=activeGrade-1;
  cabinetByGrade[index]=Math.max(0,Math.min(pages.length-1,cabinetByGrade[index]+dir));updateUI();
}
function openDrawer(kind,title,eyebrow){
  clearTimeout(closingTimer);
  if(!$('detail').hidden){$('detail').hidden=true;viewer?.close();}
  if($('drawer').hidden)returnFocus=document.activeElement;
  drawerKind=kind;$('drawer-title').textContent=title;$('drawer-eyebrow').textContent=eyebrow;
  $('drawer').hidden=false;$('scrim').hidden=false;
  $('drawer-close').focus();
}
function closeDrawer(){
  $('drawer').hidden=true;$('scrim').hidden=true;drawerKind=null;
  returnFocus?.isConnected&&returnFocus.focus();
}
function openAchievements(){if(friendMode)return;openDrawer('tasks','修复成就','每修好一种，就多一段见闻');renderTasks();}
function renderTasks(){
  const list=achievements.filter(a=>taskFilter==='all'||(taskFilter==='ready'?status(a)==='ready':a.group==='sets'));
  const ready=achievements.filter(a=>status(a)==='ready');
  const unlocked=achievements.filter(a=>a.theme&&status(a)==='claimed');
  $('drawer-body').innerHTML=`
    <nav class="task-tabs" aria-label="成就筛选">${[['all','全部任务'],['ready',`可领取 ${ready.length}`],['sets','图鉴套系']].map(([id,name])=>`<button data-filter="${id}" class="${taskFilter===id?'active':''}">${name}</button>`).join('')}</nav>
    <div class="task-summary"><span>已领取 ${state.claimed.length} / ${achievements.length} 项</span><button data-claim-all ${ready.length?'':'disabled'}>领取全部奖励</button></div>
    ${list.length?list.map(a=>{
      const st=status(a),p=progress(a),percent=Math.min(100,p/a.target*100);
      const text=st==='claimed'?'已领取':st==='ready'?'领取':'未达成';
      const progLabel=a.group==='quality'?`最高修复 ${gradeNames[Math.max(0,p-1)]} / ${gradeNames[a.target-1]}`:`${p} / ${a.target}`;
      const icon=asset(catalog.achievements.find(x=>x.id===a.id)?.icon);
      const rewards=catalog.rewards.filter(r=>r.achievement===a.id);
      return `<article class="task ${st}"><span class="task-seal" ${icon?`style="background:transparent url('${icon}') center/contain no-repeat" aria-label="${a.name}"`:''}>${icon?'':st==='claimed'?'成':st==='ready'?'赏':'修'}</span><div><h3>${a.name}</h3><p>${escape(a.condition)}</p><div class="reward">${escape(a.reward)}${rewards.map(r=>{const preview=rewardPreview(r);return preview?`<button class="reward-preview-button" data-reward="${r.id}" aria-label="查看${escape(r.name)}外观与用途">${preview}<span>${escape(r.name)} ›</span></button>`:'';}).join('')}</div><div class="progress" role="progressbar" aria-valuenow="${p}" aria-valuemin="0" aria-valuemax="${a.target}" aria-label="${a.name}"><i style="width:${percent}%"></i></div><span class="task-number">${progLabel}</span></div><button class="claim" data-claim="${a.id}" ${st==='ready'?'':'disabled'}>${text}</button></article>`;
    }).join(''):'<p class="note">这一页的奖励已经收好。继续修复新器物，会有新的成就等你。</p>'}
    ${unlocked.length?`<h3>已解锁的陈列主题</h3><p class="note">点选后回到藏品柜查看。柜背纹样、框架材质、抽屉与铭牌一起换装，六格器物位置不变。</p><div class="theme-list">${[['original','原木陈列'],...unlocked.map(a=>[a.theme,themes[a.theme]])].map(([id,name])=>`<button data-theme="${id}" class="${state.theme===id?'active':''}" aria-pressed="${state.theme===id}">${name}${state.theme===id?' · 使用中':''}</button>`).join('')}</div>${unlocked.map(a=>`<p class="note"><b>${themes[a.theme]}</b> · ${escape(themeDetails[a.theme].short)}<br>${escape(themeDetails[a.theme].note)}</p>`).join('')}`:''}
    <p class="note">图鉴按历史修复记录计分。出售不会扣除进度，每项奖励只领一次。</p>`;
}
function openReward(id){
  const reward=catalog.rewards.find(r=>r.id===id);if(!reward)return;
  const preview=rewardPreview(reward,true);if(!preview)return;
  const theme=skinRewards[reward.id];
  const achievement=achievements.find(a=>a.id===reward.achievement),claimed=status(achievement)==='claimed';
  openDrawer('reward',reward.name,'修复纪念 · 奖励外观');
  $('drawer-body').innerHTML=`<div class="reward-large">${preview}</div>
    <p class="note"><b>${claimed?'已领取':'领取条件'}</b><br>${escape(reward.condition)}</p>
    <div class="reward-purpose"><b>怎样使用</b>${theme?`<p>领取后，在修复成就底部选择「${themes[theme]}」，为藏品柜换装。</p><p>${escape(themeDetails[theme].note)}</p><p>这里预览的是实际柜体皮肤，不含示意器物；换装不占六个文物格子，也不增加铜钱收益或器物品质。</p>`:'<p>这是已修复套系的图鉴封面纪念，图片展示实际奖励外观。封面不占六个文物格子，也不增加铜钱收益或器物品质。</p>'}</div>
    <button class="paper-button demo-action" data-reward-back>返回修复成就</button>`;
  $('drawer-body').scrollTop=0;
}
function rewardFx(result){
  const app=$('app').getBoundingClientRect(),wallet=$('wallet').getBoundingClientRect();
  const origin={x:app.width*.55,y:app.height*.5};
  if(result.coins>0){
    for(let i=0;i<9;i++){
      const coin=document.createElement('i');coin.className='flying-coin';coin.textContent='文';
      coin.style.left=`${origin.x+(i%3-1)*18}px`;coin.style.top=`${origin.y+Math.floor(i/3)*12}px`;
      coin.style.setProperty('--dx',`${wallet.left-app.left+wallet.width/2-origin.x}px`);
      coin.style.setProperty('--dy',`${wallet.top-app.top+wallet.height/2-origin.y}px`);
      coin.style.setProperty('--delay',`${i*.035}s`);$('reward-fx').append(coin);setTimeout(()=>coin.remove(),1400);
    }
  }
  if(result.themes.length){
    const stamp=document.createElement('span');stamp.className='reward-stamp';stamp.textContent='新藏新赏';
    $('reward-fx').append(stamp);setTimeout(()=>stamp.remove(),1600);
  }
}
function handleClaim(ids){
  if(friendMode)return;
  if(window.__COLLECTION_LEDGER_SNAPSHOT){
    parent.postMessage({type:'collection-claim',ids},'*');return;
  }
  try{
    const result=claim(ids);
    if(!result.count){notify('奖励已经领过了');return;}
    if(parent!==window)parent.postMessage({type:'workshop-audio',name:'reward'},'*');
    updateUI();renderTasks();rewardFx(result);
    notify(`已领取 ${result.count} 项${result.coins?` · +${fmt(result.coins)} 文`:''}${result.themes.length?' · 新陈列主题已解锁':''}${canPersist()?'':'（本次浏览有效）'}`);
  }catch{notify('未能领取，请重新打开成就栏');}
}
function openDirectory(){openDrawer('directory','修复图鉴','修过的器物，会一直留在这里');renderDirectory();}
function renderDirectory(){
  const list=items.filter(i=>categoryFilter==='all'||i.category===categoryFilter);
  $('drawer-body').innerHTML=`
    <div class="directory-filter">${[['all','全部'],...categories.map(c=>[c.id,c.name])].map(([id,name])=>`<button data-category="${id}" class="${categoryFilter===id?'active':''}">${asset(`assets/categories/${id}.png`)?`<img src="${asset(`assets/categories/${id}.png`)}" alt="" style="height:14px;width:14px;object-fit:contain;vertical-align:middle">`:''}${name}</button>`).join('')}</div>
    ${list.map(i=>{const s=summary(i.id),image=s.total?i.portrait:`assets/categories/${i.category}.png`;return `<button class="catalog-row ${s.total?'':'locked'}" data-item="${i.id}"><span ${asset(image)?'style="position:relative;padding-left:40px"':''}>${asset(image)?`<img src="${asset(image)}" alt="" style="position:absolute;left:0;top:0;width:32px;height:38px;object-fit:contain">`:''}<strong>${s.total?i.name:'未发现的器物'}</strong><small>${s.total?`累计修复 ${s.total} · 在藏 ${s.held} · 售出 ${s.sold}`:`${categories.find(c=>c.id===i.category)?.name} · 尚未修复`}</small></span><b>${s.total?gradeNames[s.best-1]:'未点亮'} ›</b></button>`;}).join('')}
    <p class="note">展示柜只陈列仍在工坊的文物。卖出后保留图鉴点亮、品相与成交记录。</p>`;
  if(friendMode){
    $('drawer-eyebrow').textContent='好友公开的最高品级留影';
    document.querySelectorAll('.catalog-row').forEach(node=>{
      const s=summary(node.dataset.item);
      node.querySelector('small').textContent=s.total?'公开留影 · 最高品级':'尚未公开';
    });
    $('drawer-body').querySelector('.note').textContent='这是好友公开的修复留影，不包含持有数量、品相或交易记录。';
  }
}
function openItem(id,grade,recordId){
  if(!id){openDirectory();notify('架子为将来的修复留好了位置');return;}
  const item=items.find(i=>i.id===id);if(!item)return;
  activeItemId=id;
  const s=summary(id);
  if(!s.total){notify('尚未发现这件器物，亲手拼合后揭晓名称与品质，修好后入藏。');return;}
  const record=s.records.find(r=>r.id===recordId)||selectRecord(s.records,{heldOnly:true,grade})||s.exhibit||selectRecord(s.records);
  activeRecordId=record.id;
  closeDrawer();returnFocus=document.activeElement;
  $('detail').hidden=false;$('detail-name').textContent=item.name;
  const condition=recordCondition(record);
  $('detail-grade').textContent=gradeNames[record.grade-1]+' · '+conditionLabel(condition);
  $('detail-category').textContent=`${categories.find(c=>c.id===item.category)?.name} · ${record.sold?'已售出 · 图鉴记录':'在藏 · 实物陈列'}${condition===null?'':` · ${conditionAppearance(condition).detail}`}`;
  $('detail-close').setAttribute('aria-label','关闭文物详情');
  $('detail-knowledge').textContent=item.knowledge;
  $('detail-stats').innerHTML=[['累计修复',s.total],['仍在工坊',s.held],['已售出',s.sold]].map(([label,n])=>`<div><strong>${n}</strong><small>${label}</small></div>`).join('');
  $('history').innerHTML=`<h3>修复与成交记录</h3>${[...s.records].reverse().map(r=>`<div class="history-row"><span>${escape(r.date)} · ${gradeNames[r.grade-1]}<br><small>${escape(r.id)} · ${conditionLabel(recordCondition(r))}</small></span><b>${r.sold?`已售出 · ${fmt(r.price)} 文`:'在藏 · 尚未出售'}</b></div><button class="paper-button small" data-view-record="${escape(r.id)}" aria-pressed="${r.id===record.id}">${r.id===record.id?'正在查看这次修复':'查看这次修复'}</button>${window.__COLLECTION_LEDGER_SNAPSHOT&&r.batchId?`<button class="paper-button small" data-auction-batch="${escape(r.batchId)}">${r.sold?'查看拍卖记录':'带去拍卖'}</button>`:''}`).join('')}<p class="note">柜内只展示未售出的代表件；售出批次仅保留在图鉴记录中。</p>`;
  if(friendMode){
    $('detail-grade').textContent=gradeNames[record.grade-1]+' · 公开留影';
    $('detail-category').textContent=`${categories.find(c=>c.id===item.category)?.name} · 好友公开展示`;
    $('detail-stats').innerHTML='<p class="note">展示已点亮器物的最高品级</p>';
    $('history').innerHTML='<p class="note">好友公开留影不含品相、持有数量与成交记录。</p>';
  }
  $('reference').innerHTML=`${escape(item.reference)}<br>${escape(item.period)} · ${escape(item.museum)}<br><a href="${escape(item.url)}" target="_blank" rel="noopener">查看馆藏资料</a>`;
  try{viewer??=new ArtifactViewer($('artifact'));viewer.show(id,record.grade,condition,record.id);$('rotation-hint').textContent='拖动旋转 · 看看器物另一面';}
  catch{$('rotation-hint').textContent='当前设备无法展示三维器物，记录仍可查看';}
  $('detail-close').focus();
}
function closeItem(){$('detail').hidden=true;viewer?.close();returnFocus?.isConnected&&returnFocus.focus();}
$('history').addEventListener('click',e=>{
  const view=e.target.closest('[data-view-record]');
  if(view){openItem(activeItemId,undefined,view.dataset.viewRecord);return;}
  const button=e.target.closest('[data-auction-batch]');if(!button)return;
  closeItem();parent.postMessage({type:'collection-auction',batchId:button.dataset.auctionBatch},'*');
});
function openHelp(){
  openDrawer('help','走进藏品室','五架藏旧物，修复续新篇');
  $('drawer-body').innerHTML=`
    <div class="help-line"><b>逛一逛品质架</b>上方选择品级，左右翻同品级的柜子。每柜六格，满柜自动增加下一柜。每种器物按未售出的最高品级、同品级较好品相陈列。</div>
    <div class="help-line"><b>卖掉也留一段故事</b>售出后退出展示柜，图鉴仍点亮。点在藏文物或图鉴记录可查看对应品相与每次修复和成交记录。</div>
    <div class="help-line"><b>修得越多，见得越广</b>成就按完成件数、不同器物种数、最高品级和图鉴套系判断。领钱或解锁陈列主题，每项奖励只发一次。</div>
    <p class="note">${window.__COLLECTION_EMPTY_START?'市场带回的器物修好后会收入这里，领取的铜钱同步回工坊钱袋。':'本页是独立模块 Demo，使用示例进度。示例补入仅用于体验图鉴增长。'}</p>`;
}
function openControls(){
  if(friendMode)return;
  openDrawer('controls','示例进度','用新入藏，看看下一步体验');
  $('drawer-body').innerHTML=`
    <p class="note">起始为七种器物、十次修复。第一件与三件修复奖励已领，其他已达成的奖励可在任务栏领取。</p>
    <button class="paper-button demo-action" data-add ${collected().length===items.length?'disabled':''}>补入下一件修复品</button>
    <p class="note">第一件补入传世玉龙：进入传世品架，并点亮传世成就。此后依次补齐尚未完成的图鉴。</p>
    <button class="paper-button demo-action danger" data-reset>重置本 Demo 的进度和领奖记录</button>
    <p class="note">只影响藏品室 Demo 的独立存档。</p>`;
}
$('grades').addEventListener('click',e=>{const b=e.target.closest('[data-grade]');if(b)selectGrade(Number(b.dataset.grade));});
$('prev').onclick=()=>selectCabinet(-1);$('next').onclick=()=>selectCabinet(1);
$('achievement-button').onclick=openAchievements;$('wallet').onclick=openAchievements;
$('directory').onclick=openDirectory;$('help').onclick=()=>parent.postMessage({type:'collection-back'},'*');$('demo-controls').onclick=openControls;
$('drawer-close').onclick=closeDrawer;$('scrim').onclick=closeDrawer;
$('detail-close').onclick=closeItem;$('flip').onclick=()=>viewer?.flip();
$('drawer-body').addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b||b.disabled)return;
  if(friendMode&&(b.dataset.theme||b.dataset.claim||b.hasAttribute('data-claim-all')||b.hasAttribute('data-add')||b.hasAttribute('data-reset')))return;
  if(b.dataset.filter){taskFilter=b.dataset.filter;renderTasks();}
  else if(b.dataset.reward)openReward(b.dataset.reward);
  else if(b.hasAttribute('data-reward-back'))openAchievements();
  else if(b.hasAttribute('data-claim-all'))handleClaim(achievements.map(a=>a.id));
  else if(b.dataset.claim)handleClaim([b.dataset.claim]);
  else if(b.dataset.category){categoryFilter=b.dataset.category;renderDirectory();}
  else if(b.dataset.item)openItem(b.dataset.item);
  else if(b.dataset.theme){
    if(b.dataset.theme!=='original'&&!achievements.some(a=>a.theme===b.dataset.theme&&status(a)==='claimed'))return;
    const previous=state.theme;
    state.theme=b.dataset.theme;const saved=persist();updateUI();closeDrawer();
    if(saved&&previous!==state.theme&&parent!==window)parent.postMessage({type:'workshop-audio',name:'theme_apply'},'*');
    notify(`已换上「${themes[state.theme]}」陈列${saved?'':'（本次浏览有效）'}`);
  }else if(b.hasAttribute('data-add')){
    const record=addDemoRecord();
    if(!record){notify('本册全部器物已经修好');return;}
    room?.refresh();selectGrade(record.grade);closeDrawer();
    notify(`${items.find(i=>i.id===record.itemId).name}已入藏 · 新的成就在等你`);
  }else if(b.hasAttribute('data-reset')){
    reset();room?.refresh();selectGrade(1);closeDrawer();notify('已恢复起始示例进度');
  }
});
document.addEventListener('keydown',e=>{
  const dialog=!$('detail').hidden?$('detail'):!$('drawer').hidden?$('drawer'):null;
  if(e.key==='Escape'){if(!$('detail').hidden)closeItem();else closeDrawer();}
  if(dialog&&e.key==='Tab'){
    const buttons=[...dialog.querySelectorAll('button:not(:disabled),a[href],summary')].filter(n=>n.offsetParent!==null);
    const first=buttons[0],last=buttons.at(-1);
    if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}
    else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}
  }
});
window.addEventListener('message',e=>{
  if(e.source!==parent||!window.__COLLECTION_STORAGE_KEY)return;
  if(friendMode)return;
  if(e.data?.type==='asset-sync'&&window.__COLLECTION_LEDGER_SNAPSHOT){
    const snapshot=e.data.snapshot;
    if(!snapshot||!Number.isSafeInteger(snapshot.coins)||snapshot.coins<0||snapshot.coins>999999||
      !Array.isArray(snapshot.records)||!Array.isArray(snapshot.claimed))return;
    Object.assign(state,{coins:snapshot.coins,records:snapshot.records,claimed:snapshot.claimed});
    persist();room?.refresh();updateUI();
    if(drawerKind==='tasks')renderTasks();
    if(drawerKind==='directory')renderDirectory();
    if(!$('detail').hidden&&activeItemId)openItem(activeItemId,undefined,activeRecordId);
    const result=e.data.reward;
    if(result?.ok&&result.count){parent.postMessage({type:'workshop-audio',name:'reward'},'*');rewardFx(result);notify(`已领取 ${result.count} 项 · +${fmt(result.amount)} 文`);}
    else if(result&&!result.ok)notify(result.message);
    return;
  }
  if(e.data?.type==='asset-balance'&&Number.isSafeInteger(e.data.coins)&&e.data.coins>=0&&e.data.coins<=999999){
    state.coins=e.data.coins;persist();updateUI();
  }
  if(e.data?.type==='asset-repaired'){
    const record=e.data.record,item=items.find(item=>item.id===record?.itemId);
    if(!item?.grades.includes(record?.grade)||typeof record?.id!=='string'||state.records.some(r=>r.id===record.id))return;
    state.records.push({id:record.id,itemId:item.id,grade:record.grade,sold:false,price:0,date:'今日',
      ...(recordCondition(record)!==null?{condition:recordCondition(record)}:{})});
    persist();room?.refresh();updateUI();
  }
});
updateUI();
try{
  room=new CollectionRoom($('room'),$('labels'),openItem);
  room.onSwipe=selectCabinet;updateUI();room.x=room.targetX;
}catch(error){console.error(error);$('fallback').hidden=false;$('hint').textContent='使用图鉴目录查看收藏记录';$('prev').disabled=true;$('next').disabled=true;}
$('loading').hidden=true;
if(window.__COLLECTION_LEDGER_SNAPSHOT||friendMode)parent.postMessage({type:'collection-ready',token:window.__COLLECTION_ROOM_TOKEN},'*');
setTimeout(()=>$('app').classList.remove('entering'),1900);
if(!canPersist())notify('当前浏览器无法保存存档，领奖进度在本次浏览中有效');
// Erase only the baked original button lettering; keep its exact painted frame.
const actionImage=new Image();
actionImage.src=window.__COLLECTION_ART?.['primary-control.png']||'./assets/primary-control.png';
actionImage.decode().then(()=>{
  const c=document.createElement('canvas');c.width=actionImage.naturalWidth;c.height=actionImage.naturalHeight;
  const context=c.getContext('2d');context.drawImage(actionImage,0,0);
  context.fillStyle='#faf4df';context.fillRect(130,50,373,116);
  document.documentElement.style.setProperty('--painted-action',`url("${c.toDataURL()}")`);
}).catch(()=>{});
