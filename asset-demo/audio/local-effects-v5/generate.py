"""Build differentiated material cues and a matched old/new sequence review."""
from pathlib import Path
import base64, hashlib, html, io, json, re, wave
import numpy as np
from scipy.signal import butter, sosfilt, resample_poly
from math import gcd

ROOT=Path('/Users/bytedance/game/asset-demo')
ASSETS=ROOT/'audio/assets'
WORK=Path(__file__).parent
SR=22050
rng=np.random.default_rng(50_271127)
manifest=json.loads((ASSETS/'manifest.json').read_text())
assets={x['id']:x for x in manifest}
before=WORK/'pre-material-cues'
before.mkdir(exist_ok=True)
for id,a in assets.items():
    dest=before/a['file']
    if not id.startswith('bgm') and not dest.exists():
        dest.write_bytes((ASSETS/a['file']).read_bytes())
engine=(ROOT/'audio/engine.mjs').read_text()
levels={k:float(v) for k,v in re.findall(r'(\w+):(\.?\d+(?:\.\d+)?)',engine.split('const levels={')[1].split('};')[0])}
report={}
def t(d): return np.arange(round(d*SR))/SR
def noise(d,lo,hi):
    return sosfilt(butter(3,[lo,hi],btype='bandpass',fs=SR,output='sos'),rng.normal(size=len(t(d))))
def window(d,a,r):
    u=t(d)
    return np.clip(u/a,0,1)**1.4*np.clip((d-u-1/SR)/r,0,1)**1.4
def rush(d,lo,hi,a,r): return noise(d,lo,hi)*window(d,a,r)
def modes(d,parts):
    u=t(d);x=np.zeros(len(u))
    for f,g,tau in parts:x+=g*np.sin(2*np.pi*f*u)*np.exp(-u/tau)
    return x*window(d,.002,.016)
def grain(d,lo,hi,decay):
    return noise(d,lo,hi)*np.exp(-t(d)/decay)*window(d,.002,.012)
def layer(d,*parts):
    x=np.zeros(len(t(d)))
    for at,y,g in parts:
        at=round(at*SR);n=max(0,min(len(y),len(x)-at))
        x[at:at+n]+=y[:n]*g
    return x
def db(g): return round(float(20*np.log10(max(g,1e-12))),2)
def wav_bytes(x):
    f=io.BytesIO()
    with wave.open(f,'wb') as w:
        w.setnchannels(1 if x.ndim==1 else x.shape[1]);w.setsampwidth(2);w.setframerate(SR)
        w.writeframes(np.rint(x*32767).astype('<i2').tobytes())
    return f.getvalue()
def save(id,label,x,mixed=-37,cap=.56):
    raw=np.sqrt(np.mean(x*x))
    gain=.7*levels.get(id,.13)
    x*=min(10**(mixed/20)/gain/raw,cap/np.max(np.abs(x)))
    raw=wav_bytes(x)
    (ASSETS/assets[id]['file']).write_bytes(raw)
    assets[id].update(name=label,seconds=round(len(x)/SR,3),sampleRate=SR,channels=1,
        origin='本地原创数值拟音；非实录',peakDbFS=db(np.max(np.abs(x))),
        rmsDbFS=db(np.sqrt(np.mean(x*x))))
    report[id]={'name':label,'rmsDbFS':assets[id]['rmsDbFS'],'defaultMixedRmsDbFS':db(gain*np.sqrt(np.mean(x*x))),
        'sha256':hashlib.sha256(raw).hexdigest()}
def periodic(d,bands,texture):
    x=np.zeros(len(t(d)))
    for lo,hi,g in bands:
        y=noise(d,lo,hi)
        # Make the filters and the texture repeat without a hard splice.
        k=round(.02*SR);y[:k]*=np.linspace(0,1,k);y[-k:]*=np.linspace(1,0,k)
        x+=g*y
    return x*texture

