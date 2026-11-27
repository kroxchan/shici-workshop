import {revealSoundProfile,specialTools} from './reveal-profile.mjs';
const KEY='shici-audio-v1';
const defaults={music:true,sound:true,musicVolume:.3,effectsVolume:.7};
const levels={click:.2,page:.12,pickup:.2,cleanDone:.16,handoff:.16,snap:.18,stage:.20,
  complete:.40,coin:.23,reward:.27,record:.19,bid:.2,gavel:.3,unsold:.16,
  cabinet_open:.15,finish_g1:.40,finish_g2:.40,finish_g3:.40,finish_g4:.40,finish_g5:.40,
  condition_worn:.11,condition_ordinary:.16,condition_good:.11,condition_fine:.11,condition_excellent:.11,
  equip_watergun:.20,equip_gluepen:.18,equip_scraper:.20,equip_polishcloth:.20,
  theme_apply:.22,album_open:.18};
const limit=(n,a,b)=>Math.min(b,Math.max(a,n));
const sceneTracks={workshop:'bgm',market:'bgm_market',collection:'bgm_collection',auction:'bgm_auction',
  market_M1:'bgm_market_m1',market_M2:'bgm_market_m2',
  market_M3:'bgm_market_m3',market_M4:'bgm_market_m4'};

