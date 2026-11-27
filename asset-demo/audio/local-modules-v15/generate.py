"""Compose musical appearance layers and expand the selected harp finale."""
from pathlib import Path
import hashlib,json,wave
import numpy as np
from scipy.signal import butter,sosfilt
from sample_api import Synth
ROOT=Path('/Users/bytedance/game/asset-demo/audio');ASSETS=ROOT/'assets';SR=32000
out=ROOT/'local-modules-v15';out.mkdir(exist_ok=True)
reference=out/'reference-v14';reference.mkdir(exist_ok=True)
manifest=json.loads((ASSETS/'manifest.json').read_text());byid={a['id']:a for a in manifest}
previous=json.loads((ROOT/'local-modules-v14/新增音效制作记录.json').read_text())
keys=['worn','ordinary','good','fine','excellent'];targets={'condition_ordinary'}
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
    x=sosfilt(butter(2,3600,fs=SR,output='sos'),x,axis=0)
    for d,g in [(.047,.09),(.083,.06),(.127,.035)]:
        n=round(d*SR);x[n:]+=x[:-n,::-1]*g
    x[:2240]*=np.sin(np.linspace(0,np.pi/2,2240))[:,None]**2
    x[-8000:]*=np.linspace(1,0,8000)[:,None]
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
    x*=min(.10/max(rms(x),1e-9),.65/max(float(np.max(np.abs(x))),1e-9))
    # Mean removal must not leave nonzero endpoints after the musical fade.
    x[:64]*=np.linspace(0,1,64)[:,None]
    x[-64:]*=np.linspace(1,0,64)[:,None]
    return x,checks
def save(key,name,x):
    with wave.open(str(ASSETS/byid[key]['file']),'wb') as w:
        w.setnchannels(2);w.setsampwidth(2);w.setframerate(SR);w.writeframes(np.rint(x*32767).astype('<i2').tobytes())
    a=dict(byid[key]);a.update(name=name,seconds=len(x)/SR,sampleRate=SR,channels=2,
        peakDbFS=round(float(20*np.log10(np.max(np.abs(x)))),2),rmsDbFS=round(float(20*np.log10(rms(x))),2),
        origin='原创F大调合奏乐谱；GeneralUser GS v2.0.3乐器采样本地渲染；非付费生成')
    return a

scores={};weights={};styles={}
n=[];note(n,'nylon',0,.45,[53,60],64);note(n,'nylon',.52,.61,[53,60],62)
scores['worn']=n;weights['worn']={'nylon':.10};styles['worn']='尼龙弦轻衬'
n=[];note(n,'clarinet',0,.48,[53,60],60);note(n,'clarinet',.52,.65,[53,57,60],61)
scores['ordinary']=n;weights['ordinary']={'clarinet':.10};styles['ordinary']='木管柔和声'
n=[];note(n,'flute',0,.47,[65],60);note(n,'flute',.52,.65,[65],61)
note(n,'harp',0,.45,[53,60],62);note(n,'harp',.52,.61,[57,60],60)
scores['good']=n;weights['good']={'flute':.037,'harp':.084};styles['good']='竖琴木管轻衬'
n=[];note(n,'strings',0,.49,[53,60],62);note(n,'strings',.52,.71,[53,57,60,65],64)
note(n,'oboe',0,.47,[60],59);note(n,'oboe',.52,.67,[60],59)
scores['fine']=n;weights['fine']={'strings':.092,'oboe':.022};styles['fine']='柔弦木管和声'
n=[];note(n,'strings',0,.49,[48,53,60,65],63);note(n,'strings',.52,.73,[48,53,57,60,65,69],65)
note(n,'cello',0,1.23,[41],60)
note(n,'flute',0,.48,[65],59);note(n,'flute',.52,.69,[65],59)
note(n,'harp',0,.46,[53,60],61);note(n,'harp',.52,.64,[57,65],60)
scores['excellent']=n;weights['excellent']={'strings':.089,'cello':.014,'flute':.019,'harp':.029};styles['excellent']='宽弦竖琴衬底'
# Keep the first simultaneous harmony only; remove the second chord attack.
scores={key:[(0,min(n[1],.45),n[2],n[3],n[4]) for n in notes if n[0]==0]
        for key,notes in scores.items()}
scores['ordinary']=[(0,.45,channels['clarinet'],65,72)]
generated=[];condition_checks={}
for key in ['ordinary']:
    x,checks=compose(.70,scores[key],weights[key]);condition_checks[key]=checks
    generated.append(save('condition_'+key,'品相'+dict(zip(keys,['留痕','一般','良好','精良','上佳']))[key]+' · '+styles[key],x))
for i,a in enumerate(manifest):
    if a['id'] in targets:manifest[i]=next(g for g in generated if g['id']==a['id'])
assert all(sha(ASSETS/a['file'])==preserved[a['id']] for a in manifest if a['id'] in preserved)
(ASSETS/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n')
record={'version':15,'assets':47,'changedWavFiles':1,'preservedBaselineSHA256':preserved,
    'preservedAssetsSHA256':previous['preservedAssetsSHA256'],'preservedOtherModulesSHA256':previous['preservedOtherModulesSHA256'],
    'conditionNotes':scores,'conditionInstruments':{k:list(v) for k,v in weights.items()},
    'conditionStemChecks':condition_checks,'conditionHasPitchedLayer':True,'conditionNoiseLayer':False,
    'conditionGain':.11,'conditionGains':{k:(.16 if k=='ordinary' else .11) for k in keys},
    'woodwindAttackSeconds':.07,'woodwindLowPassHz':3600,'conditionCueAt':.84,'conditionResolutionAt':None,'softAttackSeconds':.16,
    'singleEntry':True,'conditionDuration':.70,'conditionEndsAt':1.54,'releaseSeconds':.25,'lowPassHz':2400,'maxConditionPitch':69,'targetConditionRms':.10,
    'tonality':'F major; sparse supportive F/A/C chords; no independent melodic runs',
    'generated':generated,'paidGenerationJobs':0,'sampleBank':'GeneralUser GS v2.0.3; license in ../local-v3/'}
(out/'新增音效制作记录.json').write_text(json.dumps(record,ensure_ascii=False,indent=2)+'\n')
(out/'generate.py').write_text(Path(__file__).read_text())
(out/'sample_api.py').write_text(Path('/tmp/shici-audio-work/sample_api.py').read_text())
print(json.dumps({'changed':1,'preserved':46,'conditions':styles,'conditionGain':.11,'conditionGains':{k:(.16 if k=='ordinary' else .11) for k in keys},
    'woodwindAttackSeconds':.07,'woodwindLowPassHz':3600},ensure_ascii=False))
