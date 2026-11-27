import {THEMES,validTheme,createSummary,validateSummary,ownedChoices} from '../wechat-friend-album/summary.mjs';
import {friendView} from './friend-view.mjs';
export {ALBUM_KEY,THEMES,utf8Bytes,cloudPairBytes,validateSummary,parseCloudSummary,createSummary,ownedChoices} from '../wechat-friend-album/summary.mjs';

export const COLLECTION_KEY='shici-original-layout-assets-collection-v2';
export const PREFERENCES_KEY='shici-friend-album-preferences-v1';
const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function preferences(value){
  return {public:value?.public===true,featured:[...new Set(
    (Array.isArray(value?.featured)?value.featured:[]).filter(id=>typeof id==='string'&&/^[CTJB]\d{3}$/.test(id))
  )].slice(0,3)};
}
export function readTheme(storage){
  try{return validTheme(JSON.parse(storage.getItem(COLLECTION_KEY))?.theme);}catch{return 'original';}
}
export function readPreferences(storage){
  try{return preferences(JSON.parse(storage.getItem(PREFERENCES_KEY)));}catch{return preferences();}
}
export function savePreferences(storage,value){
  const next=preferences(value);
  try{storage.setItem(PREFERENCES_KEY,JSON.stringify(next));return {ok:true,value:next};}
  catch{return {ok:false,message:'设置未能保存，请重试；尚未更改公开设置。'};}
}

// Explicit fixtures, never substituted for a failed native friend request.
export const DEMO_ALBUMS=Object.freeze({
  'demo-1':{v:1,theme:'ceramic',items:[['C001',3],['C002',2],['C003',3]],featured:['C001','C003']},
  'demo-2':null,
  'demo-3':{v:1,theme:'pottery',items:[['T001',2],['T002',3]],featured:['T002']},
  'demo-4':{v:1,theme:'original',items:[],featured:[]},
  'demo-5':{v:1,theme:'jade',items:[['J001',3]],featured:['J001']}
});
function portraitURL(value){
  return typeof value==='string'&&(/^(?:data:image\/(?:png|jpeg|webp);base64,|https:\/\/|blob:)/.test(value))?value:'';
}
export function albumHTML({name,mark,tone='bamboo',summary},catalog,portraits={}){
  const safe=validateSummary(summary,catalog);
  const avatar=`<span class="friend-avatar ${['bamboo','blue','ochre','rose'].includes(tone)?tone:'bamboo'}" aria-label="演示头像">${escape(mark)}</span>`;
  const header=`<header class="friend-profile-header">${avatar}<h3>${escape(name)}的藏品册</h3></header>`;
  if(!safe)return `${header}<p class="friend-private">尚未开放藏品册</p>`;
  const card=id=>{
    const item=catalog.items.find(i=>i.id===id),grade=safe.items.find(p=>p[0]===id)[1],url=portraitURL(portraits[id]);
    return `<figure class="friend-item">${url?`<img src="${escape(url)}" alt="${escape(item.name)}修复留影">`:''}<figcaption>${escape(item.name)}<small>${escape(catalog.gradeNames?.[grade-1]||`G${grade}`)}</small></figcaption></figure>`;
  };
  return `${header}<p class="friend-profile-summary">已点亮 ${safe.items.length} 种 · 当前主题：${escape(THEMES[safe.theme])}</p>
    <div class="friend-cabinet" data-theme="${safe.theme}">
      <h4>代表藏品 · 最多三件</h4><div class="friend-item-grid">${safe.featured.map(card).join('')||'<p class="friend-empty">尚未选择代表藏品</p>'}</div>
      <h4>公开藏品 · 每种最高品级</h4>${[5,4,3,2,1].map(grade=>{
        const ids=safe.items.filter(p=>p[1]===grade).map(p=>p[0]);
        return ids.length?`<section class="friend-grade"><h5>${escape(catalog.gradeNames?.[grade-1]||`G${grade}`)}</h5><div class="friend-item-grid">${ids.map(card).join('')}</div></section>`:'';
      }).join('')||'<p class="friend-empty">还没有公开藏品</p>'}
    </div>`;
}
export function openFriendProfile({ui,person,store,catalog,portraits,storage,back}){
  const $=id=>document.getElementById(id),self=person.id==='self';
  const view=!self&&friendView(person,DEMO_ALBUMS[person.id],catalog);
  if(view&&window.WorkshopCollection?.enterFriend){
    ui.closeModal();
    window.WorkshopCollection.enterFriend(view,back);
    window.dispatchEvent(new Event('workshop-album-open'));return;
  }
  let settings=readPreferences(storage);
  function show(){
    const repairs=store.data.repairs,choices=ownedChoices(repairs,catalog);
    const summary=self?createSummary({repairs,theme:readTheme(storage)},settings,catalog):DEMO_ALBUMS[person.id];
    $('friend-scroll')?.focus({preventScroll:true});
    ui.panel(self?'我的公开藏品册':'好友藏品册',`<section class="friend-album" aria-label="只读藏品册">
      <p class="friend-footnote">演示藏品册 · ${self?'设置仅保存在本机，未连接微信':'好友资料为示例，非真实好友数据'}</p>
      ${albumHTML({...person,summary},catalog,portraits)}
      ${self?`<fieldset class="friend-settings"><legend>我的展示设置</legend>
        <label class="friend-public"><input id="friend-public" type="checkbox" ${settings.public?'checked':''}>公开藏品册（默认关闭）</label>
        <p class="friend-footnote">仅展示已点亮器物、最高品级和柜体主题；不展示钱袋或交易记录。关闭后不再展示。</p>
        <h4>从仍持有的修复品选择代表藏品（最多三种）</h4>
        <div class="friend-featured-choices">${choices.map((item,index)=>`<label><input type="checkbox" data-featured-index="${index}" ${settings.featured.includes(item.id)?'checked':''}>${escape(item.name)}</label>`).join('')||'<p class="friend-empty">暂无仍持有的修复品</p>'}</div>
        <p id="friend-settings-status" role="status" aria-live="polite"></p></fieldset>`:''}
      <button id="friend-album-back" class="panel-action secondary">返回好友榜</button>
      <button id="friend-album-close" class="panel-action">合上好友册</button>
    </section>`,()=>{
      $('friend-album-back').onclick=back;
      $('friend-album-close').onclick=ui.closeModal;
      if(!self)return;
      const update=()=>{
        const selected=[...document.querySelectorAll('[data-featured-index]:checked')].map(node=>choices[Number(node.dataset.featuredIndex)]?.id).filter(Boolean);
        if(selected.length>3){
          $('friend-settings-status').textContent='最多选择三种代表藏品。';return false;
        }
        const result=savePreferences(storage,{public:$('friend-public').checked,featured:selected});
        if(!result.ok){$('friend-settings-status').textContent=result.message;return false;}
        settings=result.value;show();void window.WorkshopAudio?.play('click');return true;
      };
      $('friend-public').onchange=e=>{
        if(!update())e.target.checked=settings.public;
        else $('friend-public').focus({preventScroll:true});
      };
      document.querySelectorAll('[data-featured-index]').forEach(node=>node.onchange=()=>{
        const index=node.dataset.featuredIndex;
        if(!update())node.checked=!node.checked;
        else document.querySelector(`[data-featured-index="${index}"]`)?.focus({preventScroll:true});
      });
    });
    $('app').dataset.panel='friends';$('modal').dataset.kind='friends';
  }
  show();
  window.dispatchEvent(new Event('workshop-album-open'));
}
