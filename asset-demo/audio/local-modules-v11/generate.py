"""Restore selected takes and compose balanced chamber ensemble for grade 4."""
from pathlib import Path
import hashlib,json,wave
import numpy as np
from scipy.signal import butter,sosfilt
from sample_api import Synth
ROOT=Path('/Users/bytedance/game/asset-demo/audio');ASSETS=ROOT/'assets';SR=32000
manifest=json.loads((ASSETS/'manifest.json').read_text());byid={a['id']:a for a in manifest}
v9=json.loads((ROOT/'local-modules-v9/新增音效制作记录.json').read_text())
v7=json.loads((ROOT/'local-modules-v7/新增音效制作记录.json').read_text())
out=ROOT/'local-modules-v11';out.mkdir(exist_ok=True)
reference=out/'reference-v9';reference.mkdir(exist_ok=True)
targets={'finish_g2','finish_g4','finish_g5'}
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
preserved={a['id']:sha(ASSETS/a['file']) for a in manifest if a['id'] not in targets}
for id in targets:
    p=reference/byid[id]['file']
    if not p.exists():p.write_bytes((ROOT/'local-modules-v10/reference-v9'/byid[id]['file']).read_bytes())
early=out/'reference-v7';early.mkdir(exist_ok=True)
early_g5=early/'finish_g5.wav'
if not early_g5.exists():
    early_g5.write_bytes((ROOT/'local-modules-v8/reference-v7/finish_g5.wav').read_bytes())

def sampled(duration,notes):
    synth=Synth(gain=-9,samplerate=SR)
    sfid=synth.sfload('/tmp/shici-audio-work/GeneralUser-GS.sf2')
    for c,p in enumerate([0,24,48,42,107,46,45,60,71]):
        synth.program_select(c,sfid,0,p);synth.control_change(c,7,100)
        synth.control_change(c,10,[64,56,80,46,54,72,38,64,62][c])
    events=[]
    for at,length,c,p,v in notes:
        events.extend([(round(at*SR),1,c,p,v),(round((at+length)*SR),0,c,p,0)])
    events.sort();total=round(duration*SR);x=np.zeros((total,2));pos=0
    for j,on,c,p,v in events:
        j=min(j,total)
        if j>pos:x[pos:j]=np.frombuffer(synth.generate_simple(j-pos),np.float32).reshape(-1,2);pos=j
        if on:synth.noteon(c,p,v)
        else:synth.noteoff(c,p)
    if pos<total:x[pos:]=np.frombuffer(synth.generate_simple(total-pos),np.float32).reshape(-1,2)
    x=sosfilt(butter(3,3000,fs=SR,output='sos'),x,axis=0)
    for d,g in [(.037,.04),(.069,.025)]:
        n=round(d*SR);x[n:]+=x[:-n,::-1]*g
    x[:320]*=np.linspace(0,1,320)[:,None];x[-7040:]*=np.linspace(1,0,7040)[:,None]
    return x
def rms(x):return float(np.sqrt(np.mean(x*x)))
notes4=[
    (0,.32,0,53,81),(.045,.32,0,57,78),(.09,.33,0,60,79),
    (.45,.27,0,65,80),(.72,.25,0,60,76),
    (.18,.33,8,65,82),(.52,.28,8,69,83),(.86,.26,8,72,84),
    (0,.90,3,41,73),(.90,.87,3,48,72),
    (.06,.23,6,48,75),(.36,.22,6,53,76),(.67,.22,6,57,74)]
def chord(at,length,c,pitches,v):
    notes4.extend((at,length,c,p,v) for p in pitches)
chord(.16,.61,2,[53,57,60],76)
chord(.78,.35,2,[57,60,65],77)
chord(1.18,.65,2,[53,57,60,65],80)
chord(1.18,.65,0,[41,53,57,60,65],81)
chord(1.18,.61,8,[65,72],78)
chord(1.18,.65,3,[41],76)
chord(1.18,.25,6,[48,53],75)
stems=[];stem_checks=[]
for c,label,target in [(0,'piano',.065),(2,'strings',.070),(8,'clarinet',.045),(3,'cello',.032),(6,'pizzicato',.035)]:
    x=sampled(2.25,[n for n in notes4 if n[2]==c]);x*=target/max(rms(x),1e-9)
    stems.append(x);stem_checks.append({'instrument':label,'channel':c,'rms':rms(x)})
