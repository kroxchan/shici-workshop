const WX=typeof wx!=='undefined'&&typeof wx.createCanvas==='function'?wx:null;
export function createRuntime(){
  const root=globalThis;
  const screen=WX?(root.canvas||root.window?.canvas||WX.createCanvas()):document.getElementById('game');
  const info=WX?.getWindowInfo?.()||WX?.getSystemInfoSync?.()||{};
  const width=info.windowWidth||innerWidth,height=info.windowHeight||innerHeight;
  const runtime={wechat:!!WX,screen,width,height,pixelRatio:Math.min(info.pixelRatio||root.devicePixelRatio||1,2),
    safeTop:WX?Math.max(88,(info.safeArea?.top||0)+40):50,
    canvas(w,h){const c=WX?WX.createCanvas():document.createElement('canvas');c.width=w;c.height=h;return c;},
    image(path){return new Promise((resolve,reject)=>{
      const image=WX?WX.createImage():new Image();image.onload=()=>resolve(image);image.onerror=()=>reject(new Error(`素材加载失败: ${path}`));image.src=path;
    });},
    storage:{
      read(){try{const value=WX?WX.getStorageSync('shici-unified-v1'):localStorage.getItem('shici-unified-v1');return value?typeof value==='string'?JSON.parse(value):value:null;}catch(e){throw new Error('存档读取失败，请保留原数据后重试');}},
      write(data){const text=JSON.stringify(data);if(WX)WX.setStorageSync('shici-unified-v1',text);else localStorage.setItem('shici-unified-v1',text);}
    },
    vibrate(){WX?.vibrateShort?.({type:'light',fail:()=>{}});},
    onHide(fn){if(WX)WX.onHide(fn);else{addEventListener('blur',fn);document.addEventListener('visibilitychange',()=>{if(document.hidden)fn();});}},
    onShow(fn){if(WX)WX.onShow(fn);else addEventListener('focus',fn);},
    now:()=>performance.now(),
    frame:fn=>root.requestAnimationFrame(fn)
  };
  const packages=new Map();
  runtime.loadPackage=name=>{
    if(!WX)return Promise.resolve();
    if(!packages.has(name))packages.set(name,new Promise((resolve,reject)=>{
      WX.loadSubpackage({name,success:resolve,fail:error=>{packages.delete(name);reject(new Error(`器物素材包加载失败: ${name}`));}});
    }));
    return packages.get(name);
  };
  // The delivered model painter only needs createElement('canvas').
  if(WX&&!root.document)root.document={createElement:tag=>{
    if(tag==='canvas')return runtime.canvas(1,1);
    throw new Error(`微信平台不支持 DOM ${tag}`);
  }};
  return runtime;
}

export class ToolFeedback{
  constructor(runtime){this.runtime=runtime;this.enabled=true;this.vibration=true;this.last=0;this.gain=null;this.audio=null;}
  begin(){
    if(!this.enabled||this.audio)return;
    const Context=globalThis.AudioContext||globalThis.webkitAudioContext;
    if(!Context)return;
    try{
      this.audio=new Context();const buffer=this.audio.createBuffer(1,this.audio.sampleRate,this.audio.sampleRate),data=buffer.getChannelData(0);
      for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1)*.7;
      const noise=this.audio.createBufferSource();noise.buffer=buffer;noise.loop=true;
      this.filter=this.audio.createBiquadFilter();this.filter.type='bandpass';this.filter.Q.value=.5;
      this.gain=this.audio.createGain();this.gain.gain.value=0;
      noise.connect(this.filter);this.filter.connect(this.gain);this.gain.connect(this.audio.destination);noise.start();this.noise=noise;
    }catch(e){this.audio=null;}
  }
  update(kind,speed,working){
    this.last=this.runtime.now();const power=Math.min(900,speed)/900;
    const level=this.enabled&&speed>8&&working?(kind==='polish'?.008+power*.015:kind==='scrape'?.022+power*.04:.018+power*.055):0;
    if(this.audio&&this.gain){
      this.audio.resume?.();this.filter.frequency.setTargetAtTime((kind==='polish'?240:kind==='scrape'?850:450)+power*1500,this.audio.currentTime,.03);
      this.gain.gain.setTargetAtTime(level,this.audio.currentTime,.025);
    }
    if(working&&this.vibration&&this.last-(this.lastPulse||0)>(kind==='polish'?360:150)){
      this.runtime.vibrate();this.lastPulse=this.last;
    }
  }
  tick(){if(this.runtime.now()-this.last>110)this.stop();}
  stop(){if(this.audio&&this.gain)this.gain.gain.setTargetAtTime(0,this.audio.currentTime,.02);}
}
