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
unchangedModules={a['id']:hashlib.sha256((ASSETS/a['file']).read_bytes()).hexdigest() for a in manifest
    if a['id'] in ['watergun','gluepen','scraper','polishcloth','equip_watergun','equip_gluepen',
        'equip_scraper','equip_polishcloth','cabinet_open','theme_apply','album_open']}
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
    for c,p in enumerate([0,24,48,42,107,46,45,60]):
        synth.program_select(c,sfid,0,p);synth.control_change(c,7,[100,78,76,68,78,88,94,96][c])
        synth.control_change(c,10,[64,42,78,58,54,72,38,64][c])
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
2:[(0,.28,0,53,83),(.15,.28,0,57,80),(.30,.28,0,60,80),(.45,.32,0,65,83),
   (.80,.24,0,60,75),(1.0,.24,0,57,71),
   (0,.48,1,53,60),(.74,.40,1,48,58),(1.2,.50,1,53,61)],
3:[(0,.23,0,53,81),(.10,.23,0,57,80),(.20,.23,0,60,80),(.30,.28,0,65,84),
   (.60,.26,0,60,78),(.80,.24,0,65,82),
   (0,.44,1,48,56),(.88,.46,1,53,61)],
4:[(0,.19,0,53,83),(.11,.19,0,57,81),(.22,.19,0,60,81),(.33,.24,0,65,85),
   (.60,.22,0,69,86),(.72,.22,0,65,82),(.84,.23,0,60,77),(1.05,.22,0,65,83)],
5:[(0,.25,0,53,82),(.12,.25,0,57,79),(.24,.26,0,60,81),
   (.56,.32,0,65,85),(.72,.32,0,69,87),(.88,.34,0,72,85),
   (.12,1.12,3,41,54),(1.36,.62,3,41,57)]
}
def chord(g,at,length,channel,pitches,velocity):
    grade_notes[g].extend((at,length,channel,p,velocity) for p in pitches)
chord(2,1.20,.55,0,[53,57,60,65],74)
chord(3,1.08,.63,0,[53,57,60,65],78)
grade_notes[3].extend((i*.065,.32,5,p,74) for i,p in enumerate([48,53,57,60,65]))
chord(4,.49,.23,0,[53,57,60,65],64)
chord(4,1.26,.52,0,[53,57,60,69],77)
grade_notes[4].extend((i*.14,.17,6,p,79) for i,p in enumerate([48,53,57,60]))
grade_notes[4].extend((.62+i*.14,.17,6,p,78) for i,p in enumerate([53,57,60,65]))
grade_notes[5].extend((i*.06,.39,5,p,82) for i,p in enumerate([41,48,53,57,60,65,69,72,69]))
chord(5,.22,.70,7,[53,60],82)
chord(5,1.06,.88,7,[53,57,60],81)
chord(5,.42,.94,2,[41,53,57,60],68)
chord(5,1.36,.62,2,[41,53,57,60,65],76)
chord(5,1.36,.62,0,[41,53,57,60,65],78)
for grade,d in [(2,2.15),(3,2.20),(4,2.25),(5,2.30)]:
    save(f'finish_g{grade}',f'{["","普品","佳品","珍品","名品","传世品"][grade]}亮相 · {["","","钢琴吉他回应","钢琴竖琴升阶","钢琴拨弦双句","圆号弦乐终章"][grade]}',
         sampled(d,grade_notes[grade]),.12,.65,origin='原创F大调品质递进乐句；GeneralUser GS v2.0.3钢琴/吉他/竖琴/拨弦/圆号/弦乐采样本地渲染，非付费生成')

save('condition_worn','品相留痕 · 干纸纤维收拢',mix(.38,[
    (0,fade(noise(.09,650,2400),.006,.03),.8),
    (.12,fade(noise(.065,850,2600),.004,.03),.55),
    (.25,fade(noise(.1,400,1700),.006,.045),.35)]),.12,.40)
save('condition_ordinary','品相一般 · 绸面单扫',swell(.50,1050,3300),.14,.45)

save('condition_good','品相良好 · 低柔釉面摩擦',mix(.65,[
    (0,swell(.62,130,650),.85),(.10,swell(.42,760,1350),.14)]),.14,.46)
save('condition_fine','品相精良 · 双段抛亮',mix(.90,[
    (0,swell(.24,850,2600),.65),(.08,swell(.18,240,650),.20),
    (.43,swell(.28,900,2850),.70),(.49,swell(.30,270,760),.22)]),.14,.47)
# No notes, periodic resonance or chord in any condition; spatial growth only.
left=mix(1.1,[(0,swell(.22,250,950),.65),(.29,swell(.25,850,2100),.46),
    (.57,swell(.39,1200,3400),.45)])
right=mix(1.1,[(0,swell(.22,250,950),.45),(.29,swell(.25,850,2100),.56),
    (.57,swell(.39,1200,3400),.68)])
save('condition_excellent','品相上佳 · 三段渐宽绒光',np.stack([left,right],axis=1),.14,.47,
     origin='原创三段空气与细绒空间展开；无旋律、无共鸣音高、无铃音')

assert len(generated)==21
manifest=original+generated
assert len(manifest)==47 and len({a['id'] for a in manifest})==47
assert all(hashlib.sha256((ASSETS/a['file']).read_bytes()).hexdigest()==before[a['id']] for a in original)
assert all(hashlib.sha256((ASSETS/(id+'.wav')).read_bytes()).hexdigest()==digest for id,digest in unchangedModules.items())
(ASSETS/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n')
out=ROOT/'local-modules-v8';out.mkdir(exist_ok=True)
reference=out/'reference-v7';reference.mkdir(exist_ok=True)
for id in ['finish_g4','finish_g5','condition_good','condition_excellent']:
    if not (reference/(id+'.wav')).exists():
        (reference/(id+'.wav')).write_bytes((Path('/tmp/shici-audio-work/v7-reference')/(id+'.wav')).read_bytes())
(out/'新增音效制作记录.json').write_text(json.dumps({
    'assets':len(manifest),'newLogicalAssets':21,'newWavFiles':20,'preservedAssetsSHA256':before,
    'preservedOtherModulesSHA256':unchangedModules,
    'gradeNotes':grade_notes,'sampleBank':'GeneralUser GS v2.0.3; license in ../local-v3/',
    'conditionHasPitchedLayer':False,'conditionCueAt':.84,'commonHarmony':[53,57,60],
    'gradeInstruments':{'2':['piano','guitar'],'3':['piano','guitar','harp'],
        '4':['piano','pizzicato'],'5':['piano','harp','cello','strings','french_horn']},
    'generated':generated,'paidGenerationJobs':0,'gradeConditionPeakRounding':'tanh at 0.4 normalized RMS before level matching'
},ensure_ascii=False,indent=2)+'\n')
(out/'generate.py').write_text(Path(__file__).read_text())
(out/'sample_api.py').write_text(Path('/tmp/shici-audio-work/sample_api.py').read_text())
print(json.dumps({'assets':len(manifest),'newLogicalAssets':21,'newWavFiles':20,'preserved':26},ensure_ascii=False))
