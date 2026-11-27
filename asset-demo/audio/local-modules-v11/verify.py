from pathlib import Path
import hashlib,json,zipfile,wave
import numpy as np
root=Path('/Users/bytedance/game/asset-demo');assets=root/'audio/assets'
manifest=json.loads((assets/'manifest.json').read_text())
source=json.loads((root/'audio/local-modules-v11/新增音效制作记录.json').read_text())
assert len(manifest)==47 and len({a['id'] for a in manifest})==47
assert len({a['file'] for a in manifest})==46
for id,digest in source['preservedAssetsSHA256'].items():
    a=next(a for a in manifest if a['id']==id)
    assert hashlib.sha256((assets/a['file']).read_bytes()).hexdigest()==digest,id
for id,digest in source['preservedOtherModulesSHA256'].items():
    assert hashlib.sha256((assets/(id+'.wav')).read_bytes()).hexdigest()==digest,id
for id,digest in source['preservedBaselineSHA256'].items():
    a=next(a for a in manifest if a['id']==id)
    assert hashlib.sha256((assets/a['file']).read_bytes()).hexdigest()==digest,id
signals=[]
for a in manifest:
    with wave.open(str(assets/a['file'])) as w:
        x=np.frombuffer(w.readframes(w.getnframes()),'<i2').astype(float)/32768
        assert w.getnchannels()==a.get('channels',w.getnchannels())
    assert np.isfinite(x).all() and 0<np.max(np.abs(x))<.99,a['id']
    signals.append({'id':a['id'],'peak':round(float(np.max(np.abs(x))),5),
                    'sha256':hashlib.sha256((assets/a['file']).read_bytes()).hexdigest()})
audition=json.loads((root/'audio/local-modules-v11/组合试听检查.json').read_text())
assert audition['combinations']==25 and audition['clips']==62
assert audition['musicDefault']=='off' and not audition['musicEmbeddedInEffects']
assert all(c['peakDbFS']<-3 for c in audition['checks'])
assert all(c['withMusicPeakDbFS']<-3 for c in audition['checks'])
checks={}
for name in ['offline-report','feedback-audition-v11-report','feedback-replay-v11-report']:
    p=Path('/tmp/shici-audio-work')/(name+'.json')
    checks[name]=json.loads(p.read_text())
assert checks['offline-report']['layoutUnchanged']
assert checks['feedback-audition-v11-report']['passed'] and checks['feedback-audition-v11-report']['pureDefault']
assert len(checks['feedback-audition-v11-report']['decoded'])==62
assert len(checks['feedback-audition-v11-report']['combos'])==25
assert all(c['relative']==[0,.06,.72] for c in checks['feedback-audition-v11-report']['combos'])
assert checks['feedback-replay-v11-report']['passed'] and checks['feedback-replay-v11-report']['ledgerUnchanged']
for id,key in [('finish_g2','grade2FromV9Grade4SHA256'),('finish_g3','grade3PreservedSHA256'),('finish_g5','grade5FromV7SHA256')]:
    assert hashlib.sha256((assets/(id+'.wav')).read_bytes()).hexdigest()==source['selectedTakes'][key]
assert max(c['energyFraction'] for c in source['stemChecks'])<.45
assert sum(c['energyFraction']>.1 for c in source['stemChecks'])>=3
assert source['conditionHasPitchedLayer'] is False
byid={a['id']:a for a in manifest}
timelines=[]
for g in range(1,6):
    for c in ['worn','ordinary','good','fine','excellent']:
        spans=[(.12,.12+byid['cabinet_open']['seconds']),
            (.18,.18+byid[f'finish_g{g}']['seconds']),(.84,.84+byid[f'condition_{c}']['seconds'])]
        max_layers=max(sum(a<=t<b for a,b in spans) for t in [a for a,b in spans])
        assert max_layers<=2 and max(b for a,b in spans)<2.6
        timelines.append({'grade':g,'condition':c,'maxLayers':max_layers,
                          'ends':round(max(b for a,b in spans),2)})
from scipy.signal import welch,find_peaks
fingerprints=[]
for a in manifest:
    if not (a['id'].startswith('finish_') or a['id'].startswith('condition_')):continue
    with wave.open(str(assets/a['file'])) as w:
        rate=w.getframerate();channels=w.getnchannels()
        x=np.frombuffer(w.readframes(w.getnframes()),'<i2').astype(float).reshape(-1,channels).mean(axis=1)/32768
    f,power=welch(x,fs=rate,nperseg=1024)
    block=round(.025*rate)
    envelope=np.array([np.sqrt(np.mean(x[j:j+block]**2)) for j in range(0,len(x),block)])
    peaks,_=find_peaks(envelope,prominence=max(envelope)*.12,distance=4)
    fingerprints.append({'id':a['id'],'centroidHz':round(float(np.sum(f*power)/np.sum(power)),1),
        'envelopePeaksSeconds':[round(float(i*.025),3) for i in peaks],
        'rmsDbFS':a['rmsDbFS'],'sha256':hashlib.sha256((assets/a['file']).read_bytes()).hexdigest()})
assert len({a['sha256'] for a in fingerprints})==10
grade_rms=[a['rmsDbFS'] for a in fingerprints if a['id'].startswith('finish_')]
condition_rms=[a['rmsDbFS'] for a in fingerprints if a['id'].startswith('condition_')]
assert max(grade_rms)-min(grade_rms)<=2
assert max(condition_rms)-min(condition_rms)<=2
with zipfile.ZipFile(root/'拾瓷工坊-音乐与音效素材.zip') as z:
    assert z.testzip() is None
    assert len(z.namelist())==len(set(z.namelist()))
    for a in manifest:
        assert z.read('音乐与音效/'+a['file'])==(assets/a['file']).read_bytes()
report={'version':11,'logicalAssets':47,'wavFiles':46,'preserved':26,'otherModulesPreserved':11,'unchangedLogicalAssets':44,
        'changedGradeWavFiles':3,'combinations':25,'dryClips':62,
        'musicDefault':'off','musicEmbeddedInEffects':False,'soloGrades':5,'soloConditions':5,
        'largestMixPeakDbFS':max(c['peakDbFS'] for c in audition['checks']),
        'largestWithMusicPeakDbFS':max(c['withMusicPeakDbFS'] for c in audition['checks']),
        'gradeRmsSpreadDb':round(max(grade_rms)-min(grade_rms),2),
        'conditionRmsSpreadDb':round(max(condition_rms)-min(condition_rms),2),
        'conditionHasPitchedLayer':False,'conditionCueAt':.84,'maxCurrentCombinationLayers':2,
        'gradeNoteCounts':[len(source['gradeNotes'][str(g)]) for g in range(2,6)],
        'topGradeInstruments':{g:source['gradeInstruments'][g] for g in ['4','5']},
        'grade4EnsembleStemChecks':source['stemChecks'],'selectedTakes':source['selectedTakes'],
        'signals':signals,'checks':checks,'fingerprints':fingerprints,'timelines':timelines,'paidGenerationJobs':0,
        'manualListening':'未声称人工耳听，已完成技术混音和浏览器声音输出验证'}
(root/'audio/local-modules-v11/交付验证.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
(root/'audio/local-modules-v11/verify.py').write_text(Path(__file__).read_text())
print(json.dumps({k:v for k,v in report.items() if k not in ['signals','checks','fingerprints','timelines']},ensure_ascii=False))
