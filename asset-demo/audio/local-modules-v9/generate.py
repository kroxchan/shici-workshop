"""Foreground-led middle-grade compositions; preserve all other v8 WAV bytes."""
from pathlib import Path
import hashlib,json,wave
import numpy as np
from scipy.signal import butter,sosfilt
from sample_api import Synth

ROOT=Path('/Users/bytedance/game/asset-demo/audio')
ASSETS=ROOT/'assets';SR=32000
SF=Path('/tmp/shici-audio-work/GeneralUser-GS.sf2')
manifest=json.loads((ASSETS/'manifest.json').read_text())
v8=json.loads((ROOT/'local-modules-v8/新增音效制作记录.json').read_text())
targets={'finish_g2','finish_g3','finish_g4'}
preserved={a['id']:hashlib.sha256((ASSETS/a['file']).read_bytes()).hexdigest()
           for a in manifest if a['id'] not in targets}
out=ROOT/'local-modules-v9';out.mkdir(exist_ok=True)
reference=out/'reference-v8';reference.mkdir(exist_ok=True)
for a in manifest:
    if a['id'] in targets and not (reference/a['file']).exists():
        (reference/a['file']).write_bytes((ASSETS/a['file']).read_bytes())

def fade(x,a=.010,r=.22):
    x=x.copy();n=min(len(x),round(a*SR));k=min(len(x),round(r*SR))
    x[:n]*=np.linspace(0,1,n)[:,None]
    x[-k:]*=np.linspace(1,0,k)[:,None]
    return x

def sampled(duration,notes):
    synth=Synth(gain=-9,samplerate=SR);sfid=synth.sfload(str(SF))
    programs=[0,24,48,42,107,46,45,60,71]
    for c,p in enumerate(programs):
        synth.program_select(c,sfid,0,p);synth.control_change(c,7,100)
        synth.control_change(c,10,[64,56,78,58,54,72,38,64,64][c])
    events=[]
    for at,length,c,pitch,velocity in notes:
        events.extend([(round(at*SR),1,c,pitch,velocity),(round((at+length)*SR),0,c,pitch,0)])
    events.sort();total=round(duration*SR);x=np.zeros((total,2));pos=0
    for frame,on,c,p,v in events:
        frame=min(frame,total)
        if frame>pos:
            x[pos:frame]=np.frombuffer(synth.generate_simple(frame-pos),np.float32).reshape(-1,2);pos=frame
        if on:synth.noteon(c,p,v)
        else:synth.noteoff(c,p)
    if pos<total:x[pos:]=np.frombuffer(synth.generate_simple(total-pos),np.float32).reshape(-1,2)
    x=sosfilt(butter(3,3000,fs=SR,output='sos'),x,axis=0)
    for delay,g in [(.037,.04),(.069,.025)]:
        n=round(delay*SR);x[n:]+=x[:-n,::-1]*g
    return fade(x)

