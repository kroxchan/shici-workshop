"""Compose musical appearance layers and expand the selected harp finale."""
from pathlib import Path
import hashlib,json,wave
import numpy as np
from scipy.signal import butter,sosfilt
from sample_api import Synth
ROOT=Path('/Users/bytedance/game/asset-demo/audio');ASSETS=ROOT/'assets';SR=32000
out=ROOT/'local-modules-v12';out.mkdir(exist_ok=True)
reference=out/'reference-v11';reference.mkdir(exist_ok=True)
manifest=json.loads((ASSETS/'manifest.json').read_text());byid={a['id']:a for a in manifest}
previous=json.loads((ROOT/'local-modules-v11/新增音效制作记录.json').read_text())
keys=['worn','ordinary','good','fine','excellent'];targets={'finish_g5',*['condition_'+k for k in keys]}
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
preserved={a['id']:sha(ASSETS/a['file']) for a in manifest if a['id'] not in targets}
for key in targets:
    p=reference/byid[key]['file']
    if not p.exists():p.write_bytes((ASSETS/byid[key]['file']).read_bytes())
programs={'piano':0,'nylon':24,'strings':48,'cello':42,'harp':46,'clarinet':71,'flute':73,'oboe':68}
channels={name:i for i,name in enumerate(programs)}
def rms(x):return float(np.sqrt(np.mean(x*x)))
def sample(duration,notes,instrument):
    synth=Synth(gain=-9,samplerate=SR);sfid=synth.sfload('/tmp/shici-audio-work/GeneralUser-GS.sf2')
    c=channels[instrument];synth.program_select(c,sfid,0,programs[instrument])
    synth.control_change(c,7,100);synth.control_change(c,10,{'harp':42,'flute':77,'strings':67,'cello':52}.get(instrument,64))
    events=[]
    for at,length,ch,p,v in notes:
        if ch==c:events.extend([(round(at*SR),1,p,v),(round((at+length)*SR),0,p,0)])
    events.sort();total=round(duration*SR);x=np.zeros((total,2));pos=0
    for j,on,p,v in events:
        j=min(j,total)
        if j>pos:x[pos:j]=np.frombuffer(synth.generate_simple(j-pos),np.float32).reshape(-1,2);pos=j
        if on:synth.noteon(c,p,v)
        else:synth.noteoff(c,p)
    if pos<total:x[pos:]=np.frombuffer(synth.generate_simple(total-pos),np.float32).reshape(-1,2)
    # Preserve musical harmonics; only soften the brightest sample edge.
    x=sosfilt(butter(2,5600,fs=SR,output='sos'),x,axis=0)
    for d,g in [(.047,.09),(.083,.06),(.127,.035)]:
        n=round(d*SR);x[n:]+=x[:-n,::-1]*g
    x[:320]*=np.linspace(0,1,320)[:,None]
    x[-7040:]*=np.linspace(1,0,7040)[:,None]
    return x
def note(notes,name,at,length,pitches,v=76):
    notes.extend((at,length,channels[name],p,v) for p in pitches)
def compose(duration,notes,weights,extra=None):
    stems=[];checks=[]
    for name,target in weights.items():
        x=sample(duration,notes,name);x*=target/max(rms(x),1e-9)
        stems.append(x);checks.append({'instrument':name,'rms':rms(x)})
    if extra is not None:
        x,target=extra;x=x.copy()*target/max(rms(x),1e-9)
        stems.append(x);checks.append({'instrument':'selectedEarlyHarpEnsemble','rms':rms(x)})
    x=sum(stems);x-=x.mean(axis=0)
    x*=min(.12/max(rms(x),1e-9),.65/max(float(np.max(np.abs(x))),1e-9))
    return x,checks
def save(key,name,x):
    with wave.open(str(ASSETS/byid[key]['file']),'wb') as w:
        w.setnchannels(2);w.setsampwidth(2);w.setframerate(SR);w.writeframes(np.rint(x*32767).astype('<i2').tobytes())
    a=dict(byid[key]);a.update(name=name,seconds=len(x)/SR,sampleRate=SR,channels=2,
        peakDbFS=round(float(20*np.log10(np.max(np.abs(x)))),2),rmsDbFS=round(float(20*np.log10(rms(x))),2),
        origin='原创F大调合奏乐谱；GeneralUser GS v2.0.3乐器采样本地渲染；非付费生成')
    return a
g5=[]
# A second harp figure answers the selected ascending opening across two octaves.
for at,p in [(.48,72),(.56,77),(.64,81),(.72,84),(.82,81),(.91,77),(1.02,72)]:
    note(g5,'harp',at,.28,[p],82)
for at,p in [(1.18,53),(1.215,60),(1.25,65),(1.285,69),(1.32,72),(1.355,77),(1.39,81)]:
    note(g5,'harp',at,.48,[p],78)
