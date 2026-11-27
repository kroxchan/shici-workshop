import {ALBUM_KEY, validateSummary} from '../open-data-domain/summary.mjs';
import {catalog} from '../open-data-domain/catalog.mjs';
import {SCORE_KEY, validateScore} from '../open-data-domain/score.mjs';

const SCOPE='scope.WxFriendInteraction';
const contexts=new WeakMap();
export function canonicalGrossTotal(repairs) {
  if (!Array.isArray(repairs)) throw new TypeError('Expected committed repair records');
  const batches=new Map();
  let total=0n;
  for (const r of repairs) {
    if (r?.sold!==true) continue;
    if (typeof r.batchId!=='string' || !r.batchId.trim() ||
        !Number.isSafeInteger(r.price) || r.price<0 || r.price>999999)
      throw new TypeError('Invalid committed sale');
    if (batches.has(r.batchId)) {
      if (batches.get(r.batchId)!==r.price) throw new TypeError('Conflicting sale batch');
      continue;
    }
    batches.set(r.batchId,r.price);total+=BigInt(r.price);
  }
  return total.toString();
}
function failure(error) {
  const code=Number.isSafeInteger(error?.errCode)?error.errCode:null;
  const message=String(error?.errMsg||'');
  return {ok:false,reason:code===-12034||/no privacy api permission/i.test(message)?
    'privacy-unavailable':/auth deny|authorize.*fail|permission/i.test(message)?
      'permission-denied':'api-failed',code};
}
export function friendsCapability(wx) {
  let version='';
  try { version=(wx?.getAppBaseInfo?.()||wx?.getSystemInfoSync?.()||{}).SDKVersion||''; } catch {}
  const match=/^(\d+)\.(\d+)\.(\d+)$/.exec(version);
  const supported=match && (Number(match[1])>3 || Number(match[1])===3 &&
    (Number(match[2])>6 || Number(match[2])===6 && Number(match[3])>=6));
  return {ok:!!supported && typeof wx?.getOpenDataContext==='function',
    reason:!supported || typeof wx?.getOpenDataContext!=='function'?'unsupported':null,
    SDKVersion:version,minimumSDKVersion:'3.6.6',mode:'screenCanvas'};
}
export function createNativeFriends(wx,{timeoutMs=8000,storageKey='shici-native-friends-consent-v1',
  now=()=>Math.floor(Date.now()/1000)}={}) {
  let saved;
  try { saved=wx?.getStorageSync?.(storageKey); } catch {}
  const slots=Object.fromEntries(['score','album'].map(key=>[key,{
    public:saved?.[key]?.public===true, tombstone:saved?.[key]?.tombstone===true,
    unknown:saved?.[key]?.unknown===true, inflightUnknown:0,
    state:saved?.[key]?.tombstone===true?'revocation-pending':'idle',
    queue:Promise.resolve(), last:null, epoch:0
  }]));
  let context=null,session=0,revision=0,visible=false,rect=null,pointer=null,permission='unknown',permissionEpoch=0;
  const keys=key=>key==='score'?[SCORE_KEY]:[ALBUM_KEY,'shici_album_v2'];
  function persist() {
    if (typeof wx?.setStorageSync!=='function') return false;
    try {
      wx.setStorageSync(storageKey,Object.fromEntries(Object.entries(slots).map(([key,s])=>
        [key,{public:s.public,tombstone:s.tombstone,unknown:s.unknown}])));
      return true;
    } catch { return false; }
  }
  function post(type,fields={}) {
    if (!context || typeof context.postMessage!=='function') return false;
    try { context.postMessage({type,protocol:1,session,...fields});return true; } catch { return false; }
  }
  function request(method,args,onLate=()=>{}) {
    return new Promise(resolve=>{
      if (typeof wx?.[method]!=='function') { resolve({ok:false,reason:'unavailable'});return; }
      let done=false,timedOut=false,settled=false;
      const finish=result=>{
        if (settled) return;settled=true;clearTimeout(timer);
        if (timedOut) { onLate(result);return; }
        done=true;resolve(result);
      };
      const timer=setTimeout(()=>{
        if (done) return;timedOut=true;done=true;
        resolve({ok:false,reason:'timeout-unknown'});
      },timeoutMs);
      try { wx[method]({...args,success:()=>finish({ok:true}),fail:e=>finish(failure(e))}); }
      catch(e) { finish(failure(e)); }
    });
  }
  function enqueue(key,value) {
    const s=slots[key],epoch=s.epoch;
    const job=s.queue.then(async()=>{
      if (value!==null && (epoch!==s.epoch || !s.public || s.tombstone || s.unknown))
        return {ok:false,reason:'consent-or-revocation'};
      if (value!==null && s.last===value) return {ok:true,state:'synced',unchanged:true};
      s.state=value===null?'revocation-pending':'pending';
      const result=await request(value===null?'removeUserCloudStorage':'setUserCloudStorage',
        value===null?{keyList:keys(key)}:{KVDataList:[{key:keys(key)[0],value}]},
        ()=>{
          s.inflightUnknown=Math.max(0,s.inflightUnknown-1);
          // A timed-out write can finish after a successful delete. Remove again.
          if (s.tombstone) enqueue(key,null);
        });
      if (result.reason==='timeout-unknown') {
        s.unknown=true;s.inflightUnknown++;s.last=null;
        if (value!==null) { s.public=false;s.tombstone=true;s.epoch++; }
        s.state=s.tombstone?'revocation-pending':'timeout-unknown';
      } else if (result.ok) {
        s.last=value;
        if (value===null && s.inflightUnknown===0) {
          s.tombstone=false;s.unknown=false;s.state='idle';
        } else s.state=s.tombstone?'revocation-pending':'synced';
        if (visible) post('friends-refresh',{revision:++revision});
      } else { s.state=s.tombstone?'revocation-pending':'failed';s.last=null; }
      const stored=persist();
      return {...result,state:s.state,...(!stored?{persistence:'failed'}:{})};
    });
    s.queue=job.catch(()=>({ok:false,reason:'internal-error'}));
    return job;
  }
  function revoke(key,{userAction=false}={}) {
    if (!userAction) return Promise.resolve({ok:false,reason:'user-action-required'});
    const s=slots[key];s.public=false;s.tombstone=true;s.last=null;s.epoch++;s.state='revocation-pending';
    if (!persist()) return Promise.resolve({ok:false,reason:'storage-failed',state:s.state});
    return enqueue(key,null);
  }
  function consent(key,userAction) {
    const s=slots[key];
    if (s.tombstone || s.unknown) return 'revocation-pending';
    if (!s.public && !userAction) return 'user-action-required';
    if (!s.public) {
      s.public=true;
      if (!persist()) { s.public=false;return 'storage-failed'; }
    }
    return null;
  }
  function hide() {
    if (pointer!==null) post('friends-touch',{phase:'cancel',x:0,y:0});
    pointer=null;visible=false;permission='unknown';permissionEpoch++;post('friends-hide');
    if (context?.canvas) {
      try {
        const c=context.canvas;c.width=1;c.height=1;
        Object.assign(c.style,{width:'1px',height:'1px',left:'-10000px',top:'-10000px'});
      } catch {}
    }
    return {ok:true};
  }
  const service={
    capability:()=>friendsCapability(wx),
    status:()=>({visible,session,permission,capability:friendsCapability(wx),
      rankingPublic:slots.score.public,albumPublic:slots.album.public,
      score:{state:slots.score.state,revocationPending:slots.score.tombstone},
      album:{state:slots.album.state,revocationPending:slots.album.tombstone}}),
    show(board,dpr=board?.dpr??1) {
      const {x,y,width,height,view='ranking'}=board||{};
      if (![x,y,width,height,dpr].every(Number.isFinite) || width<=0 || height<=0 ||
          dpr<=0 || width*dpr>8192 || height*dpr>8192 || !['ranking','albums'].includes(view))
        return {ok:false,reason:'invalid-rect'};
      const cap=friendsCapability(wx);
      if (!cap.ok) return cap;
      try {
        context=contexts.get(wx);
        if (!context) {
          context=wx.getOpenDataContext({sharedCanvasMode:'screenCanvas'});
          if (!context?.canvas || typeof context.postMessage!=='function' || !context.canvas.style)
            return {ok:false,reason:'screen-canvas-unavailable'};
          contexts.set(wx,context);
        }
        if (visible) hide();
        const c=context.canvas;c.width=Math.max(1,Math.round(width*dpr));c.height=Math.max(1,Math.round(height*dpr));
        Object.assign(c.style,{width:width+'px',height:height+'px',left:x+'px',top:y+'px'});
        rect={x,y,width,height};session++;visible=true;permission='unknown';permissionEpoch++;
        if (!post('friends-show',{view}) || !post('friends-permission',{state:permission})) {
          hide();return {ok:false,reason:'dispatch-failed'};
        }
        post('friends-resize');
        return {ok:true,session,mode:'screenCanvas'};
      } catch { hide();return {ok:false,reason:'screen-canvas-unavailable'}; }
    },
    hide,
    refresh:()=>visible && post('friends-refresh',{revision:++revision}),
    async probeReadOnly() {
      let devtools=false;
      try { devtools=wx?.getSystemInfoSync?.().platform==='devtools'; } catch {}
      if (!devtools) return {ok:false,reason:'devtools-only'};
      if (visible) return {ok:false,reason:'already-visible'};
      const cap=friendsCapability(wx);
      if (!cap.ok) return cap;
      const setting=await service.readPermission();
      if (!setting.ok || setting.permission!=='granted')
        return {...setting,ok:false,reason:setting.reason||'permission-not-granted',state:'not-dispatched'};
      const shown=service.show({x:-10000,y:-10000,width:1,height:1,dpr:1});
      if (!shown.ok) return shown;
      permission='granted';
      const sent=post('friends-probe',{view:'ranking',state:'granted'});
      if (!sent) { hide();return {ok:false,reason:'dispatch-failed'}; }
      const probeSession=session;
      setTimeout(()=>{if(visible && session===probeSession) hide();},timeoutMs+50);
      return {ok:true,state:'dispatched',session:probeSession,
        diagnosticsPrefix:wx.env?.USER_DATA_PATH?wx.env.USER_DATA_PATH+'/shici-friends-od-':null};
    },
    sendTouch({phase,x,y,pointerId=0}={}) {
      if (!visible || !rect || !['start','move','end','cancel'].includes(phase) ||
          !Number.isFinite(x) || !Number.isFinite(y)) return false;
      const inside=x>=rect.x && x<=rect.x+rect.width && y>=rect.y && y<=rect.y+rect.height;
      if (phase==='start') {
        if (!inside || pointer!==null) return false;pointer=pointerId;
      } else if (pointer!==pointerId) return false;
      const sent=post('friends-touch',{phase,x:(x-rect.x)*context.canvas.width/rect.width,
        y:(y-rect.y)*context.canvas.height/rect.height});
      if (phase==='end' || phase==='cancel') pointer=null;
      return sent;
    },
    async readPermission() {
      const epoch=++permissionEpoch;
      const result=await new Promise(resolve=>{
        if (typeof wx?.getSetting!=='function') { resolve({ok:false,reason:'unavailable'});return; }
        let settled=false;
        const timer=setTimeout(()=>{if(!settled){settled=true;resolve({ok:false,reason:'timeout-unknown'});}},timeoutMs);
        const finish=value=>{if(settled)return;settled=true;clearTimeout(timer);resolve(value);};
        try { wx.getSetting({success:r=>finish({ok:true,permission:r?.authSetting?.[SCOPE]===true?'granted':
          r?.authSetting?.[SCOPE]===false?'denied':'unknown'}),fail:e=>finish(failure(e))}); }
        catch(e) { finish(failure(e)); }
      });
      if (epoch!==permissionEpoch) return {ok:false,reason:'stale-permission'};
      permission=result.ok?result.permission:'unknown';
      if (visible) post('friends-permission',{state:permission});
      return result;
    },
    async authorize({userAction=false}={}) {
      if (!userAction) return {ok:false,reason:'user-action-required'};
      const setting=await service.readPermission();
      if (!setting.ok || permission==='granted') return setting;
      if (permission==='denied') return {ok:false,reason:'settings-required',permission};
      const epoch=++permissionEpoch;
      const result=await request('authorize',{scope:SCOPE});
      if (epoch!==permissionEpoch) return {ok:false,reason:'stale-permission'};
      permission=result.ok?'granted':result.reason==='permission-denied'?'denied':'unknown';
      if (visible) post('friends-permission',{state:permission});
      return {...result,permission};
    },
    async openSettings({userAction=false}={}) {
      if (!userAction) return {ok:false,reason:'user-action-required'};
      const result=await request('openSetting',{});
      return result.ok?service.readPermission():result;
    },
    syncScore({total,repairs,updatedAt=now(),rankingPublic=false,userAction=false}={}) {
      if (rankingPublic!==true) return Promise.resolve({ok:false,reason:'private'});
      if (!userAction) return Promise.resolve({ok:false,reason:'user-action-required'});
      try { if (repairs!==undefined) total=canonicalGrossTotal(repairs); }
      catch { return Promise.resolve({ok:false,reason:'invalid-sales'}); }
      const snapshot=validateScore({v:1,unit:'wen',total,updatedAt});
      if (!snapshot) return Promise.resolve({ok:false,reason:'invalid-score'});
      const reason=consent('score',userAction);
      return reason?Promise.resolve({ok:false,reason}):enqueue('score',JSON.stringify(snapshot));
    },
    syncAlbum(summary,{albumPublic=false,userAction=false}={}) {
      if (albumPublic!==true) return Promise.resolve({ok:false,reason:'private'});
      const safe=validateSummary(summary,catalog);
      if (!safe) return Promise.resolve({ok:false,reason:'invalid-summary'});
      const reason=consent('album',userAction);
      return reason?Promise.resolve({ok:false,reason}):enqueue('album',JSON.stringify(safe));
    },
    removeScore:options=>revoke('score',options),
    removeAlbum:options=>revoke('album',options),
    reconcileRevocations() {
      // Call on foreground only for already persisted tombstones. Never uploads.
      return Promise.all(Object.keys(slots).filter(k=>slots[k].tombstone).map(k=>enqueue(k,null)));
    }
  };
  return service;
}