# Cloth strokes, dry mineral grit, blade chatter and soft polishing use different textures.
u=t(1.6)
save('clean','擦洗 · 湿刷的往复擦声',periodic(1.6,[(290,1970,1),(1900,3100,.14)],
    .57+.30*np.cos(2*np.pi*3*u/1.6)+.12*np.cos(2*np.pi*6*u/1.6)), -44)
save('fill','填缝 · 细料压入缝隙',periodic(1.6,[(260,960,1),(980,2060,.55)],
    .63+.21*np.cos(2*np.pi*7*u/1.6)+.15*np.cos(2*np.pi*13*u/1.6)), -45)
save('scrape','刮平 · 刮片掠过接缝',periodic(1.6,[(880,2470,.9),(2400,3300,.28)],
    .59+.22*np.cos(2*np.pi*5*u/1.6)+.18*np.cos(2*np.pi*49*u/1.6)), -44)
save('polish','抛光 · 绒布缓扫',periodic(1.6,[(175,740,1),(810,1280,.14)],
    .79+.20*np.cos(2*np.pi*2*u/1.6)), -45)
save('click','点击 · 细小按扣',grain(.075,480,1850,.014),-43,.39)
save('page','翻页 · 纸页掀起落下',layer(.40,
    (0,rush(.31,370,1340,.15,.12),.65),(.19,rush(.19,830,2110,.085,.075),.29)),-40)
save('pickup','拾取 · 碎片离开沙面',layer(.19,
    (0,rush(.18,680,2450,.034,.13),.55),(.037,grain(.075,720,2260,.012),.21),
    (.065,grain(.085,920,2900,.019),.16)),-39)
save('cleanDone','单片洗净 · 湿布擦尾',layer(.26,
    (0,rush(.24,620,2300,.065,.14),.55),(.08,rush(.17,245,790,.032,.12),.72)),-40)
save('snap','拼接 · 陶片断口咬合',layer(.13,
    (0,rush(.047,720,1800,.023,.019),.30),
    (.035,grain(.08,1000,2900,.012),.44),
    (.035,modes(.083,[(575,.62,.012),(1045,.26,.006),(1530,.11,.004)]),.65)),-36)
save('handoff','归盘 · 落在木托后滑停',layer(.33,
    (0,modes(.15,[(219,1,.036),(329,.37,.020),(475,.19,.013)]),.69),
    (.034,rush(.27,210,1010,.044,.20),.72),
    (.12,grain(.115,230,840,.036),.18)),-36.5)
save('record','收入图鉴 · 纸页压章',layer(.49,
    (0,rush(.30,410,1760,.058,.15),.59),
    (.20,modes(.23,[(143,1,.033),(286,.22,.017)]),.42),
    (.205,grain(.15,185,920,.024),.54)),-35.5)
def rattles(d,starts,lo,hi):
    return layer(d,*[(at,grain(.12,lo+30*i,hi+95*i,.019),gain) for i,(at,gain) in enumerate(starts)])
save('coin','铜钱 · 三枚依次滑落',layer(.35,
    (0,rattles(.30,[(.017,.69),(.079,.54),(.153,.37)],1040,2820),1),
    (.02,modes(.24,[(745,.36,.024),(1127,.13,.010),(1597,.09,.007)]),.46),
    (.19,rush(.15,330,950,.02,.10),.27)),-34.5)
save('bid','竞价 · 硬纸牌弹起',layer(.22,
    (.008,grain(.086,1630,3450,.022),.63),
    (.066,grain(.094,1340,2720,.029),.54),
    (.085,rush(.122,530,1300,.021,.086),.21)),-37)
save('gavel','成交 · 木槌单击与案面余震',layer(.31,
    (0,modes(.26,[(107,1,.064),(184,.61,.044),(291,.28,.022),(435,.16,.014)]),.84),
    (0,grain(.12,325,1750,.025),.66),
    (.018,modes(.24,[(153,.43,.047),(249,.23,.034)],),.47)),-30.5,.64)
