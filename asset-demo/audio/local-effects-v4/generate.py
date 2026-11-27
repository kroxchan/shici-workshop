"""Warm sampled completion cues; reuse the accepted music sample bank."""
from pathlib import Path
import hashlib,json,wave
import numpy as np
from scipy.signal import butter,sosfilt
from sample_api import Synth
ROOT=Path('/Users/bytedance/game/asset-demo/audio')
ASSETS=ROOT/'assets';SR=32000
manifest=json.loads((ASSETS/'manifest.json').read_text())
before={a['id']:hashlib.sha256((ASSETS/a['file']).read_bytes()).hexdigest() for a in manifest}
report=[]
def read(id):
    with wave.open(str(ASSETS/(id+'.wav'))) as w:
        return np.frombuffer(w.readframes(w.getnframes()),'<i2').astype(float)/32768
old={id:read(id) for id in ['complete','stage']}
def render(id,label,duration,notes,rmsTarget,peakLimit,gainBefore,gainAfter):
    synth=Synth(gain=-9,samplerate=SR)
    sfid=synth.sfload('/tmp/shici-audio-work/GeneralUser-GS.sf2')
    synth.program_select(0,sfid,0,0)
    synth.control_change(0,7,100);synth.control_change(0,10,64)
    events=[]
    for at,length,pitch,velocity in notes:
        events.extend([(round(at*SR),True,pitch,velocity),(round((at+length)*SR),False,pitch,0)])
    events.sort(key=lambda e:(e[0],e[1]))
    total=round(duration*SR);x=np.zeros((total,2));pos=0
    for frame,on,pitch,velocity in events:
        frame=min(total,frame)
        if frame>pos:x[pos:frame]=np.frombuffer(synth.generate_simple(frame-pos),np.float32).reshape(-1,2);pos=frame
        if on:synth.noteon(0,pitch,velocity)
        else:synth.noteoff(0,pitch)
    if pos<total:x[pos:]=np.frombuffer(synth.generate_simple(total-pos),np.float32).reshape(-1,2)
    x=sosfilt(butter(3,2600,fs=SR,output='sos'),x,axis=0)
    x-=x.mean(axis=0)
    # Small fixed room, no long bell-like tail.
    for delay,level in [(.038,.035),(.063,.025)]:
        k=round(delay*SR);x[k:]+=x[:-k,::-1]*level
    k=round(.007*SR);x[:k]*=np.linspace(0,1,k)[:,None]
    k=round(.23*SR);x[-k:]*=np.linspace(1,0,k)[:,None]
    rms=np.sqrt(np.mean(x*x));peak=np.max(np.abs(x))
    x*=min(rmsTarget/rms,peakLimit/peak)
    assert np.isfinite(x).all() and 0<np.max(np.abs(x))<.8
    with wave.open(str(ASSETS/(id+'.wav')),'wb') as w:
        w.setnchannels(2);w.setsampwidth(2);w.setframerate(SR);w.writeframes((x*32767).astype('<i2').tobytes())
    a=next(a for a in manifest if a['id']==id)
    a.update(name=label,seconds=duration,channels=2,sampleRate=SR,
        peakDbFS=round(float(20*np.log10(np.max(np.abs(x)))),2),
        rmsDbFS=round(float(20*np.log10(np.sqrt(np.mean(x*x)))),2),
        origin='原创低中音短提示；GeneralUser GS 钢琴采样本地渲染，无铃音合成，非现场演奏、非付费生成')
    oldRMS=float(np.sqrt(np.mean(old[id]*old[id])));newRMS=float(np.sqrt(np.mean(x*x)))
    report.append(dict(id=id,name=label,seconds=duration,notes=notes,cutoffHz=2600,
        oldMixedRmsDb=round(20*np.log10(oldRMS*gainBefore*.7),2),
        newMixedRmsDb=round(20*np.log10(newRMS*gainAfter*.7),2),
        gainBefore=gainBefore,gainAfter=gainAfter,beforeSHA256=before[id],
        afterSHA256=hashlib.sha256((ASSETS/(id+'.wav')).read_bytes()).hexdigest()))
# F3 A3 C4, resolving in a soft F major chord. Highest note F4, no high bell register.
render('complete','修复完成 · 温暖钢琴收尾',2.15,[
    (0,.26,53,80),(.16,.30,57,76),(.33,.36,60,76),
    (.52,.80,53,55),(.52,.80,57,52),(.52,.80,60,59),(.52,.90,65,72)
],.12,.62,.34,.40)
# Ordinary stage transitions are shorter and softer than whole-artifact completion.
render('stage','工序完成 · 短钢琴确认',.78,[
    (0,.20,57,65),(.14,.29,60,70)
],.10,.50,.16,.20)
assert all(before[a['id']]==hashlib.sha256((ASSETS/a['file']).read_bytes()).hexdigest()
           for a in manifest if a['id'] not in ['complete','stage'])
(ASSETS/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n')
out=ROOT/'local-effects-v4';out.mkdir(exist_ok=True)
(out/'完成提示调整记录.json').write_text(json.dumps({
    'effects':report,'unchangedAssets':24,
    'sampleBank':'GeneralUser GS v2.0.3; license included under local-v3/',
    'reason':'V3 muted material taps were too short and indistinct as success cues.',
    'audition':'Low-mid piano, separate short stage confirmation and longer completed-artifact resolution.'
},ensure_ascii=False,indent=2)+'\n')
(out/'generate.py').write_text(Path(__file__).read_text())
print(json.dumps(report,ensure_ascii=False,indent=2))