note(g5,'strings',.16,.92,[53,60],66)
note(g5,'strings',.52,.60,[65,69,72],72)
note(g5,'strings',1.18,.64,[53,60,65,69,77,81],80)
note(g5,'cello',.08,1.00,[41],73);note(g5,'cello',1.18,.66,[41,48],76)
note(g5,'flute',.66,.26,[77],78);note(g5,'flute',.94,.22,[72],76)
note(g5,'flute',1.18,.66,[77,84],77)
with wave.open(str(reference/'finish_g5.wav')) as w:
    early=np.frombuffer(w.readframes(w.getnframes()),'<i2').astype(float).reshape(-1,2)/32768
x,g5checks=compose(2.30,g5,{'harp':.065,'strings':.075,'cello':.029,'flute':.037},extra=(early,.082))
generated=[save('finish_g5','传世品亮相 · 竖琴交响华彩终章',x)]
scores={};weights={};styles={}
n=[];note(n,'nylon',0,.30,[53],78);note(n,'nylon',.26,.26,[60],75);note(n,'nylon',.52,.58,[53,60],76)
scores['worn']=n;weights['worn']={'nylon':.12};styles['worn']='尼龙弦朴素应答'
n=[];note(n,'clarinet',0,.48,[53],75);note(n,'clarinet',.24,.28,[60],73)
note(n,'clarinet',.52,.67,[53,57,60],73)
scores['ordinary']=n;weights['ordinary']={'clarinet':.12};styles['ordinary']='木管双声轻奏'
n=[];note(n,'flute',0,.30,[72],76);note(n,'flute',.30,.22,[77],77);note(n,'flute',.52,.65,[69,77],73)
for at,p in [(0,53),(.26,60),(.52,65),(.66,69),(.80,72)]:
    note(n,'harp',at,.36,[p],77)
scores['good']=n;weights['good']={'flute':.085,'harp':.060};styles['good']='长笛竖琴应答'
n=[];note(n,'strings',0,.48,[53,60],72);note(n,'strings',.52,.71,[53,57,60,65],76)
note(n,'oboe',0,.46,[65],76);note(n,'oboe',.52,.24,[69],76);note(n,'oboe',.78,.43,[65],74)
scores['fine']=n;weights['fine']={'strings':.086,'oboe':.058};styles['fine']='弦乐木管连奏'
n=[];note(n,'strings',0,.49,[53,60,65],74);note(n,'strings',.52,.76,[53,57,60,65,69],78)
note(n,'cello',0,1.26,[41],74)
note(n,'flute',.08,.23,[77],76);note(n,'flute',.32,.20,[72],75)
note(n,'flute',.52,.26,[81],77);note(n,'flute',.80,.43,[77],76)
for at,p in [(0,60),(.13,65),(.26,72),(.52,65),(.61,69),(.70,72),(.79,77)]:
    note(n,'harp',at,.38,[p],77)
scores['excellent']=n;weights['excellent']={'strings':.080,'cello':.025,'flute':.050,'harp':.050};styles['excellent']='弦乐长笛竖琴礼赞'
condition_checks={}
for key in keys:
    x,checks=compose(1.55,scores[key],weights[key]);condition_checks[key]=checks
    generated.append(save('condition_'+key,'品相'+dict(zip(keys,['留痕','一般','良好','精良','上佳']))[key]+' · '+styles[key],x))
for i,a in enumerate(manifest):
    if a['id'] in targets:manifest[i]=next(g for g in generated if g['id']==a['id'])
assert all(sha(ASSETS/a['file'])==preserved[a['id']] for a in manifest if a['id'] in preserved)
(ASSETS/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n')
record={'version':12,'assets':47,'changedWavFiles':6,'preservedBaselineSHA256':preserved,
    'preservedAssetsSHA256':previous['preservedAssetsSHA256'],'preservedOtherModulesSHA256':previous['preservedOtherModulesSHA256'],
    'grade5HasEarlyHarpStem':True,'grade5ExpansionNotes':g5,'grade5StemChecks':g5checks,
    'conditionNotes':scores,'conditionInstruments':{k:list(v) for k,v in weights.items()},
    'conditionStemChecks':condition_checks,'conditionHasPitchedLayer':True,'conditionNoiseLayer':False,
    'conditionGain':.24,'conditionCueAt':.84,'conditionResolutionAt':.52,'tonality':'F major; F/A/C; F/C until resolution',
    'generated':generated,'paidGenerationJobs':0,'sampleBank':'GeneralUser GS v2.0.3; license in ../local-v3/'}
(out/'新增音效制作记录.json').write_text(json.dumps(record,ensure_ascii=False,indent=2)+'\n')
(out/'generate.py').write_text(Path(__file__).read_text())
(out/'sample_api.py').write_text(Path('/tmp/shici-audio-work/sample_api.py').read_text())
print(json.dumps({'changed':6,'preserved':41,'grade5Stems':g5checks,'conditions':styles},ensure_ascii=False))