save('unsold','流拍 · 纸牌缓落在布上',layer(.47,
    (0,rush(.37,215,1030,.081,.22),.75),
    (.21,grain(.23,125,465,.063),.57)),-39)
save('reward','领取奖励 · 钱串落入布袋',layer(.57,
    (0,rush(.22,225,1120,.048,.14),.49),
    (.075,rattles(.31,[(.009,.7),(.039,.66),(.077,.55),(.121,.42),(.162,.25)],930,2550),.72),
    (.23,rush(.33,130,760,.056,.21),.68)),-32.5)
assert len(report)==16
for id,a in assets.items():
    if id.startswith('bgm'): continue
    old=hashlib.sha256((before/a['file']).read_bytes()).hexdigest()
    assert (old!=hashlib.sha256((ASSETS/a['file']).read_bytes()).hexdigest())==(id in report)
(ASSETS/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n')

def read(id,old):
    a=assets[id]
    p=(before if old and not id.startswith('bgm') else ASSETS)/a['file']
    with wave.open(str(p),'rb') as w:
        sr=w.getframerate();n=w.getnchannels()
        x=np.frombuffer(w.readframes(w.getnframes()),'<i2').reshape(-1,n)/32768
    if sr!=SR:
        k=gcd(sr,SR);x=resample_poly(x,SR//k,sr//k,axis=0)
    return x if n==2 else np.repeat(x,2,axis=1)

sequences=[
 ('工坊① · 擦洗、归盘与拼接','先听碎片从沙面拾起，再听湿刷、洗净、归盘、连续三次拼接。',
  'bgm',7.0,[(.6,'pickup'),(1,'clean',1.12),(2.18,'cleanDone'),(2.61,'handoff'),(3.48,'snap'),(4.05,'snap'),(4.70,'snap'),(5.26,'fill',1.14)]),
 ('工坊② · 刮平、抛光与整件完成','对照刮片和绒布的质地，听工序短提示与整件完成的钢琴收尾。',
  'bgm',8.9,[(.65,'scrape',1.5),(2.29,'stage'),(3.30,'polish',1.49),(5.0,'complete')]),
 ('市场与图鉴 · 付款、入藏和领奖','连听按扣、翻纸、付钱、压章、钱串入袋。',
  'bgm_collection',7.0,[(.55,'click'),(.8,'page'),(1.7,'coin'),(2.8,'record'),(4.15,'reward')]),
 ('拍卖 · 举牌、落槌、到账或流拍','三次举牌后听落槌及160毫秒后的铜钱；另一轮以流拍收尾。',
  'bgm_auction',7.1,[(.7,'bid'),(.96,'bid'),(1.22,'bid'),(1.5,'gavel'),(1.66,'coin'),(3.9,'bid'),(4.16,'bid'),(4.42,'unsold')])
]
assert {e[1] for s in sequences for e in s[4]}==set(assets)-{id for id in assets if id.startswith('bgm')}
feel={'clean':(1250,.13),'fill':(680,.097),'scrape':(1560,.135),'polish':(540,.075)}
def render_mix(s,old):
    _,_,music,duration,events=s
    n=round(duration*SR);y=np.zeros((n,2));duck=np.ones(n)
    music=read(music,False)[5*SR:5*SR+n]*.066
    for event in events:
        at,id,*length=event;j=round(at*SR)
        x=read(id,old)
        if length:
            l=round(length[0]*SR);x=x[:l]
            f,g=feel[id]
            x=sosfilt(butter(2,[f*.5,f*1.6],btype='bandpass',fs=SR,output='sos'),x,axis=0)*g
            x*=window(len(x)/SR,.035,.065)[:,None]
        else:x*=levels[id]
        y[j:j+len(x)]+=x*.7
        if length or id in ['complete','reward','gavel']:
            l=min(n-j,len(x)+round(.20*SR))
            duck[j:j+l]=np.minimum(duck[j:j+l],1-.37*window(l/SR,.14,.20))
    y+=music*duck[:,None]
    y*=window(duration,.20,.55)[:,None]
    return y
mixes=[(render_mix(s,True),render_mix(s,False)) for s in sequences]
peak=max(np.max(np.abs(x)) for pair in mixes for x in pair)
review_gain=min(4,.82/peak)
rows=[]
for s,(old,new) in zip(sequences,mixes):
    cards=[]
    for label,x in [('上一版',old),('新版',new)]:
        uri=base64.b64encode(wav_bytes(x*review_gain)).decode()
        cards.append(f'<label>{label}<audio controls preload="none" src="data:audio/wav;base64,{uri}"></audio></label>')
    rows.append(f'<article><h2>{html.escape(s[0])}</h2><p>{html.escape(s[1])}</p><div>{"".join(cards)}</div></article>')
(ROOT/'拾瓷工坊-整套音效对比.html').write_text("""<!doctype html><html lang="zh-CN"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>拾瓷工坊 · 整套音效对比</title>
<style>*{box-sizing:border-box}body{background:#eee8d5;color:#414a41;margin:0;font:16px/1.6 system-ui,sans-serif}
main{margin:auto;max-width:820px;padding:30px 20px}article{background:#faf5e6;border:1px solid #d0c09b;border-radius:12px;padding:19px;margin:16px 0}
h1{font-size:27px}h2{font-size:18px;margin:0}p{margin:8px 0 14px}article div{display:flex;gap:14px;flex-wrap:wrap}
label{display:block;flex:1 1 240px;font-size:14px}audio{display:block;width:100%;margin-top:7px}</style>
<main><h1>拾瓷工坊 · 整套音效对比</h1><p>每组新旧使用同一段音乐、同一动作顺序和同一播放电平基准。四段涵盖18项互动音效，可听材质反差和操作节奏；为快速试听，动作间隔有所压缩。</p>"""
    +''.join(rows)+"""</main><script>const players=[...document.querySelectorAll('audio')];for(const a of players)a.addEventListener('play',()=>{for(const b of players)if(a!==b)b.pause();});</script></html>""")

def signature(id,old):
    x=np.mean(read(id,old),axis=1)
    # Relative spectrum and time envelope, measured independently of cue volume.
    f=np.fft.rfftfreq(len(x),1/SR);p=abs(np.fft.rfft(x))**2
    bands=[0,165,300,500,820,1250,1850,2600,3800,5200,SR/2+1]
    b=np.sqrt([p[(f>=lo)&(f<hi)].sum()/p.sum() for lo,hi in zip(bands,bands[1:])])
    frames=np.asarray([np.sum(z*z) for z in np.array_split(np.pad(x,(0,max(0,round(.6*SR)-len(x))))[:round(.6*SR)],15)])
    e=np.sqrt(frames/frames.sum())
    return np.r_[b,e]/2**.5
pairs=[('snap','handoff'),('snap','gavel'),('bid','gavel'),('handoff','gavel'),('coin','reward'),('page','bid')]
contrast={f'{a}/{b}':{v:round(float(np.dot(signature(a,old),signature(b,old))),3)
    for v,old in [('previous',True),('current',False)]} for a,b in pairs}
audit={'updatedEffects':report,'preservedEffects':['stage','complete'],'sceneBgmCount':8,
       'pairSpectralTemporalSimilarity':contrast,'sequencePeakDbFSBeforePreviewGain':db(peak),
       'reviewOutputPeakDbFS':db(peak*review_gain),'sequenceEffectCoverage':18}
out=ROOT/'audio/local-effects-v5';out.mkdir(exist_ok=True)
(out/'整套音效检查.json').write_text(json.dumps(audit,ensure_ascii=False,indent=2)+'\n')
(out/'generate.py').write_text(Path(__file__).read_text())
print(json.dumps(audit,ensure_ascii=False,indent=2))
