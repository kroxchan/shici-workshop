export function createAudio(host,settings,manifest=[]){
  let unlocked=false,gesture=false,hidden=false,scene='workshop',music=null,oldMusic=null,fadeStart=0,friction=null;
  const soundId={workshop:'bgm',work:'bgm',market:'bgm_market',collection:'bgm_collection',auction:'bgm_auction',
    'market-M1':'bgm_market_m1','market-M2':'bgm_market_m2','market-M3':'bgm_market_m3','market-M4':'bgm_market_m4',
    market_M1:'bgm_market_m1',market_M2:'bgm_market_m2',market_M3:'bgm_market_m3',market_M4:'bgm_market_m4'};
  const entries=new Map(manifest.map(entry=>[entry.id,entry])),effects=new Map(),tracks=new Map(),nativeStates=new WeakMap();
  const levels={click:.2,page:.12,pickup:.2,cleanDone:.16,handoff:.16,snap:.18,stage:.20,
    complete:.40,coin:.23,reward:.27,record:.19,bid:.2,gavel:.3,unsold:.16};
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
  function change(next,time=performance.now()){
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
  function play(id){
    if(!effectsEnabled()||!Object.hasOwn(levels,id))return;
    let a=effects.get(id);if(!a){a=make(id);effects.set(id,a);}
    a.volume=(levels[id]??.2)*(settings.effectsVolume??.7);try{a.seek?.(0);if('currentTime'in a)a.currentTime=0;start(a);}catch{}
  }
  function rub(event){
    if(!event.rubbing||!effectsEnabled()||!['clean','fill','scrape','polish','watergun'].includes(event.kind)||event.speed<=8){stopRub();return;}
    if(friction?.id!==event.kind){stopRub();friction={id:event.kind,audio:make(event.kind,true)};start(friction.audio);}
    const power=Math.max(0,Math.min(900,event.speed||0))/900,work=event.soil===1;
    const gain={clean:(.07+.14*power)*(work?1:.5),fill:(.05+.08*power)*(work?1:.5),
      scrape:work?.06+.14*power:0,polish:(.035+.07*power)*(work?1:.5),watergun:.022};
    friction.audio.volume=(gain[event.kind]??0)*(settings.effectsVolume??.7);
    if(event.equipped&&event.equipped!=='watergun'&&event.feel){
      friction.audio.volume=event.feel.gain*(settings.effectsVolume??.7);
      if('playbackRate'in friction.audio)
        friction.audio.playbackRate=Math.max(.6,Math.min(1.6,event.feel.frequency/({fill:550,scrape:1100,polish:450}[event.kind]||450)));
    }
  }
  function stopRub(){friction?.audio.pause();friction?.audio.destroy?.();friction=null;}
  function tick(time){
    const gain=enabled()&&settings.music?(settings.musicVolume??.3)*.22:0,p=Math.min(1,Math.max(0,(time-fadeStart)/1200));
    if(music)music.audio.volume=gain*p;
    if(oldMusic){oldMusic.audio.volume=gain*(1-p);if(p>=1){oldMusic.audio.pause();oldMusic.playing=false;oldMusic=null;}}
  }
  function pauseMusic(){
    for(const track of [music,oldMusic])if(track){track.audio.pause();track.playing=false;}
  }
  return{unlock,prepare,change,play,rub,rubWater:event=>rub({...event,kind:'watergun'}),stopRub,tick,
    settingsChanged(){
      if(!settings.sound){stopRub();for(const a of effects.values())a.pause();}
      if(!settings.music)pauseMusic();
      else if(enabled())void change(scene);
    },
    pause(){hidden=true;pauseMusic();stopRub();for(const a of effects.values())a.pause();},
    resume(){hidden=false;return unlock();},
    inspect:()=>({scene,unlocked,hidden,music:music?.id,
      friction:friction?{id:friction.id,volume:friction.audio.volume}:null})};
}