energy=sum(s['rms']**2 for s in stem_checks)
for s in stem_checks:s['energyFraction']=round(s['rms']**2/energy,4)
x=sum(stems);x-=x.mean(axis=0);x=np.tanh(x/max(rms(x),1e-9)*.4)
x*=min(.12/max(rms(x),1e-9),.65/max(float(np.max(np.abs(x))),1e-9))
with wave.open(str(ASSETS/'finish_g4.wav'),'wb') as w:
    w.setnchannels(2);w.setsampwidth(2);w.setframerate(SR);w.writeframes(np.rint(x*32767).astype('<i2').tobytes())
a4=dict(byid['finish_g4']);a4.update(name='名品亮相 · 木管钢琴弦乐合奏',
    peakDbFS=round(float(20*np.log10(np.max(np.abs(x)))),2),rmsDbFS=round(float(20*np.log10(rms(x))),2),
    origin='原创F大调室内乐合奏；GeneralUser GS v2.0.3木管/钢琴/弦乐/大提琴/拨弦采样本地渲染')
a2=dict(next(a for a in v9['generated'] if a['id']=='finish_g4'));a2.update(id='finish_g2',file='finish_g2.wav',name='佳品亮相 · 木管轻奏',
    origin='复用用户偏好的第九版木管主句，原始WAV字节不变；'+a2['origin'])
(ASSETS/a2['file']).write_bytes((reference/'finish_g4.wav').read_bytes())
a5=dict(next(a for a in v7['generated'] if a['id']=='finish_g5'))
a5.update(name='传世品亮相 · 早期竖琴弦乐展开',origin=a5['origin']+'；恢复第七版原始WAV')
(ASSETS/a5['file']).write_bytes(early_g5.read_bytes())
generated=[a2,a4,a5]
for i,a in enumerate(manifest):
    if a['id'] in targets:manifest[i]=next(g for g in generated if g['id']==a['id'])
assert all(sha(ASSETS/a['file'])==preserved[a['id']] for a in manifest if a['id'] in preserved)
assert sha(ASSETS/'finish_g2.wav')==sha(reference/'finish_g4.wav')
assert sha(ASSETS/'finish_g5.wav')==sha(early_g5)
(ASSETS/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n')
record={'assets':47,'changedGradeWavFiles':3,'preservedBaselineSHA256':preserved,
    'preservedAssetsSHA256':v9['preservedAssetsSHA256'],'preservedOtherModulesSHA256':v9['preservedOtherModulesSHA256'],
    'gradeNotes':{'2':v9['gradeNotes']['4'],'3':v9['gradeNotes']['3'],'4':notes4,'5':v7['gradeNotes']['5']},
    'gradeInstruments':{'2':v9['gradeInstruments']['4'],'3':v9['gradeInstruments']['3'],
        '4':['piano','strings','clarinet','cello','pizzicato'],'5':['harp','strings','piano']},
    'stemChecks':stem_checks,'conditionHasPitchedLayer':False,'conditionCueAt':.84,
    'selectedTakes':{'grade2FromV9Grade4SHA256':sha(reference/'finish_g4.wav'),
        'grade3PreservedSHA256':preserved['finish_g3'],'grade5FromV7SHA256':sha(early_g5)},
    'generated':generated,'paidGenerationJobs':0,'sampleBank':'GeneralUser GS v2.0.3; license in ../local-v3/'}
(out/'新增音效制作记录.json').write_text(json.dumps(record,ensure_ascii=False,indent=2)+'\n')
(out/'generate.py').write_text(Path(__file__).read_text())
(out/'sample_api.py').write_text(Path('/tmp/shici-audio-work/sample_api.py').read_text())
print(json.dumps({'changed':3,'preserved':44,'grade4Stems':stem_checks,'selectedTakes':record['selectedTakes']},ensure_ascii=False))
