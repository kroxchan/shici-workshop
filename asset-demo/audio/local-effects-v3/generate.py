from pathlib import Path
import json,wave,hashlib
import numpy as np
from scipy.signal import butter,sosfilt

ROOT=Path('/Users/bytedance/game/asset-demo/audio')
OUT=ROOT/'assets';SR=22050
rng=np.random.default_rng(27112703)
manifest=json.loads((OUT/'manifest.json').read_text())
before={a['id']:hashlib.sha256((OUT/a['file']).read_bytes()).hexdigest() for a in manifest}
report=[]
def noise(seconds,low,high):
    n=round(seconds*SR)
    return sosfilt(butter(3,[low,high],btype='bandpass',fs=SR,output='sos'),rng.normal(size=n))
def fade(x,attack=.006,release=.025):
    x=x.copy();a=min(len(x),round(attack*SR));b=min(len(x),round(release*SR))
    x[:a]*=np.linspace(0,1,a);x[-b:]*=np.linspace(1,0,b);return x
def contact(f=210,seconds=.16,decay=42):
    t=np.arange(round(seconds*SR))/SR
    # Brief, heavily damped contact modes, not a bell or musical note sequence.
    x=sum(amp*np.sin(2*np.pi*f*ratio*t+.12)*np.exp(-t*decay*(1+i*.6))
          for i,(ratio,amp) in enumerate([(1,1),(1.71,.23),(2.47,.09)]))
    x+=noise(seconds,150,1700)*.2*np.exp(-t*80)
    return fade(x,.004,.025)
def cloth(seconds=.2,low=150,high=1600):
    t=np.arange(round(seconds*SR))/SR
    return fade(noise(seconds,low,high)*np.sin(np.pi*t/seconds)**1.5,.015,.045)
def mix(seconds,parts):
    x=np.zeros(round(seconds*SR))
    for at,y,gain in parts:
        i=round(at*SR);n=min(len(y),len(x)-i)
        if n>0:x[i:i+n]+=y[:n]*gain
    return x
def save(id,label,x,peak=.4):
    x=np.nan_to_num(x);x=x/max(1e-12,float(np.max(np.abs(x))))*peak
    a=next(a for a in manifest if a['id']==id)
    with wave.open(str(OUT/a['file']),'wb') as w:
        w.setnchannels(1);w.setsampwidth(2);w.setframerate(SR)
        w.writeframes((x*32767).astype('<i2').tobytes())
    fft=np.fft.rfft(x);freq=np.fft.rfftfreq(len(x),1/SR)
    power=np.abs(fft)**2
    a.update(name=label,seconds=round(len(x)/SR,3),sampleRate=SR,
        peakDbFS=round(20*np.log10(peak),2),
        origin='本地原创数值合成；柔和材质反馈，无铃音或拨弦乐句，非实录')
    report.append(dict(id=id,name=label,seconds=a['seconds'],peakDbFS=a['peakDbFS'],
        above2500HzEnergyPercent=round(float(power[freq>2500].sum()/power.sum()*100),3),
        beforeSHA256=before[id],afterSHA256=hashlib.sha256((OUT/a['file']).read_bytes()).hexdigest()))
def loop(id,label,low,high,texture):
    n=round(SR*1.6);freq=np.fft.rfftfreq(n,1/SR)
    spec=np.fft.rfft(rng.normal(size=n))
    band=(1-np.exp(-(freq/low)**4))*np.exp(-(freq/high)**4)/np.sqrt(np.maximum(freq,100))
    x=np.fft.irfft(spec*band,n)
    t=np.arange(n)/n;x*=.85+.10*np.cos(2*np.pi*t*texture)+.05*np.cos(2*np.pi*t*(texture+2))
    # Periodic endpoints share a zero, eliminating a click at the loop join.
    save(id,label,fade(x,.012,.012),.48)
loop('clean','擦洗 · 柔和湿布细擦',160,2600,3)
loop('fill','填缝 · 细料轻抹',110,1400,2)
loop('scrape','刮平 · 收敛刮片细擦',450,2700,5)
loop('polish','抛光 · 软布轻拭',100,1300,2)
save('click','点击 · 低柔木质轻触',contact(240,.10),.32)
save('page','翻页 · 柔和纸页轻响',cloth(.30,250,2100),.36)
save('pickup','拾取 · 陶片短促轻碰',mix(.18,[(0,contact(320,.16,55),.6),(.02,cloth(.13),.18)]))
save('handoff','归盘 · 木托盘轻放',mix(.23,[(0,contact(190,.18),.7),(.035,cloth(.18,120,1100),.22)]))
save('snap','拼接 · 柔和断口轻合',mix(.18,[(0,contact(190,.15,48),.65),(.018,cloth(.15),.15)]),.40)
save('cleanDone','单片洗净 · 布面轻收',mix(.24,[(0,cloth(.22,180,1600),.6),(.06,contact(230,.14,60),.2)]),.34)
save('stage','工序完成 · 双次柔木轻触',mix(.32,[(0,contact(210,.14),.45),(.13,contact(260,.16,50),.28)]),.36)
save('record','收入图鉴 · 纸页落印',mix(.40,[(0,cloth(.29,250,1700),.4),(.20,contact(180,.18),.45)]),.40)
save('coin','铜钱 · 哑光铜钱轻落',mix(.32,[(0,contact(540,.12,85),.35),(.065,contact(420,.12,85),.25),(.145,contact(230,.14,60),.45)]),.38)
save('bid','竞价 · 举牌木质轻触',mix(.18,[(0,contact(280,.15,55),.5),(.025,cloth(.14,180,1400),.15)]),.36)
save('gavel','拍卖 · 柔化木槌落槌',mix(.32,[(0,contact(170,.24,30),.8),(.045,contact(220,.17,48),.12)]),.48)
save('unsold','流拍 · 纸牌轻放',mix(.35,[(0,cloth(.25,100,950),.35),(.15,contact(150,.18,40),.25)]),.32)
save('complete','修复完成 · 成器轻放与布面收拢',mix(.70,[
    (0,cloth(.38,100,1200),.2),(.09,contact(180,.25,27),.55),
    (.29,contact(240,.21,38),.17),(.42,cloth(.26,140,950),.16)]),.45)
save('reward','领取奖励 · 铜钱入袋',mix(.52,[
    (0,cloth(.24,150,1300),.23),(.09,contact(480,.13,85),.3),
    (.19,contact(390,.14,85),.23),(.28,contact(210,.19,48),.35)]),.40)
(OUT/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n')
music=[a for a in manifest if a['id'].startswith('bgm')]
assert all(before[a['id']]==hashlib.sha256((OUT/a['file']).read_bytes()).hexdigest() for a in music)
assert len(report)==18 and all(a['beforeSHA256']!=a['afterSHA256'] for a in report)
record={'version':'all-effects-v3','replaced':18,'musicFilesUnchanged':len(music),
        'notes':'All 18 audition-board effects replaced; no bell generators, tuned plucks or melodic completion stings. High frequency energy alone is not a listening quality verdict.',
        'effects':report}
directory=ROOT/'local-effects-v3';directory.mkdir(exist_ok=True)
(directory/'完整音效替换记录.json').write_text(json.dumps(record,ensure_ascii=False,indent=2)+'\n')
(directory/'generate.py').write_text(Path(__file__).read_text())
print(json.dumps(record,ensure_ascii=False,indent=2))