notes={
2:[(0,.20,1,53,92),(.12,.20,1,60,84),(.30,.34,1,57,88),
   (.63,.20,1,60,86),(.79,.34,1,65,91),
   (1.12,.55,1,53,88),(1.12,.55,1,57,81),(1.12,.55,1,60,80),
   (1.12,.55,1,65,84),
   (1.26,.42,0,53,60),(1.26,.42,0,57,56),(1.26,.42,0,60,58)],
3:[(0,.30,5,53,81),(.055,.30,5,60,81),(.11,.32,5,65,84),
   (.18,.34,5,69,85),(.27,.39,5,72,88),
   (.54,.31,5,69,81),(.67,.31,5,65,79),(.80,.30,5,60,77),
   (1.01,.50,5,65,83),(1.01,.50,5,69,82),(1.01,.50,5,72,85),
   (.34,.42,0,41,61),(.34,.42,0,53,58),
   (1.17,.48,0,48,61),(1.17,.48,0,57,60),(1.17,.48,0,60,61),
   (1.17,.48,0,65,64)],
4:[(0,.43,8,65,88),(.35,.27,8,69,87),(.62,.33,8,72,89),
   (1.05,.24,8,69,86),(1.29,.53,8,65,89),
   (0,.22,6,41,71),(0,.22,6,53,66),(.43,.20,6,48,68),(.43,.20,6,60,64),
   (.87,.23,6,53,69),(.87,.23,6,57,64),
   (1.32,.54,0,41,66),(1.32,.54,0,53,64),(1.32,.54,0,57,62),
   (1.32,.54,0,60,64),(1.32,.54,0,65,67)]
}
lead_channels={2:1,3:5,4:8}
labels={2:'佳品亮相 · 木吉他轻巧三拍',3:'珍品亮相 · 竖琴流光回旋',4:'名品亮相 · 木管庄重宣叙'}
generated=[];stem_checks=[]
def rms(x):return float(np.sqrt(np.mean(x*x)))
for grade,duration in [(2,2.15),(3,2.20),(4,2.25)]:
    lead=sampled(duration,[n for n in notes[grade] if n[2]==lead_channels[grade]])
    bed=sampled(duration,[n for n in notes[grade] if n[2]!=lead_channels[grade]])
    lead*=.11/max(rms(lead),1e-9);bed*=.045/max(rms(bed),1e-9)
    x=lead+bed;x-=x.mean(axis=0)
    x=np.tanh(x/max(rms(x),1e-9)*.4)
    x*=min(.12/max(rms(x),1e-9),.65/max(float(np.max(np.abs(x))),1e-9))
    assert np.isfinite(x).all()
    id=f'finish_g{grade}';file=id+'.wav'
    with wave.open(str(ASSETS/file),'wb') as w:
        w.setnchannels(2);w.setsampwidth(2);w.setframerate(SR)
        w.writeframes(np.rint(x*32767).astype('<i2').tobytes())
    asset=dict(next(a for a in manifest if a['id']==id))
    asset.update(name=labels[grade],seconds=duration,channels=2,sampleRate=SR,
        peakDbFS=round(float(20*np.log10(np.max(np.abs(x)))),2),
        rmsDbFS=round(float(20*np.log10(rms(x))),2),
        origin='原创中档主奏乐句；GeneralUser GS v2.0.3木吉他/竖琴/单簧管/钢琴/拨弦采样本地渲染，非付费生成')
    generated.append(asset)
    for i,a in enumerate(manifest):
        if a['id']==id:manifest[i]=asset
    stem_checks.append({'grade':grade,'leadChannel':lead_channels[grade],'leadRms':rms(lead),'bedRms':rms(bed),
        'leadEnergyFraction':round(rms(lead)**2/(rms(lead)**2+rms(bed)**2),4),
        'openingNotes':[n[3] for n in notes[grade] if n[2]==lead_channels[grade] and n[0]<.68]})
assert len(manifest)==47
for a in manifest:
    if a['id'] in preserved:
        assert hashlib.sha256((ASSETS/a['file']).read_bytes()).hexdigest()==preserved[a['id']],a['id']
(ASSETS/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n')
notes[5]=v8['gradeNotes']['5']
record={'assets':47,'changedGradeWavFiles':3,'preservedBaselineSHA256':preserved,
    'preservedAssetsSHA256':v8['preservedAssetsSHA256'],
    'preservedOtherModulesSHA256':v8['preservedOtherModulesSHA256'],
    'gradeNotes':notes,'gradeInstruments':{'2':['guitar','piano'],'3':['harp','piano'],
        '4':['clarinet','pizzicato','piano'],'5':v8['gradeInstruments']['5']},
    'leadChannels':lead_channels,'stemChecks':stem_checks,'conditionHasPitchedLayer':False,
    'conditionCueAt':.84,'generated':generated,'paidGenerationJobs':0,
    'sampleBank':'GeneralUser GS v2.0.3; license in ../local-v3/'}
(out/'新增音效制作记录.json').write_text(json.dumps(record,ensure_ascii=False,indent=2)+'\n')
(out/'generate.py').write_text(Path(__file__).read_text())
(out/'sample_api.py').write_text(Path('/tmp/shici-audio-work/sample_api.py').read_text())
print(json.dumps({'changed':3,'preservedLogicalAssets':len(preserved),'stemChecks':stem_checks},ensure_ascii=False))
