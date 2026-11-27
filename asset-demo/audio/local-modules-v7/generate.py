"""Original sampled grade themes and material cues for approved module design."""
from pathlib import Path
import hashlib,json,math,sys,wave
import numpy as np
from scipy.signal import butter,sosfilt
from sample_api import Synth

ROOT=Path('/Users/bytedance/game/asset-demo/audio')
ASSETS=ROOT/'assets';SR=32000
SF=Path(sys.argv[1]) if len(sys.argv)>1 else Path('/tmp/shici-audio-work/GeneralUser-GS.sf2')
rng=np.random.default_rng(27112706)
manifest=json.loads((ASSETS/'manifest.json').read_text())
original=[a for a in manifest if a['id'] in {
    'clean','fill','scrape','polish','click','page','pickup','handoff','snap','cleanDone','stage','record',
    'coin','bid','gavel','unsold','complete','reward','bgm','bgm_market','bgm_collection','bgm_auction',
    'bgm_market_m1','bgm_market_m2','bgm_market_m3','bgm_market_m4'}]
assert len(original)==26
before={a['id']:hashlib.sha256((ASSETS/a['file']).read_bytes()).hexdigest() for a in original}
generated=[]
def time(d):return np.arange(round(d*SR))/SR
def fade(x,a=.008,r=.06):
    x=x.copy();na=min(len(x),round(a*SR));nr=min(len(x),round(r*SR))
    if x.ndim==1:
        x[:na]*=np.linspace(0,1,na);x[-nr:]*=np.linspace(1,0,nr)
    else:
        x[:na]*=np.linspace(0,1,na)[:,None];x[-nr:]*=np.linspace(1,0,nr)[:,None]
    return x
def noise(d,lo,hi):
    return sosfilt(butter(3,[lo,hi],fs=SR,btype='bandpass',output='sos'),rng.normal(size=len(time(d))))
def swell(d,lo,hi):
    return fade(noise(d,lo,hi)*np.sin(np.pi*time(d)/d)**1.5,.02,.04)
def contact(d,f,tau):
    t=time(d)
    return fade(sum(a*np.sin(2*np.pi*f*r*t)*np.exp(-t/tau/s)
        for r,a,s in [(1,1,1),(1.64,.23,.7),(2.35,.11,.4)]),.003,.025)
def mix(d,parts):
    x=np.zeros(len(time(d)))
    for at,y,g in parts:
        j=round(at*SR);n=min(len(y),len(x)-j)
        if n>0:x[j:j+n]+=y[:n]*g
    return x
def save(id,label,x,rms=.13,cap=.58,loop=False,origin='本地原创数值拟音；非现场实录'):
    x=np.nan_to_num(x);x-=x.mean(axis=0)
    if id.startswith(('finish_','condition_')):
        # Round isolated peaks before matching mean level; keep phrase dynamics.
        x=np.tanh(x/max(1e-9,np.sqrt(np.mean(x*x)))*.4)
    x*=min(rms/max(1e-9,np.sqrt(np.mean(x*x))),cap/max(1e-9,np.max(np.abs(x))))
    if loop:x=fade(x,.012,.012)
    filename=id+'.wav'
    with wave.open(str(ASSETS/filename),'wb') as w:
        w.setnchannels(1 if x.ndim==1 else x.shape[1]);w.setsampwidth(2);w.setframerate(SR)
        w.writeframes(np.rint(x*32767).astype('<i2').tobytes())
    a={'id':id,'name':label,'file':filename,'seconds':round(len(x)/SR,3),'loop':loop,'sampleRate':SR,
       'channels':1 if x.ndim==1 else x.shape[1],
       'peakDbFS':round(float(20*np.log10(np.max(np.abs(x)))),2),
       'rmsDbFS':round(float(20*np.log10(np.sqrt(np.mean(x*x)))),2),'origin':origin}
    generated.append(a)
    return x
