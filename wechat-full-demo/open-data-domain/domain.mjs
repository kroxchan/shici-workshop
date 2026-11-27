import {SCORE_KEY,rankFriends} from './data.mjs';
import {ALBUM_KEY} from './summary.mjs';
import {createFriendsRenderer} from './renderer.mjs';

export function createFriendsDomain(wx,{timeoutMs=8000}={}) {
  const canvas=wx.getSharedCanvas();
  let devtools=false;
  try { devtools=wx.getSystemInfoSync?.().platform==='devtools'; } catch {}
  function diagnostic(phase,status,errorCode=null,rowCount=null) {
    if (!devtools) return;
    const value={phase,status,errorCode:Number.isSafeInteger(errorCode)?errorCode:null,
      rowCount:Number.isSafeInteger(rowCount)&&rowCount>=0?rowCount:null};
    try {
      if (wx.env?.USER_DATA_PATH && typeof wx.getFileSystemManager==='function') {
        const fs=wx.getFileSystemManager();
        if (typeof fs?.writeFileSync==='function') {
          fs.writeFileSync(wx.env.USER_DATA_PATH+'/shici-friends-od-'+phase+'.json',JSON.stringify(value),'utf8');
          return;
        }
      }
    } catch {}
    // Filesystem is not a documented OD API. Fall back only to sanitized logs.
    if (typeof console!=='undefined') console.info?.('[shici-friends-od]',JSON.stringify(value));
  }
  let session=0,generation=0,visible=false,permission='unknown',view='ranking';
  let board={rows:[],self:null,albums:[]},timers=new Set(),revision=-1;
  const renderer=createFriendsRenderer(wx,canvas,action=>{
    if (!visible) return;
    if (action.type==='view') { view=action.view;paint(); }
    else if (action.type==='refresh') load();
    else if (action.type==='open') {
      const friend=board.albums.find(r=>r.openid===action.openid);
      if (friend) renderer.render({status:'album',friend,returnView:view});
    }
  });
  function invalidate() {
    generation++;board={rows:[],self:null,albums:[]};
    for (const timer of timers) clearTimeout(timer);
    timers.clear();
  }
  function paint() { renderer.render({status:view,...board}); }
  function request(method,args,token,callback) {
    if (typeof wx[method]!=='function') {
      diagnostic(method,'unsupported');callback({status:'unsupported'});return;
    }
    let settled=false;
    const finish=result=>{
      if (settled) return;settled=true;clearTimeout(timer);timers.delete(timer);
      if (!visible || token!==generation) return;
      diagnostic(method,result.status||'success',result.errorCode,
        Array.isArray(result.data?.data)?result.data.data.length:
          Array.isArray(result.data?.KVDataList)?result.data.KVDataList.length:null);
      callback(result);
    };
    const timer=setTimeout(()=>finish({status:'timeout'}),timeoutMs);timers.add(timer);
    try {
      wx[method]({...args,success:data=>finish({data}),fail:error=>finish({
        status:error?.errCode===-12034 || /no privacy api permission/i.test(error?.errMsg||'')?
          'privacy-unavailable':/auth deny|permission|authorize/i.test(error?.errMsg||'')?
            'permission-denied':'network-error',errorCode:error?.errCode
      })});
    } catch { finish({status:'unsupported'}); }
  }
  function load() {
    invalidate();
    if (!visible) return;
    if (permission!=='granted') {
      renderer.render({status:permission==='denied'?'permission-denied':'permission-unknown'});return;
    }
    renderer.render({status:'loading'});
    const token=generation;
    let friends=null,selfKeys=null,selfInfo=null,remaining=3,friendError=null;
    const complete=()=>{
      if (--remaining || token!==generation || !visible) return;
      if (friendError) { renderer.render({status:friendError});return; }
      if (!Array.isArray(friends)) { renderer.render({status:'invalid-data'});return; }
      let self=null;
      const info=selfInfo?.data?.[0];
      if (info && typeof info.openId==='string' && typeof info.nickName==='string' &&
          typeof info.avatarUrl==='string' && Array.isArray(selfKeys?.KVDataList))
        self={openid:info.openId,nickname:info.nickName,avatarUrl:info.avatarUrl,KVDataList:selfKeys.KVDataList};
      board=rankFriends(friends,self);paint();
    };
    request('getFriendCloudStorage',{keyList:[SCORE_KEY,ALBUM_KEY]},token,r=>{
      friendError=r.status||null;friends=r.data?.data;complete();
    });
    request('getUserCloudStorage',{keyList:[SCORE_KEY,ALBUM_KEY]},token,r=>{
      selfKeys=r.data||null;complete();
    });
    request('getUserInfo',{openIdList:['selfOpenId'],lang:'zh_CN'},token,r=>{
      selfInfo=r.data||null;complete();
    });
  }
  wx.onMessage(m=>{
    if (!m || m.protocol!==1 || !Number.isSafeInteger(m.session) || m.session<1) return;
    if (m.type==='friends-probe') {
      if (!devtools || m.session<session || m.state!=='granted') return;
      session=m.session;visible=true;permission='granted';view='ranking';revision=-1;load();return;
    }
    if (m.type==='friends-show') {
      if (m.session<=session || !['ranking','albums'].includes(m.view)) return;
      invalidate();session=m.session;visible=true;permission='unknown';view=m.view;revision=-1;
      load();return;
    }
    if (m.session!==session) return;
    if (m.type==='friends-hide') { visible=false;invalidate();renderer.render({status:'hidden'}); }
    else if (!visible) return;
    else if (m.type==='friends-permission' && ['granted','denied','unknown'].includes(m.state)) {
      permission=m.state;load();
    } else if (m.type==='friends-refresh' && Number.isSafeInteger(m.revision) && m.revision>revision) {
      revision=m.revision;load();
    } else if (m.type==='friends-resize') renderer.resize();
    else if (m.type==='friends-touch' && ['start','move','end','cancel'].includes(m.phase)) renderer.touch(m);
  });
  renderer.render({status:'hidden'});
  diagnostic('domain','ready');
  // No return channel or inspection API: identities stay inside this domain.
}
