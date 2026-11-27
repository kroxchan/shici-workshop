from pathlib import Path
import hashlib,json,zipfile,wave
import numpy as np
root=Path('/Users/bytedance/game/asset-demo');assets=root/'audio/assets';out=root/'audio/local-modules-v15'
source=json.loads((out/'新增音效制作记录.json').read_text())
manifest=json.loads((assets/'manifest.json').read_text());byid={a['id']:a for a in manifest}
assert len(manifest)==47 and len(byid)==47 and len({a['file'] for a in manifest})==46
for field in ['preservedBaselineSHA256','preservedAssetsSHA256','preservedOtherModulesSHA256']:
    for key,digest in source[field].items():
        assert hashlib.sha256((assets/byid[key]['file']).read_bytes()).hexdigest()==digest,key
audition=json.loads((out/'组合试听检查.json').read_text())
assert audition['clips']==86 and audition['combinations']==25
assert audition['musicDefault']=='off' and not audition['musicEmbeddedInEffects']
assert audition['mix']['conditionGain']==.11 and audition['mix']['conditionOrdinaryGain']==.16
assert all(c['peakDbFS']<-3 and c['withMusicPeakDbFS']<-3 for c in audition['checks'])
for c in audition['checks']:
    for cue in c['cues']:
        key,at=cue[:2]
        if key in byid and len(cue)<4:
            assert at+byid[key]['seconds']<=c['duration']+.001,(c['id'],key,'tail cropped')
checks={}
for name in ['offline-report','feedback-audition-v15-report','feedback-replay-v15-report']:
    checks[name]=json.loads((Path('/tmp/shici-audio-work')/(name+'.json')).read_text())
assert checks['offline-report']['layoutUnchanged']
browser=checks['feedback-audition-v15-report']
assert browser['passed'] and browser['pureDefault'] and len(browser['decoded'])==86
assert len(browser['combos'])==25 and all(c['relative']==[0,.06,.72] for c in browser['combos'])
assert checks['feedback-replay-v15-report']['passed'] and checks['feedback-replay-v15-report']['ledgerUnchanged']
signals=[]
for a in manifest:
    with wave.open(str(assets/a['file'])) as w:
        x=np.frombuffer(w.readframes(w.getnframes()),'<i2').astype(float)/32768
        assert np.isfinite(x).all() and 0<np.max(np.abs(x))<.99,a['id']
        assert w.getnchannels()==a['channels'] and abs(w.getnframes()/w.getframerate()-a['seconds'])<.001
    signals.append({'id':a['id'],'sha256':hashlib.sha256((assets/a['file']).read_bytes()).hexdigest(),
                    'peak':round(float(np.max(np.abs(x))),6)})
assert source['conditionHasPitchedLayer'] and not source['conditionNoiseLayer']
for key in source['conditionNotes']:
    assert abs(.84+byid['condition_'+key]['seconds']-1.54)<.001
    assert {n[0] for n in source['conditionNotes'][key]}=={0}
    assert all(n[3]%12 in [5,9,0] for n in source['conditionNotes'][key])
assert .18+byid['finish_g5']['seconds']<2.6
with zipfile.ZipFile(root/'拾瓷工坊-音乐与音效素材.zip') as z:
    assert z.testzip() is None and len(z.namelist())==len(set(z.namelist()))
    for a in manifest:assert z.read('音乐与音效/'+a['file'])==(assets/a['file']).read_bytes()
    assert json.loads(z.read('音乐与音效/manifest.json'))==manifest
report={'version':15,'logicalAssets':47,'wavFiles':46,'changedWavFiles':1,'unchangedLogicalAssets':46,
    'combinations':25,'dryClips':86,'musicDefault':'off','conditionHasPitchedLayer':True,'conditionNoiseLayer':False,
    'conditionGain':.11,'conditionOrdinaryGain':.16,'conditionCueAt':.84,'conditionResolutionAt':None,'conditionEndsAt':1.54,'singleEntry':True,
    'largestMixPeakDbFS':max(c['peakDbFS'] for c in audition['checks']),
    'largestWithMusicPeakDbFS':max(c['withMusicPeakDbFS'] for c in audition['checks']),
    'passed':True,'checks':checks,'signals':signals,'manualListening':'未声称人工耳听；技术验证不能代替审美判断'}
(out/'交付验证.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
(out/'verify.py').write_text(Path(__file__).read_text())
print(json.dumps({k:v for k,v in report.items() if k not in ['checks','signals']},ensure_ascii=False))