def sampled(duration,notes):
    synth=Synth(gain=-9,samplerate=SR);sfid=synth.sfload(str(SF))
    for c,p in enumerate([0,24,48,42,107,46]):
        synth.program_select(c,sfid,0,p);synth.control_change(c,7,100);synth.control_change(c,10,[64,42,78,58,54,72][c])
    events=[]
    for at,length,c,pitch,velocity in notes:
        events.extend([(round(at*SR),1,c,pitch,velocity),(round((at+length)*SR),0,c,pitch,0)])
    events.sort()
    total=round(duration*SR);x=np.zeros((total,2));pos=0
    for j,on,c,p,v in events:
        j=min(j,total)
        if j>pos:x[pos:j]=np.frombuffer(synth.generate_simple(j-pos),np.float32).reshape(-1,2);pos=j
        if on:synth.noteon(c,p,v)
        else:synth.noteoff(c,p)
    if pos<total:x[pos:]=np.frombuffer(synth.generate_simple(total-pos),np.float32).reshape(-1,2)
    x=sosfilt(butter(3,2800,fs=SR,output='sos'),x,axis=0)
    for delay,g in [(.041,.035),(.065,.02)]:
        j=round(delay*SR);x[j:]+=x[:-j,::-1]*g
    return fade(x,.012,.22)

# Distinct loops: spray, soft viscous film, horn blade chatter, plush cloth.
t=time(1.6)
spray=noise(1.6,140,2300)*(.84+.10*np.cos(2*np.pi*5*t/1.6))
spray+=.10*noise(1.6,1500,2900)*(.5+.5*np.cos(2*np.pi*11*t/1.6))**3
save('watergun','竹筒水枪 · 连续水流与细溅',spray,.15,loop=True)
gel=noise(1.6,170,1100)*(.73+.21*np.cos(2*np.pi*3*t/1.6))
gel+=.18*noise(1.6,350,900)*(.5+.5*np.cos(2*np.pi*17*t/1.6))**5
save('gluepen','软头胶笔 · 黏柔挤胶',gel,.15,loop=True)
blade=noise(1.6,550,2250)*(.48+.36*(.5+.5*np.cos(2*np.pi*31*t/1.6))**2)
blade+=.12*noise(1.6,1400,2950)*(.5+.5*np.cos(2*np.pi*53*t/1.6))**4
save('scraper','牛角刮片 · 断续细屑',blade,.14,loop=True)
plush=noise(1.6,130,820)*(.78+.20*np.cos(2*np.pi*2*t/1.6))
plush+=.04*noise(1.6,620,1200)
save('polishcloth','细绒抛光布 · 厚绒缓扫',plush,.15,loop=True)
save('equip_watergun','换装水枪 · 竹柄落掌',mix(.22,[(0,contact(.19,245,.027),.6),(.027,swell(.17,170,850),.25)]),.10)
save('equip_gluepen','换装胶笔 · 笔帽短扣',mix(.16,[(0,contact(.09,680,.012),.35),(.05,swell(.1,400,1400),.4)]),.10)
save('equip_scraper','换装刮片 · 抽出皮套',swell(.25,650,2050),.12)
save('equip_polishcloth','换装抛光布 · 绒布展开',mix(.30,[(0,swell(.20,170,920),.7),(.12,swell(.17,380,1270),.32)]),.13)
save('cabinet_open','成品亮相 · 双门木榫轻开',mix(.55,[
    (0,swell(.43,150,900),.6),(.08,contact(.23,172,.055),.17),
    (.2,swell(.31,210,1120),.48)]),.10)
save('theme_apply','柜体换装 · 榫合纸落',mix(.55,[
    (0,swell(.24,250,1500),.6),(.20,contact(.2,195,.037),.46),
    (.29,swell(.23,450,1620),.25)]),.12)
save('album_open','好友册 · 卷纸展开',mix(.42,[
    (0,swell(.31,320,1800),.58),(.20,swell(.20,650,2150),.34)]),.12)

