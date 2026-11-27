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
    for c,p in enumerate([0,24,48,42]):
        synth.program_select(c,sfid,0,p);synth.control_change(c,7,100);synth.control_change(c,10,[64,42,78,58][c])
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
2:[(0,.30,0,57,76),(.16,.35,0,60,75),(.34,.54,0,65,71),
   (.60,.67,1,57,63),(.80,.65,1,60,60),(1.0,.66,1,65,57),(.75,.65,0,53,52)],
3:[(0,.38,0,53,77),(.22,.38,0,60,73),(.44,.44,0,57,73),
   (.34,.8,2,53,53),(.34,.8,2,60,51),(.64,.67,0,65,71),(1.0,.56,0,60,61)],
4:[(0,.40,0,60,76),(.25,.40,0,57,73),(.50,.55,0,65,75),
   (.13,1.04,3,41,47),(.42,.94,2,53,50),(.42,.94,2,57,48),(.87,.65,0,60,67),(1.12,.50,0,53,57)],
5:[(0,.46,0,53,80),(.22,.50,0,60,74),(.54,.54,0,65,77),
   (.06,1.20,3,41,52),(.29,1.1,2,53,57),(.49,.9,2,57,52),(.66,.85,2,60,50),
   (.96,.67,0,57,60),(1.15,.6,0,60,66)]
}
for grade,d in [(2,2.15),(3,2.20),(4,2.25),(5,2.30)]:
    save(f'finish_g{grade}',f'{["","普品","佳品","珍品","名品","传世品"][grade]}亮相 · 独立温暖编配',
         sampled(d,grade_notes[grade]),.12,.65,origin='原创低中音编配；GeneralUser GS v2.0.3钢琴/吉他/弦乐采样本地渲染，非付费生成')

save('condition_worn','品相留痕 · 暖纸微晕',swell(.38,180,850),.12,.40)
save('condition_ordinary','品相一般 · 单次轻扫',swell(.50,450,1700),.13,.45)
save('condition_good','品相良好 · 温润光弧',mix(.65,[
    (0,swell(.54,550,1450),.6),(.19,swell(.44,230,810),.60)]),.14,.46)
for id,label,d,pulses in [
    ('condition_fine','品相精良 · 细润双扫',.9,[(0,.49),(.32,.48)]),
    ('condition_excellent','品相上佳 · 莹润三扫',1.1,[(0,.48),(.29,.48),(.57,.46)])]:
    x=mix(d,[(a,swell(b,330+120*i,1600),.65-.08*i) for i,(a,b) in enumerate(pulses)])
    # Soft harmony expands at the tail; no bells, tuned chimes or high stings.
    harmony=sampled(d,[(d*.30,.38,2,57,40),(d*.38,.38,2,60,36)])
    x=np.repeat(x[:,None],2,axis=1)+harmony*.23/max(np.max(np.abs(harmony)),1e-9)
    save(id,label,x,.14,.47,origin='原创柔光拟音与中音柔弦采样；GeneralUser GS v2.0.3，非铃音')

assert len(generated)==21
manifest=original+generated
assert len(manifest)==47 and len({a['id'] for a in manifest})==47
assert all(hashlib.sha256((ASSETS/a['file']).read_bytes()).hexdigest()==before[a['id']] for a in original)
(ASSETS/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n')
out=ROOT/'local-modules-v6';out.mkdir(exist_ok=True)
(out/'新增音效制作记录.json').write_text(json.dumps({
    'assets':len(manifest),'newLogicalAssets':21,'newWavFiles':20,'preservedAssetsSHA256':before,
    'gradeNotes':grade_notes,'sampleBank':'GeneralUser GS v2.0.3; license in ../local-v3/',
    'generated':generated,'paidGenerationJobs':0
},ensure_ascii=False,indent=2)+'\n')
(out/'generate.py').write_text(Path(__file__).read_text())
(out/'sample_api.py').write_text(Path('/tmp/shici-audio-work/sample_api.py').read_text())
print(json.dumps({'assets':len(manifest),'newLogicalAssets':21,'newWavFiles':20,'preserved':26},ensure_ascii=False))