/** One audio owner for the whole Demo, including its collection iframe. */
export function createAudioEngine(options={}){
  const AC=Object.hasOwn(options,'AudioContext')?options.AudioContext:globalThis.AudioContext||globalThis.webkitAudioContext;
  let storage=options.storage;
  if(!Object.hasOwn(options,'storage'))try{storage=globalThis.localStorage;}catch{}
  const assets=options.assets||{},timers=options.timers||globalThis;
  const decodeBase64=options.decodeBase64||((value)=>{
    const binary=atob(value.includes(',')?value.split(',')[1]:value);
    return Uint8Array.from(binary,c=>c.charCodeAt(0)).buffer;
  });
  const preferences={...defaults},decoded=new Map(),voices=new Set(),once=new Set(),lastPlayed=new Map();
  const musicVoices=new Set(),positions=new Map();
  const revealed=new Set(),discovered=new Set();
  let revealEpoch=0,revealBusy=false,revealTimer,duckUntil=0;
  let context,musicBus,effectsBus,unlocking,musicSource,musicPending,frictionSource,frictionGain,frictionFilter;
  let active=true,unlocked=false,scene='workshop',musicEpoch=0,frictionEpoch=0,frictionTimer,duckTimer;
  let musicStarts=0,lastError='',frictionKind='',frictionActive=false,frictionLevel=0,frictionFrequency=0;
  const played={},accepted=[];
  function sanitize(patch){
    for(const key of ['music','sound'])if(typeof patch?.[key]==='boolean')preferences[key]=patch[key];
    for(const key of ['musicVolume','effectsVolume'])
      if(typeof patch?.[key]==='number'&&Number.isFinite(patch[key]))preferences[key]=limit(patch[key],0,1);
  }
  try{
    const old=JSON.parse(storage?.getItem('shici-feedback-v1'));
    sanitize({sound:old?.sound});
    sanitize(JSON.parse(storage?.getItem(KEY)));
  }catch{}
  function target(param,value,time=.035){
    if(!context||!param)return;
    param.cancelScheduledValues(context.currentTime);
    param.setTargetAtTime(value,context.currentTime,time);
  }
  function init(){
    if(context||!AC)return Boolean(context);
    try{
      context=new AC();musicBus=context.createGain();effectsBus=context.createGain();
      musicBus.connect(context.destination);effectsBus.connect(context.destination);
      musicBus.gain.value=preferences.musicVolume*.22;
      effectsBus.gain.value=preferences.effectsVolume;
      return true;
    }catch(error){lastError=String(error.message);return false;}
  }
  function buffer(name){
    if(!assets[name]||!context)return Promise.resolve(null);
    if(!decoded.has(name))decoded.set(name,Promise.resolve().then(()=>{
      return context.decodeAudioData(decodeBase64(assets[name]));
    }).catch(error=>{lastError=String(error.message);decoded.delete(name);return null;}));
    return decoded.get(name);
  }
  function musicVolume(duck=false){
    const attenuate=duck||frictionActive||revealBusy||(context&&context.currentTime<duckUntil);
    target(musicBus?.gain,preferences.music&&active?preferences.musicVolume*.22*(attenuate?.63:1):0,.16);
  }
  function endMusic(voice){
    musicVoices.delete(voice);
    try{voice.source.disconnect();voice.fade.disconnect();}catch{}
  }
  function retireMusic(voice,seconds=0){
    if(!voice)return;
    positions.set(voice.key,(voice.offset+Math.max(0,context.currentTime-voice.at))%(voice.source.buffer.duration||1));
    try{
      voice.fade.gain.cancelScheduledValues(context.currentTime);
      voice.fade.gain.setValueAtTime(voice.fade.gain.value,context.currentTime);
      if(seconds)voice.fade.gain.linearRampToValueAtTime(0,context.currentTime+seconds);
      voice.source.stop(context.currentTime+seconds);
    }catch{endMusic(voice);}
    if(!seconds)endMusic(voice);
  }
  function stopMusic(){
    musicEpoch++;
    musicSource=null;
    for(const voice of [...musicVoices])retireMusic(voice);
  }
  async function startMusic(){
    if(!active||!preferences.music||!unlocked||context?.state!=='running')return;
    const key=assets[sceneTracks[scene]]?sceneTracks[scene]:'bgm',epoch=musicEpoch;
    if(musicSource?.key===key)return;
    if(musicPending?.epoch===epoch)return musicPending.promise;
    const pending={epoch,promise:null};musicPending=pending;
    pending.promise=(async()=>{
      const b=await buffer(key);
      if(!b||epoch!==musicEpoch||!active||!preferences.music||context.state!=='running'||musicSource?.key===key)return;
      // At most one outgoing and one incoming theme, even during rapid routing.
      while(musicVoices.size>=2)retireMusic(musicVoices.values().next().value);
      const previous=musicSource;
      if(previous)retireMusic(previous,1.2);
      const source=context.createBufferSource(),fade=context.createGain();
      source.buffer=b;source.loop=true;source.connect(fade).connect(musicBus);
      fade.gain.value=0;fade.gain.setValueAtTime(0,context.currentTime);
      fade.gain.linearRampToValueAtTime(1,context.currentTime+(previous?1.2:.7));
      const voice={source,fade,key,at:context.currentTime,offset:(positions.get(key)||0)%b.duration};
      source.onended=()=>endMusic(voice);musicVoices.add(voice);musicSource=voice;
      source.start(0,voice.offset);musicStarts++;
      musicVolume(frictionActive);
    })().catch(error=>{lastError=String(error.message);}).finally(()=>{
      if(musicPending===pending){
        musicPending=null;
        // A mute/unmute while decoding may invalidate the pending transition.
        if(epoch!==musicEpoch&&active&&preferences.music&&unlocked)void startMusic();
      }
    });
    return pending.promise;
  }
  async function setScene(value){
    if(!Object.hasOwn(sceneTracks,value))return false;
    if(scene===value){await startMusic();return true;}
    cancelReveal();scene=value;musicEpoch++;
    await startMusic();return true;
  }
  function prepare(){
    if(!init())return false;
    // Predecode home music without calling resume outside a user gesture.
    void buffer(sceneTracks[scene]||'bgm');
    for(const name of Object.keys(levels).filter(n=>n.startsWith('finish_')||n.startsWith('condition_')||n==='cabinet_open'))
      if(assets[name])void buffer(name);
    context.onstatechange=()=>{
      if(context.state==='running'&&active){
        unlocked=true;void startMusic();
      }
    };
    if(context.state==='running'){
      unlocked=true;void startMusic();
    }
    return true;
  }
  async function unlock(){
    if(!active||!init())return false;
    if(unlocking)return unlocking;
    unlocking=(async()=>{
      try{
        if(context.state!=='running')await context.resume();
        if(context.state!=='running'||!active)return false;
        unlocked=true;await startMusic();return true;
      }catch(error){lastError=String(error.message);return false;}
    })().finally(()=>{unlocking=null;});
    return unlocking;
  }
  function endVoice(voice){
    voices.delete(voice);try{voice.source.disconnect();voice.gain.disconnect();}catch{}
  }
  function emit(name,b,{when=context.currentTime,group='',gainScale=1,duration}={}){
    while(voices.size>=8){const voice=voices.values().next().value;voice.source.stop();endVoice(voice);}
    const source=context.createBufferSource(),gain=context.createGain(),voice={source,gain,group};
    source.buffer=b;gain.gain.value=levels[name]*gainScale;
    if(['click','pickup','handoff','bid'].includes(name))source.playbackRate.value=.96+Math.random()*.08;
    source.connect(gain).connect(effectsBus);voices.add(voice);source.onended=()=>endVoice(voice);
    source.start(when);
    if(duration){
      const end=when+Math.min(duration,b.duration);
      gain.gain.setValueAtTime(levels[name]*gainScale,when);
      gain.gain.setValueAtTime(levels[name]*gainScale,Math.max(when,end-.06));
      gain.gain.linearRampToValueAtTime(0,end);source.stop(end);
    }
    played[name]=(played[name]||0)+1;accepted.push({name,at:when});
    if(accepted.length>40)accepted.shift();
    return voice;
  }
  function cancelReveal(){
    revealEpoch++;revealBusy=false;timers.clearTimeout(revealTimer);
    for(const voice of [...voices])if(voice.group==='reveal'||voice.group==='discovery'){
      try{voice.source.stop();}catch{}
      endVoice(voice);
    }
    musicVolume();
  }
  async function reveal(record){
    const profile=revealSoundProfile(record);
    if(!profile||!active||!preferences.sound||(!record.replay&&revealed.has(profile.batchId)))return false;
    cancelReveal();stopFriction();
    const epoch=revealEpoch;
    if(!await unlock())return false;
    const cues=await Promise.all(profile.cues.map(async cue=>({
      ...cue,b:await buffer(cue.name)|| (cue.name===profile.gradeKey?await buffer('complete'):null)
    })));
    if(epoch!==revealEpoch||!active||!preferences.sound||context.state!=='running')return false;
    if(!cues.some(c=>c.name===profile.gradeKey&&c.b))return false;
    revealed.add(profile.batchId);revealBusy=true;musicVolume();
    try{
      const now=context.currentTime;
      for(const cue of cues)if(cue.b)emit(cue.name,cue.b,{when:now+cue.at,group:'reveal'});
      revealTimer=timers.setTimeout(()=>{
        if(epoch===revealEpoch){revealBusy=false;musicVolume();}
      },2600);
      return true;
    }catch(error){lastError=String(error.message);cancelReveal();return false;}
  }
  async function discovery(record){
    const profile=revealSoundProfile(record);
    if(!profile||record.step!=='fill'||discovered.has(profile.batchId)||!active||!preferences.sound)return false;
    const epoch=revealEpoch;
    if(!await unlock())return false;
    const b=await buffer(profile.gradeKey)||await buffer('complete');
    if(!b||epoch!==revealEpoch||!active||!preferences.sound||context.state!=='running'||discovered.has(profile.batchId))return false;
    discovered.add(profile.batchId);
    emit(profile.gradeKey,b,{when:context.currentTime+.18,group:'discovery',gainScale:.5,duration:.68});
    return true;
  }
  async function play(name,{onceKey,delay=0}={}){
    if(!Object.hasOwn(levels,name)||!preferences.sound||!active||!assets[name]||
      (!unlocked&&!unlocking)||(onceKey&&once.has(onceKey)))return false;
    if(!await unlock())return false;
    const b=await buffer(name);
    if(!b||!preferences.sound||!active||context.state!=='running'||(onceKey&&once.has(onceKey)))return false;
    const now=context.currentTime,interval=name==='click'?.065:name==='coin'?.12:.035;
    // The last attachment already confirms assembly; do not stack a second cue.
    if(name==='stage'&&now-(lastPlayed.get('snap')??-Infinity)<.18)return false;
    if(now-(lastPlayed.get(name)??-Infinity)<interval)return false;
    if(onceKey)once.add(onceKey);
    lastPlayed.set(name,now);
    try{
      emit(name,b,{when:now+(Number.isFinite(delay)?limit(delay,0,1):0)});
      if(['complete','reward','gavel'].includes(name)){
        duckUntil=context.currentTime+Math.min(2.5,b.duration+.2);
        musicVolume(true);timers.clearTimeout(duckTimer);
        duckTimer=timers.setTimeout(()=>musicVolume(frictionActive),Math.min(2500,b.duration*1000+200));
      }
      return true;
    }catch(error){lastError=String(error.message);return false;}
  }
  function stopFriction(){
    frictionEpoch++;timers.clearTimeout(frictionTimer);
    frictionActive=false;frictionLevel=0;target(frictionGain?.gain,0,.012);musicVolume();
  }
  function disposeFriction(){
    if(frictionSource)try{frictionSource.stop();frictionSource.disconnect();frictionGain.disconnect();frictionFilter.disconnect();}catch{}
    frictionSource=frictionGain=frictionFilter=null;frictionKind='';
  }
  async function friction(event){
    const speed=typeof event?.speed==='number'&&Number.isFinite(event.speed)?limit(event.speed,0,900):0;
    const kind=event?.kind||'clean';
    const key=event?.equipped===specialTools[kind]?event.equipped:kind;
    const special=key!==kind;
    if(!event?.rubbing||speed<=8||!preferences.sound||!active||!['clean','fill','scrape','polish'].includes(kind)){
      stopFriction();return false;
    }
    if(special&&event.soil!==1){stopFriction();return false;}
    const epoch=++frictionEpoch;
    if(!await unlock())return false;
    const b=await buffer(key)||await buffer(kind);
    if(!b||epoch!==frictionEpoch||!active||!preferences.sound||context.state!=='running')return false;
    try{
      if(frictionKind!==key||!frictionSource){
        disposeFriction();
        frictionSource=context.createBufferSource();frictionGain=context.createGain();frictionFilter=context.createBiquadFilter();
        frictionSource.buffer=b;frictionSource.loop=true;
        frictionFilter.type=key==='watergun'?'lowpass':'bandpass';frictionFilter.Q.value=.65;frictionGain.gain.value=0;
        frictionSource.connect(frictionFilter).connect(frictionGain).connect(effectsBus);frictionSource.start();frictionKind=key;
      }
      const power=speed/900,work=event.soil===1;
      const feels={
        watergun:{frequency:1750,gain:.11+.035*power},
        gluepen:{frequency:520+180*power,gain:.055+.06*power},
        scraper:{frequency:950+700*power,gain:.075+.10*power},
        polishcloth:{frequency:360+220*power,gain:.055+.055*power},
        clean:{frequency:450+1700*power,gain:(.07+.14*power)*(work?1:.5)},
        fill:{frequency:350+600*power,gain:(.05+.08*power)*(work?1:.5)},
        scrape:{frequency:850+1400*power,gain:work?.06+.14*power:0},
        polish:{frequency:240+500*power,gain:(.035+.07*power)*(work?1:.5)}
      };
      const feel=feels[key];
      frictionActive=feel.gain>0;frictionLevel=feel.gain;frictionFrequency=feel.frequency;
      target(frictionFilter.frequency,feel.frequency,.025);target(frictionGain.gain,feel.gain,.02);
      target(frictionSource.playbackRate,.8+power*.4,.05);musicVolume(frictionActive);
      timers.clearTimeout(frictionTimer);frictionTimer=timers.setTimeout(stopFriction,110);
      return frictionActive;
    }catch(error){lastError=String(error.message);stopFriction();return false;}
  }
  function setPreferences(patch){
    sanitize(patch);
    try{storage?.setItem(KEY,JSON.stringify(preferences));}catch{}
    target(effectsBus?.gain,preferences.effectsVolume);
    if(!preferences.sound){
      cancelReveal();stopFriction();
      for(const voice of [...voices])try{target(voice.gain.gain,0,.01);voice.source.stop(context.currentTime+.04);}catch{}
    }
    if(!preferences.music)stopMusic();else void startMusic();
    musicVolume(frictionActive);
    return {...preferences};
  }
  async function setActive(value){
    active=Boolean(value);
    if(!active){
      cancelReveal();stopFriction();stopMusic();duckUntil=0;timers.clearTimeout(duckTimer);
      for(const voice of [...voices])try{voice.source.stop();endVoice(voice);}catch{}
      try{if(context?.state==='running')await context.suspend();}catch{}
    }else if(unlocked)await unlock();
  }
  function inspect(){
    return {supported:Boolean(AC),state:context?.state||'inactive',active,unlocked,preferences:{...preferences},
      musicPlaying:Boolean(musicSource)&&active&&preferences.music,musicStarts,scene,musicTrack:musicSource?.key||null,
      musicVoices:musicVoices.size,musicOffset:musicSource?.offset||positions.get(sceneTracks[scene])||0,
      frictionActive,frictionKind,frictionLevel,frictionFrequency,voices:voices.size,
      revealActive:revealBusy,revealVoices:[...voices].filter(v=>v.group==='reveal').length,
      decoded:decoded.size,played:{...played},recent:[...accepted],lastError};
  }
  return {prepare,unlock,play,reveal,cancelReveal,discovery,friction,stopFriction,setPreferences,setActive,setScene,inspect};
}