# G1 is the accepted completion sound; not rerendered or duplicated.
g1=dict(next(a for a in original if a['id']=='complete'))
g1.update(id='finish_g1',name='普品亮相 · 晴窗钢琴',origin=g1['origin']+'；复用已接入的整件完成素材')
generated.append(g1)
grade_notes={
2:[(0,.26,1,53,96),(.20,.21,1,60,89),(.40,.44,1,65,88),
   (.84,.50,1,48,77),(.84,.50,1,57,82),(.84,.50,1,60,78),
   (1.12,.58,1,53,87),(1.12,.58,1,65,85)],
3:[(0,.18,4,53,92),(.09,.18,4,57,85),(.18,.20,4,60,88),(.27,.30,4,65,92),
   (.65,.28,4,62,84),(.89,.43,4,65,86),
   (1.18,.50,0,41,62),(1.18,.50,0,53,70),(1.18,.50,0,60,65)],
4:[(0,.91,3,41,88),(0,.91,3,53,67),
   (.54,.45,0,48,80),(.54,.45,0,57,80),(.54,.45,0,60,75),
   (1.08,.72,0,41,81),(1.08,.72,0,53,78),(1.08,.72,0,65,76),
   (.95,.84,2,53,56),(.95,.84,2,60,50)],
5:[(0,.25,5,41,85),(.07,.25,5,48,83),(.14,.25,5,53,88),
   (.21,.25,5,57,87),(.28,.26,5,60,90),(.35,.40,5,65,93),(.42,.45,5,69,84),
   (.53,1.12,2,41,74),(.53,1.12,2,53,72),(.53,1.12,2,57,67),(.53,1.12,2,60,67),
   (1.02,.71,0,53,81),(1.02,.71,0,60,75),(1.02,.71,0,65,79)]
}
for grade,d in [(2,2.15),(3,2.20),(4,2.25),(5,2.30)]:
    save(f'finish_g{grade}',f'{["","普品","佳品","珍品","名品","传世品"][grade]}亮相 · {["","","木吉他三拍","古筝上行问答","低弦庄重落定","竖琴弦乐展开"][grade]}',
         sampled(d,grade_notes[grade]),.12,.65,origin='原创独立乐句；GeneralUser GS v2.0.3钢琴/吉他/古筝/竖琴/弦乐采样本地渲染，非付费生成')

save('condition_worn','品相留痕 · 干纸纤维收拢',mix(.38,[
    (0,fade(noise(.09,650,2400),.006,.03),.8),
    (.12,fade(noise(.065,850,2600),.004,.03),.55),
    (.25,fade(noise(.1,400,1700),.006,.045),.35)]),.12,.40)
save('condition_ordinary','品相一般 · 绸面单扫',swell(.50,1050,3300),.14,.45)

def porcelain(d,f):
    t=time(d)
    # Smooth rubbed resonance, no struck bell transient.
    env=np.sin(np.pi*t/d)**1.3
    phase=2*np.pi*(f*t+18*d/np.pi*(1-np.cos(np.pi*t/d)))
    return fade(env*(np.sin(phase)+.22*np.sin(phase*1.48)+.12*np.sin(phase*2.08)),.04,.06)
save('condition_good','品相良好 · 瓷面圆润共鸣',mix(.65,[
    (0,swell(.23,650,1600),.25),(.12,porcelain(.53,285),.75)]),.14,.46)
save('condition_fine','品相精良 · 双段抛亮',mix(.90,[
    (0,swell(.19,1100,3000),.65),(.10,porcelain(.22,350),.30),
    (.43,swell(.20,850,2700),.65),(.52,porcelain(.37,440),.38)]),.14,.47)
x=mix(1.1,[(0,swell(.22,500,1250),.44),(.28,swell(.24,800,2000),.50),
    (.57,swell(.28,1100,3000),.48),(.67,porcelain(.43,350),.2)])
harmony=sampled(1.1,[(.48,.38,2,53,55),(.58,.35,2,57,52),(.68,.30,2,60,48)])
x=np.repeat(x[:,None],2,axis=1)+harmony*.48/max(np.max(np.abs(harmony)),1e-9)
save('condition_excellent','品相上佳 · 三段展开与宽和声',x,.14,.47,
     origin='原创三段空气展开与低中音柔弦；GeneralUser GS v2.0.3，非铃音')

assert len(generated)==21
manifest=original+generated
assert len(manifest)==47 and len({a['id'] for a in manifest})==47
assert all(hashlib.sha256((ASSETS/a['file']).read_bytes()).hexdigest()==before[a['id']] for a in original)
(ASSETS/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n')
out=ROOT/'local-modules-v7';out.mkdir(exist_ok=True)
(out/'新增音效制作记录.json').write_text(json.dumps({
    'assets':len(manifest),'newLogicalAssets':21,'newWavFiles':20,'preservedAssetsSHA256':before,
    'gradeNotes':grade_notes,'sampleBank':'GeneralUser GS v2.0.3; license in ../local-v3/',
    'generated':generated,'paidGenerationJobs':0,'gradeConditionPeakRounding':'tanh at 0.4 normalized RMS before level matching'
},ensure_ascii=False,indent=2)+'\n')
(out/'generate.py').write_text(Path(__file__).read_text())
(out/'sample_api.py').write_text(Path('/tmp/shici-audio-work/sample_api.py').read_text())
print(json.dumps({'assets':len(manifest),'newLogicalAssets':21,'newWavFiles':20,'preserved':26},ensure_ascii=False))
