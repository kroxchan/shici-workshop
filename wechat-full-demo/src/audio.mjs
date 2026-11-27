import {conditionAppearance} from '../reference/repair-module/src/condition-appearance.mjs';

const specialTools={clean:'watergun',fill:'gluepen',scrape:'scraper',polish:'polishcloth'};
const conditionKeys=['condition_worn','condition_ordinary','condition_good','condition_fine','condition_excellent'];
export function revealSoundProfile(record){
  if(typeof record?.batchId!=='string'||!record.batchId||record.batchId.length>120||
    !Number.isInteger(record.grade)||record.grade<1||record.grade>5)return null;
  const gradeKey=`finish_g${record.grade}`,rank=conditionAppearance(record.condition).rank;
  const conditionKey=rank===null?null:conditionKeys[rank];
  return {batchId:record.batchId,gradeKey,conditionKey,cues:record.reduced?[{name:gradeKey,at:0}]:
    [{name:'cabinet_open',at:.12},{name:gradeKey,at:.18},...(conditionKey?[{name:conditionKey,at:.84}]:[])]};
}

export function createAudio(host,settings,manifest=[],{timers=globalThis,now=()=>performance.now()}={}){
  let unlocked=false,gesture=false,hidden=false,scene='workshop',music=null,oldMusic=null,fadeStart=0,friction=null;
  let revealEpoch=0,revealBusy=false,batchId=null,duckActive=false,duckTimer=null,rubTimer=null;
  const revealed=new Set(),discovered=new Set(),pending=new Set(),grouped=new Set();
  const soundId={workshop:'bgm',work:'bgm',market:'bgm_market',collection:'bgm_collection',auction:'bgm_auction',
    'market-M1':'bgm_market_m1','market-M2':'bgm_market_m2','market-M3':'bgm_market_m3','market-M4':'bgm_market_m4',
    market_M1:'bgm_market_m1',market_M2:'bgm_market_m2',market_M3:'bgm_market_m3',market_M4:'bgm_market_m4'};
  const entries=new Map(manifest.map(entry=>[entry.id,entry])),effects=new Map(),tracks=new Map(),nativeStates=new WeakMap();
  const levels={click:.2,page:.12,pickup:.2,cleanDone:.16,handoff:.16,snap:.18,stage:.20,
    complete:.40,coin:.23,reward:.27,record:.19,bid:.2,gavel:.3,unsold:.16,
    cabinet_open:.15,finish_g1:.40,finish_g2:.40,finish_g3:.40,finish_g4:.40,finish_g5:.40,
    condition_worn:.11,condition_ordinary:.16,condition_good:.11,condition_fine:.11,condition_excellent:.11,
    equip_watergun:.20,equip_gluepen:.18,equip_scraper:.20,equip_polishcloth:.20,
    theme_apply:.22,album_open:.18};
  const enabled=()=>unlocked&&!hidden;
  const effectsEnabled=()=>!hidden&&(gesture||unlocked)&&settings.sound;
  function start(a,onStatus=()=>{}){
    const failed=e=>{
      if(!['AbortError','NotAllowedError'].includes(e?.name))console.error('[audio:failed]',e);
      return false;
    };
    const native=nativeStates.get(a);
    if(native){
      native.onStatus=onStatus;
      return new Promise(resolve=>{
        native.pending.push(resolve);
        try{a.play();}catch(e){native.signal(failed(e));}
      });
    }
    try{return Promise.resolve(a.play()).then(()=>{onStatus(true);return true;},e=>{onStatus(false);return failed(e);});}
    catch(e){onStatus(false);return Promise.resolve(failed(e));}
  }
  function make(id,loop=false){
    const file=entries.get(id)?.file||id+'.m4a';
    const a=host.createAudio(file.startsWith('packages/')?file:'packages/audio/'+file);a.loop=loop;
    if(typeof a.onPlay==='function'&&typeof a.onError==='function'){
      const native={pending:[],onStatus:()=>{},signal(ok){
        this.onStatus(ok);for(const resolve of this.pending.splice(0))resolve(ok);
      }};
      nativeStates.set(a,native);
      a.onPlay(()=>native.signal(true));a.onError(()=>native.signal(false));
    }
    return a;
  }
  function change(next,time=now()){
    if(next!==scene)cancelReveal();
    scene=next;if(!enabled()||!settings.music)return;
    const id=soundId[next]||'bgm';
    if(music?.id===id&&music.playing)return Promise.resolve(true);
    if(music?.id!==id){
      if(oldMusic){oldMusic.audio.pause();oldMusic.playing=false;}
      oldMusic=music;
    }
    let track=tracks.get(id);
    if(!track){track={id,audio:make(id,true)};tracks.set(id,track);}
    music=track;music.audio.volume=0;music.playing=true;fadeStart=time;
    const attempt=(track.attempt||0)+1;track.attempt=attempt;
    return start(music.audio,ok=>{
      if(track.attempt===attempt){track.playing=ok;if(!ok&&music===track)unlocked=false;}
    });
  }
  function unlock(){
    if(hidden)return Promise.resolve(false);
    gesture=true;
    unlocked=true;
    return change(scene)||Promise.resolve(true);
  }
  function prepare(){
    if(hidden)return Promise.resolve(false);
    unlocked=true;return change(scene)||Promise.resolve(true);
  }
  function emit(id,{group=false,gainScale=1}={}){
    if(!effectsEnabled()||!Object.hasOwn(levels,id))return false;
    let a=effects.get(id);if(!a){a=make(id);effects.set(id,a);}
    const epoch=revealEpoch;
    if(group)grouped.add(a);
    a.volume=levels[id]*(settings.effectsVolume??.7)*gainScale;
    try{
      a.seek?.(0);if('currentTime'in a)a.currentTime=0;
      void start(a,()=>{if(hidden||!settings.sound||(group&&epoch!==revealEpoch))a.pause();});
      return true;
    }catch{return false;}
  }
  function duck(duration){
    duckActive=true;timers.clearTimeout(duckTimer);
    duckTimer=timers.setTimeout(()=>{duckActive=false;duckTimer=null;},duration);
  }
  function play(id){
    if(revealBusy&&['complete','record'].includes(id))return false;
    const accepted=emit(id);
    if(accepted&&['complete','reward','gavel'].includes(id))duck(Math.min(2500,(entries.get(id)?.seconds??1)*1000+200));
    return accepted;
  }
  function schedule(delay,fn){
    const epoch=revealEpoch;
    const run=()=>{if(epoch===revealEpoch&&effectsEnabled())fn();};
    if(!delay){run();return;}
    const timer=timers.setTimeout(()=>{pending.delete(timer);run();},delay);
    pending.add(timer);
  }
  function cancelReveal(){
    revealEpoch++;revealBusy=false;
    timers.clearTimeout(duckTimer);duckTimer=null;duckActive=false;
    for(const timer of pending)timers.clearTimeout(timer);pending.clear();
    for(const a of grouped)a.pause();grouped.clear();
  }
  function setBatch(next){
    if(next!==batchId){cancelReveal();stopRub();batchId=next;}
  }
  function reveal(record){
    const profile=revealSoundProfile(record);
    if(!profile||!effectsEnabled()||(!record.replay&&revealed.has(profile.batchId)))return false;
    cancelReveal();stopRub();batchId=profile.batchId;revealed.add(batchId);revealBusy=true;
    for(const cue of profile.cues)schedule(cue.at*1000,()=>emit(cue.name,{group:true}));
    schedule(2600,cancelReveal);
    return true;
  }
  function discovery(record){
    const profile=revealSoundProfile(record);
    if(!profile||record.step!=='fill'||discovered.has(profile.batchId)||!effectsEnabled()||revealBusy)return false;
    discovered.add(profile.batchId);batchId=profile.batchId;
    schedule(180,()=>{
      emit(profile.gradeKey,{group:true,gainScale:.5});duck(680);
      schedule(680,()=>{const a=effects.get(profile.gradeKey);a?.pause();grouped.delete(a);});
    });
    return true;
  }
  function rub(event){
    if(!event.rubbing||!effectsEnabled()||!['clean','fill','scrape','polish','watergun'].includes(event.kind)||event.speed<=8){stopRub();return;}
    const id=specialTools[event.kind]&&event.equipped===specialTools[event.kind]?event.equipped:event.kind,special=id!==event.kind;
    if((special||id==='watergun')&&event.soil!==1){stopRub();return;}
    if(friction?.id!==id){stopRub();friction={id,audio:make(id,true)};void start(friction.audio);}
    const power=Math.max(0,Math.min(900,event.speed||0))/900,work=event.soil===1;
    const gain={clean:(.07+.14*power)*(work?1:.5),fill:(.05+.08*power)*(work?1:.5),
      scrape:work?.06+.14*power:0,polish:(.035+.07*power)*(work?1:.5),watergun:special?.11+.035*power:.022,
      gluepen:.055+.06*power,scraper:.075+.10*power,polishcloth:.055+.055*power};
    friction.audio.volume=(gain[id]??0)*(settings.effectsVolume??.7);
    if('playbackRate'in friction.audio)friction.audio.playbackRate=.8+power*.4;
    timers.clearTimeout(rubTimer);rubTimer=timers.setTimeout(stopRub,110);
  }
  function stopRub(){timers.clearTimeout(rubTimer);rubTimer=null;friction?.audio.pause();friction?.audio.destroy?.();friction=null;}
  function tick(time){
    const gain=enabled()&&settings.music?(settings.musicVolume??.3)*.22*((revealBusy||friction||duckActive)?.63:1):0,
      p=Math.min(1,Math.max(0,(time-fadeStart)/1200));
    if(music)music.audio.volume=gain*p;
    if(oldMusic){oldMusic.audio.volume=gain*(1-p);if(p>=1){oldMusic.audio.pause();oldMusic.playing=false;oldMusic=null;}}
  }
  function pauseMusic(){
    for(const track of [music,oldMusic])if(track){track.audio.pause();track.playing=false;}
  }
  return{unlock,prepare,change,play,reveal,discovery,cancelReveal,setBatch,rub,rubWater:event=>rub({...event,kind:'watergun'}),stopRub,tick,
    settingsChanged(){
      if(!settings.sound){cancelReveal();stopRub();timers.clearTimeout(duckTimer);duckActive=false;for(const a of effects.values())a.pause();}
      if(!settings.music)pauseMusic();
      else if(enabled())void change(scene);
    },
    pause(){hidden=true;cancelReveal();timers.clearTimeout(duckTimer);duckActive=false;pauseMusic();stopRub();for(const a of effects.values())a.pause();},
    resume(){hidden=false;return unlock();},
    inspect:()=>({scene,unlocked,hidden,music:music?.id,revealActive:revealBusy,revealTimers:pending.size,batchId,
      friction:friction?{id:friction.id,volume:friction.audio.volume}:null})};
}
