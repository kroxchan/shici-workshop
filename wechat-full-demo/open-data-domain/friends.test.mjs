import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {createNativeFriends, canonicalGrossTotal} from '../src/native-friends.mjs';
import {parseScore, rankFriends, SCORE_KEY} from './data.mjs';
import {createFriendsDomain} from './domain.mjs';
import {createFriendsRenderer} from './renderer.mjs';
import {ALBUM_KEY} from './summary.mjs';

const score = total => JSON.stringify({v:1, unit:'wen', total, updatedAt:12});
const album = {v:1,theme:'ceramic',items:[['C001',3]],featured:['C001']};
const friend = (openid,total,extra=[]) => ({
  openid,nickname:openid,avatarUrl:'https://wx.qlogo.cn/'+openid,
  KVDataList:[...(total===null?[]:[{key:SCORE_KEY,value:score(total)}]),...extra]
});
function host(version='3.6.6') {
  const messages=[], calls=[], storage=new Map();
  const canvas={style:{},getContext(){throw Error('Main must not read shared canvas');}};
  const wx={
    getAppBaseInfo:()=>({SDKVersion:version}),
    getOpenDataContext(options){calls.push(options);return {canvas,postMessage:m=>messages.push(m)};},
    getStorageSync:k=>storage.get(k),
    setStorageSync:(k,v)=>storage.set(k,structuredClone(v)),
    getSetting:o=>o.success({authSetting:{}}),
    authorize:o=>o.success({}),
    openSetting:o=>o.success({authSetting:{'scope.WxFriendInteraction':true}}),
    setUserCloudStorage:o=>{calls.push(o);o.success({});},
    removeUserCloudStorage:o=>{calls.push(o);o.success({});}
  };
  return {wx,canvas,messages,calls,storage};
}
test('strict scores distinguish missing, invalid and explicit zero',()=>{
  assert.equal(parseScore(null),null);
  assert.equal(parseScore(score('00')),null);
  assert.equal(parseScore(score('90071992547409931234')).total,'90071992547409931234');
  assert.equal(parseScore(score('0')).total,'0');
  assert.equal(parseScore(JSON.stringify({...JSON.parse(score('1')),wallet:5})),null);
  assert.equal(parseScore(score('1').padEnd(1100,' ')),null);
});
test('gross total deduplicates committed batches, rejects conflicts and corrupt sold records',()=>{
  const sale={sold:true,batchId:'one',price:999999};
  assert.equal(canonicalGrossTotal([sale,sale,{sold:false,price:999}]),'999999');
  assert.throws(()=>canonicalGrossTotal([sale,{...sale,price:1}]));
  assert.throws(()=>canonicalGrossTotal([{...sale,price:-1}]));
  assert.throws(()=>canonicalGrossTotal([{...sale,batchId:''}]));
});
test('all friends rank before top five, ties use 1,1,3 and self is deduplicated',()=>{
  const rows=[friend('a','10'),friend('b','10'),friend('c','9'),friend('bad',null)];
  const r=rankFriends(rows,{openid:'a',nickname:'a',avatarUrl:'',KVDataList:[{key:SCORE_KEY,value:score('10')}]});
  assert.deepEqual(r.rows.map(x=>x.rank),[1,1,3]);
  assert.equal(r.self.rank,1);
  assert.equal(r.albums.length,4);
  const many=Array.from({length:150},(_,i)=>friend('f'+i,String(i)));
  assert.equal(rankFriends(many).rows[0].score.total,'149');
  assert.equal(rankFriends([friend('zero','0'),friend('missing',null)]).rows.length,1);
  assert.equal(rankFriends([friend('a','10'),friend('a','11')]).rows.length,0);
});
test('screenCanvas only, SDK gate, correct DPR and no main canvas reads',()=>{
  const h=host(),s=createNativeFriends(h.wx);
  assert.equal(h.calls.length,0);
  assert.equal(s.show({x:10,y:20,width:300,height:400,dpr:2}).ok,true);
  assert.deepEqual(h.calls[0],{sharedCanvasMode:'screenCanvas'});
  assert.equal(h.canvas.width,600);
  assert.equal(h.canvas.height,800);
  assert.equal(s.sendTouch({phase:'start',x:25,y:40,pointerId:7}),true);
  assert.equal(h.messages.at(-1).x,30);
  assert.equal(h.messages.at(-1).y,40);
  s.hide();
  assert.equal(s.sendTouch({phase:'end',x:25,y:40,pointerId:7}),false);
  assert.equal(h.canvas.width,1);
  s.show({x:0,y:0,width:300,height:400,dpr:1});
  assert.equal(h.calls.length,1);
  const old=host('3.6.5');
  assert.equal(createNativeFriends(old.wx).show({x:0,y:0,width:1,height:1}).reason,'unsupported');
  assert.equal(old.calls.length,0);
});
test('viewing and settings never upload, default off, explicit score action required',async()=>{
  const h=host(),s=createNativeFriends(h.wx);
  s.show({x:0,y:0,width:300,height:400});
  await s.authorize({userAction:true});
  await s.openSettings({userAction:true});
  assert.equal((await s.syncScore({total:'0',rankingPublic:true})).ok,false);
  assert.equal((await s.syncAlbum(album,{albumPublic:true})).ok,false);
  assert.equal(h.calls.length,1);
  assert.equal((await s.syncScore({total:'012',rankingPublic:true,userAction:true})).ok,false);
  assert.equal((await s.syncScore({total:'0',rankingPublic:true,userAction:true})).ok,true);
  const payload=h.calls.at(-1).KVDataList[0];
  assert.equal(payload.key,SCORE_KEY);
  assert.equal(JSON.parse(payload.value).total,'0');
  assert.equal((await s.syncAlbum({...album,condition:94},{albumPublic:true,userAction:true})).ok,false);
  assert.equal((await s.syncAlbum(album,{albumPublic:true,userAction:true})).ok,true);
  await s.removeAlbum({userAction:true});
  assert.deepEqual(h.calls.at(-1).keyList,[ALBUM_KEY,'shici_album_v2']);
  assert.equal(s.status().rankingPublic,true);
});
test('timeout is unknown; durable revocation survives late upload and restart',async()=>{
  const h=host();let pending;
  h.wx.setUserCloudStorage=o=>{pending=o;};
  const s=createNativeFriends(h.wx,{timeoutMs:8});
  assert.equal((await s.syncScore({total:'5',rankingPublic:true,userAction:true})).reason,'timeout-unknown');
  assert.equal((await s.syncScore({total:'6',rankingPublic:true,userAction:true})).ok,false);
  await s.removeScore({userAction:true});
  assert.equal(s.status().score.state,'revocation-pending');
  pending.success({});
  await new Promise(r=>setTimeout(r,5));
  assert.equal(s.status().score.state,'idle');
  assert.equal(s.status().rankingPublic,false);
  const restarted=createNativeFriends(h.wx);
  assert.equal(restarted.status().rankingPublic,false);
});
function domainHost() {
  let listener, pending;
  const draws=[];
  const ctx=new Proxy({}, {get:(_,key)=>key==='measureText'?()=>({width:20}):
    (...args)=>{if(key==='fillText')draws.push(args[0]);},set:()=>true});
  const canvas={width:600,height:1000,getContext:()=>ctx};
  const wx={
    getSharedCanvas:()=>canvas,onMessage:f=>{listener=f;},
    createImage:()=>({}),
    getFriendCloudStorage:o=>{pending=o;},
    getUserCloudStorage:o=>o.success({KVDataList:[]}),
    getUserInfo:o=>o.success({data:[{openId:'self',nickName:'Self',avatarUrl:''}]})
  };
  return {wx,canvas,draws,send:m=>listener({protocol:1,session:1,...m}),
    resolve:data=>pending.success({data}),reject:error=>pending.fail(error)};
}
test('OD starts hidden; permission gates reads; stale fetch after hide never paints identity',async()=>{
  const h=domainHost();createFriendsDomain(h.wx,{timeoutMs:100});
  h.send({type:'friends-show',view:'ranking'});
  assert.equal(h.draws.includes('正在读取好友数据…'),false);
  h.send({type:'friends-permission',state:'granted'});
  h.send({type:'friends-hide'});
  h.resolve([friend('REAL-NAME','5')]);
  await new Promise(r=>setTimeout(r,0));
  assert.equal(h.draws.includes('REAL-NAME'),false);
});
test('OD renders actual identities and competition ranks, album navigation remains readonly',async()=>{
  const h=domainHost();createFriendsDomain(h.wx,{timeoutMs:100});
  h.send({type:'friends-show',view:'ranking'});
  h.send({type:'friends-permission',state:'granted'});
  h.resolve([friend('a','10',[{key:ALBUM_KEY,value:JSON.stringify(album)}]),friend('b','10'),friend('c','9')]);
  await new Promise(r=>setTimeout(r,0));
  assert.ok(h.draws.includes('a'));
  assert.ok(h.draws.includes('3'));
  assert.ok(h.draws.includes('我的排名未上报或暂不可用'));
});
test('settings reread returns grant, denies do not prompt again, absent APIs are truthful',async()=>{
  const h=host();let auth=0;
  h.wx.authorize=o=>{auth++;o.fail({errMsg:'authorize:fail auth deny'});};
  h.wx.getSetting=o=>o.success({authSetting:{[ 'scope.WxFriendInteraction']:false}});
  const s=createNativeFriends(h.wx);
  assert.equal((await s.authorize({userAction:true})).reason,'settings-required');
  assert.equal(auth,0);
  assert.equal((await s.openSettings()).reason,'user-action-required');
  h.wx.getSetting=o=>o.success({authSetting:{'scope.WxFriendInteraction':true}});
  assert.equal((await s.openSettings({userAction:true})).permission,'granted');
  delete h.wx.getSetting;
  assert.equal((await s.readPermission()).reason,'unavailable');
  assert.equal(s.status().permission,'unknown');
});
test('score withdraw and album withdraw are independent; persistence failure never writes',async()=>{
  const h=host(),s=createNativeFriends(h.wx);
  await s.syncAlbum(album,{albumPublic:true,userAction:true});
  await s.syncScore({total:'3',rankingPublic:true,userAction:true});
  await s.removeScore({userAction:true});
  assert.deepEqual(h.calls.at(-1).keyList,[SCORE_KEY]);
  assert.equal(s.status().albumPublic,true);
  const broken=host();
  broken.wx.setStorageSync=()=>{throw Error('disk');};
  const t=createNativeFriends(broken.wx);
  assert.equal((await t.syncScore({total:'0',rankingPublic:true,userAction:true})).reason,'storage-failed');
  assert.equal((await t.removeAlbum({userAction:true})).reason,'storage-failed');
  assert.equal(broken.calls.length,0);
});
test('unknown versions never request context; pointer ownership and old sessions remain isolated',()=>{
  for (const v of ['','3.6.6-beta','3.6','2.99.0']) {
    const h=host(v);assert.equal(createNativeFriends(h.wx).show({x:0,y:0,width:100,height:100}).ok,false);
    assert.equal(h.calls.length,0);
  }
  const h=host(),s=createNativeFriends(h.wx);
  s.show({x:10,y:20,width:200,height:300,dpr:2});
  assert.equal(s.sendTouch({phase:'start',x:0,y:0}),false);
  assert.equal(s.sendTouch({phase:'start',x:30,y:40,pointerId:1}),true);
  assert.equal(s.sendTouch({phase:'start',x:30,y:40,pointerId:2}),false);
  assert.equal(s.sendTouch({phase:'move',x:30,y:40,pointerId:2}),false);
  assert.equal(s.sendTouch({phase:'cancel',x:0,y:0,pointerId:1}),true);
  s.hide();s.show({x:10,y:20,width:200,height:300});
  assert.equal(s.status().session,2);
});
test('duplicate keys and malformed friends cannot manufacture a zero or identity',()=>{
  const a=friend('a','0');a.KVDataList.push({key:SCORE_KEY,value:score('10')});
  assert.equal(rankFriends([a]).rows.length,0);
  assert.equal(rankFriends([{openId:'fake',nickName:'wrong-contract',data:[]}]).albums.length,0);
  const r=rankFriends([friend('a',null,[{key:ALBUM_KEY,value:JSON.stringify(album)}])]);
  assert.equal(r.rows.length,0);
  assert.equal(r.albums[0].summary.theme,'ceramic');
});
test('reopening must clear permission before checking current settings',async()=>{
  const h=host(),s=createNativeFriends(h.wx);
  h.wx.getSetting=o=>o.success({authSetting:{'scope.WxFriendInteraction':true}});
  await s.readPermission();
  s.show({x:0,y:0,width:300,height:400});
  s.hide();
  h.wx.getSetting=o=>o.success({authSetting:{'scope.WxFriendInteraction':false}});
  s.show({x:0,y:0,width:300,height:400});
  assert.equal(h.messages.findLast(m=>m.type==='friends-permission').state,'unknown');
});
test('renderer never paints oversized cabinet over earlier controls, preserves snapshot grades',()=>{
  const draws=[],images=[];
  const ctx=new Proxy({}, {get:(_,key)=>(...args)=>{if(key==='drawImage')draws.push(args);},set:()=>true});
  const wx={createImage:()=>{const i={width:390,height:844};images.push(i);return i;}};
  const r=createFriendsRenderer(wx,{width:390,height:844,getContext:()=>ctx},()=>{});
  r.render({status:'album',returnView:'ranking',friend:{name:'Actual',avatar:'',summary:album}});
  for(const i of images){i.onload?.();}
  const cabinets=draws.filter(args=>args[0].src?.includes('/cabinets/'));
  assert.ok(cabinets.length);
  assert.ok(cabinets.every(args=>args.length===9 || args.at(-1)<=500));
  assert.ok(images.some(i=>i.src.endsWith('C001.jpg')));
});
test('personal rank footer stays anchored when top-five list scrolls',()=>{
  const boxes=[],properties={};
  const ctx=new Proxy({}, {get:(_,key)=>(...args)=>{
    if(key==='fillRect')boxes.push({color:properties.fillStyle,args});
  },set:(_,key,value)=>{properties[key]=value;return true;}});
  const r=createFriendsRenderer({createImage:()=>({})},{width:390,height:500,getContext:()=>ctx},()=>{});
  const rows=rankFriends(Array.from({length:5},(_,i)=>friend('f'+i,String(5-i))));
  r.render({status:'ranking',...rows});
  assert.equal(boxes.findLast(b=>b.color==='#e5e8d0').args[1],406);
  r.touch({phase:'start',x:100,y:250});
  r.touch({phase:'move',x:100,y:80});
  assert.equal(boxes.findLast(b=>b.color==='#e5e8d0').args[1],406);
});
test('OD clears real rows on refresh failure and distinguishes privacy denial',async()=>{
  const h=domainHost();createFriendsDomain(h.wx,{timeoutMs:100});
  h.send({type:'friends-show',view:'ranking'});
  h.send({type:'friends-permission',state:'granted'});
  h.resolve([friend('first-actual-name','1')]);
  await new Promise(r=>setTimeout(r,0));
  h.draws.length=0;
  h.send({type:'friends-refresh',revision:1});
  h.reject({errCode:-12034,errMsg:'game appid no privacy api permission'});
  await new Promise(r=>setTimeout(r,0));
  assert.ok(h.draws.includes('微信隐私指引尚未允许好友接口'));
  assert.equal(h.draws.includes('first-actual-name'),false);
});
test('stale main permission callback cannot authorize reopened OD',async()=>{
  const h=host();let pending;
  h.wx.getSetting=o=>{pending=o;};
  const s=createNativeFriends(h.wx,{timeoutMs:100});
  s.show({x:0,y:0,width:300,height:400});
  const read=s.readPermission();
  s.hide();s.show({x:0,y:0,width:300,height:400});
  pending.success({authSetting:{'scope.WxFriendInteraction':true}});
  assert.equal((await read).reason,'stale-permission');
  assert.equal(s.status().permission,'unknown');
});
test('album opt-out prevents pending snapshots from republishing after delete',async()=>{
  const h=host();let pending;
  h.wx.setUserCloudStorage=o=>{pending=o;};
  const s=createNativeFriends(h.wx);
  const first=s.syncAlbum(album,{albumPublic:true,userAction:true});
  await Promise.resolve();
  const second=s.syncAlbum({...album,theme:'jade'},{albumPublic:true});
  const removed=s.removeAlbum({userAction:true});
  pending.success({});
  assert.equal((await first).ok,true);
  assert.equal((await second).ok,false);
  assert.equal((await removed).ok,true);
  assert.deepEqual(h.calls.at(-1).keyList,[ALBUM_KEY,'shici_album_v2']);
});
test('generated OD entry executes in isolation and never has a write or return channel',async()=>{
  const h=domainHost();
  h.wx.setUserCloudStorage=()=>{throw Error('OD must not write');};
  h.wx.removeUserCloudStorage=()=>{throw Error('OD must not remove');};
  const source=await readFile(new URL('./index.js',import.meta.url),'utf8');
  assert.equal(/getOpenDataContext|setUserCloudStorage|removeUserCloudStorage|DEMO_FRIENDS|DEMO_ALBUMS/.test(source),false);
  vm.runInNewContext(source,{wx:h.wx,setTimeout,clearTimeout});
  h.send({type:'friends-show',view:'ranking'});
  h.send({type:'friends-permission',state:'granted'});
  h.resolve([friend('isolated-test-identity','0')]);
  await new Promise(r=>setTimeout(r,0));
  assert.ok(h.draws.includes('isolated-test-identity'));
  h.send({type:'friends-hide'});
});
test('readonly probe is devtools-only and never prompts or writes',async()=>{
  const h=host(),s=createNativeFriends(h.wx,{timeoutMs:25});
  assert.equal((await s.probeReadOnly()).reason,'devtools-only');
  h.wx.getSystemInfoSync=()=>({platform:'devtools',SDKVersion:'3.6.6'});
  h.wx.authorize=()=>{throw Error('Probe must not authorize');};
  h.wx.setUserCloudStorage=()=>{throw Error('Probe must not upload');};
  h.wx.removeUserCloudStorage=()=>{throw Error('Probe must not delete');};
  h.wx.getSetting=o=>o.success({authSetting:{'scope.WxFriendInteraction':true}});
  const result=await s.probeReadOnly();
  assert.equal(result.ok,true);
  assert.equal(result.state,'dispatched');
  assert.ok(h.messages.some(m=>m.type==='friends-probe'));
  assert.equal(h.canvas.style.left,'-10000px');
  s.hide();
});
test('OD probe callbacks emit strictly sanitized filesystem diagnostics only in devtools',async()=>{
  const h=domainHost(),records=[];
  h.wx.getSystemInfoSync=()=>({platform:'devtools'});
  h.wx.env={USER_DATA_PATH:'/test-user-data'};
  h.wx.getFileSystemManager=()=>({writeFileSync:(path,value)=>records.push({path,data:JSON.parse(value)})});
  createFriendsDomain(h.wx,{timeoutMs:25});
  h.send({type:'friends-probe',view:'ranking',state:'granted'});
  h.resolve([friend('DO-NOT-LOG','12')]);
  await new Promise(r=>setTimeout(r,0));
  assert.ok(records.some(r=>r.data.phase==='getFriendCloudStorage'&&r.data.status==='success'&&r.data.rowCount===1));
  for(const r of records) assert.deepEqual(Object.keys(r.data).sort(),['errorCode','phase','rowCount','status']);
  assert.equal(JSON.stringify(records).includes('DO-NOT-LOG'),false);
  h.send({type:'friends-hide'});
});
