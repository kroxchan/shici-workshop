from pathlib import Path
import base64,hashlib,html,json,math,wave
import numpy as np
from scipy.signal import resample_poly

root=Path('/Users/bytedance/game/asset-demo')
assets=root/'audio/assets'
manifest=json.loads((assets/'manifest.json').read_text())
byid={a['id']:a for a in manifest}
sr=32000
sounds={}
for id,a in byid.items():
    with wave.open(str(assets/a['file'])) as w:
        rate=w.getframerate();channels=w.getnchannels()
        x=np.frombuffer(w.readframes(w.getnframes()),'<i2').astype(float).reshape(-1,channels)/32768
    if channels==1:x=np.repeat(x,2,axis=1)
    if rate!=sr:
        g=math.gcd(rate,sr);x=resample_poly(x,sr//g,rate//g,axis=0)
    sounds[id]=x
for id in ['finish_g2','finish_g4','finish_g5']:
    with wave.open(str(root/'audio/local-modules-v15/reference-v14'/(id+'.wav'))) as w:
        x=np.frombuffer(w.readframes(w.getnframes()),'<i2').astype(float).reshape(-1,w.getnchannels())/32768
    if x.shape[1]==1:x=np.repeat(x,2,axis=1)
    sounds['previous_'+id]=x
for key in ['worn','ordinary','good','fine','excellent']:
    with wave.open(str(root/'audio/local-modules-v15/reference-v14'/('condition_'+key+'.wav'))) as w:
        x=np.frombuffer(w.readframes(w.getnframes()),'<i2').astype(float).reshape(-1,w.getnchannels())/32768
    if x.shape[1]==1:x=np.repeat(x,2,axis=1)
    sounds['previous_condition_'+key]=x
levels={'cabinet_open':.15,'theme_apply':.22,'album_open':.18,'snap':.18,'stage':.2,
        'pickup':.2,'cleanDone':.16,'handoff':.16,'coin':.23,'bid':.2,'gavel':.3,'reward':.27,'record':.19}
levels.update({f'finish_g{i}':.4 for i in range(1,6)})
levels.update({f'condition_{id}':.11 for id in ['worn','ordinary','good','fine','excellent']})
levels.update({f'previous_finish_g{g}':.4 for g in [2,4,5]})
levels.update({f'previous_condition_{key}':.11 for key in ['worn','ordinary','good','fine','excellent']})
levels['condition_ordinary']=.16
clips={};checks=[]
def add(out,id,at,gain,span=None):
    x=sounds[id];j=round(at*sr)
    n=min(len(out)-j,len(x) if span is None else round(span*sr))
    if n<=0:return
    if span is not None:
        x=np.tile(x,(math.ceil(n/len(x)),1))[:n].copy()
        fade=min(round(.06*sr),n//2);x[:fade]*=np.linspace(0,1,fade)[:,None];x[-fade:]*=np.linspace(1,0,fade)[:,None]
    out[j:j+n]+=x[:n]*gain
def render(key,label,duration,cues,bgm='bgm'):
    out=np.zeros((round(duration*sr),2))
    for cue in cues:
        id,at=cue[:2];gain=cue[2] if len(cue)>2 else levels.get(id,.2)*.7
        add(out,id,at,gain,span=cue[3] if len(cue)>3 else None)
    peak=float(np.max(np.abs(out)));assert peak<.95,(key,peak)
    mixed=out.copy();add(mixed,bgm,0,.3*.22*.63,span=duration)
    mixed_peak=float(np.max(np.abs(mixed)));assert mixed_peak<.707,(key,mixed_peak)
    checks.append({'id':key,'label':label,'duration':duration,'peakDbFS':round(20*math.log10(max(peak,1e-10)),2),
                   'withMusicPeakDbFS':round(20*math.log10(max(mixed_peak,1e-10)),2),'cues':cues})
    import io
    f=io.BytesIO()
    with wave.open(f,'wb') as w:
        w.setnchannels(2);w.setsampwidth(2);w.setframerate(sr);w.writeframes(np.rint(out*32767).astype('<i2').tobytes())
    clips[key]={'label':label,'src':'data:audio/wav;base64,'+base64.b64encode(f.getvalue()).decode()}
grades=['普品','佳品','珍品','名品','传世品']
conditions=[('worn','留痕'),('ordinary','一般'),('good','良好'),('fine','精良'),('excellent','上佳')]
grade_styles=['暖钢琴落定','木管轻奏','竖琴流光回旋','木管钢琴弦乐合奏','竖琴交响华彩终章']
condition_styles=['尼龙弦轻衬','木管柔和声','竖琴木管轻衬','柔弦木管和声','宽弦竖琴衬底']
for g in range(1,6):
    render(f'grade_{g}',grades[g-1]+' · '+grade_styles[g-1],3.1,[(f'finish_g{g}',.6)])
for i,(c,name) in enumerate(conditions):
    render(f'condition_{c}',name+' · '+condition_styles[i],2.3,[(f'condition_{c}',.6)])
render('compare_grades','品质连续对比 · 普品 → 佳品 → 珍品 → 名品 → 传世品',16,
       [(f'finish_g{g}',.6+(g-1)*3.1) for g in range(1,6)])
render('compare_conditions','品相连续对比 · 留痕 → 一般 → 良好 → 精良 → 上佳',10.5,
       [(f'condition_{c}',.6+i*2) for i,(c,_) in enumerate(conditions)])
render('compare_top_solo','新版名品 → 传世品 · 品质单听',7,
       [('finish_g4',.6),('finish_g5',3.8)])
for c,name in [('good','良好'),('excellent','上佳')]:
    render('compare_top_'+c,f'新版名品 → 传世品 · 固定品相{name}',7,
           [('cabinet_open',.72),('finish_g4',.78),(f'condition_{c}',1.44),
            ('cabinet_open',3.92),('finish_g5',3.98),(f'condition_{c}',4.64)])
render('compare_all_good','新版五档组合递进 · 固定品相良好',18,
       [cue for g in range(1,6) for cue in [('cabinet_open',.72+(g-1)*3.4),
         (f'finish_g{g}',.78+(g-1)*3.4),('condition_good',1.44+(g-1)*3.4)]])
for g in [2,4,5]:
    render(f'previous_grade_{g}',f'上一轮 · {grades[g-1]} · 品质单听',3.1,[(f'previous_finish_g{g}',.6)])
    render(f'previous_g{g}_good',f'上一轮 · {grades[g-1]} · 良好组合',3.5,
           [('cabinet_open',.72),(f'previous_finish_g{g}',.78),('condition_good',1.44)])
render('compare_feedback_all_solo','本轮五档 · 普品 → 佳品 → 珍品 → 名品 → 传世品',16,
       [(f'finish_g{g}',.6+(g-1)*3.1) for g in range(1,6)])
render('compare_feedback_all_good','本轮五档 · 固定品相良好',18,
       [cue for g in range(1,6) for cue in [('cabinet_open',.72+(g-1)*3.4),
        (f'finish_g{g}',.78+(g-1)*3.4),('condition_good',1.44+(g-1)*3.4)]])
for g in [4,5]:
    render(f'compare_grade{g}_before_after',f'{grades[g-1]}对比 · 上一轮 → 本轮',7,
           [(f'previous_finish_g{g}',.6),(f'finish_g{g}',3.8)])
for g in range(1,6):
    for c,name in conditions:
        render(f'g{g}_{c}',f'{grades[g-1]} · 品相{name}',3.5,
               [('cabinet_open',.72),(f'finish_g{g}',.78),(f'condition_{c}',1.44)])
render('unknown','品相未记录 · 保留开门与品质确认',3.5,[('cabinet_open',.72),('finish_g3',.78)])
render('reduced','减少动态效果 · 单独品质确认',3.5,[('finish_g3',.6)])
for normal,special,label,gain in [('clean','watergun','清洗',.14),('fill','gluepen','填缝',.09),
                                  ('scrape','scraper','刮平',.13),('polish','polishcloth','抛光',.09)]:
    render(normal,label+' · 原工具',3.4,[(normal,.7,gain*.7,2)])
    render(special,label+' · 新工具',3.4,[('equip_'+special,.35,.2*.7),(special,.7,gain*.7,2)])
cues=[('coin',.1),('equip_watergun',.38),('pickup',.8),('watergun',1.3,.11*.7,2),('cleanDone',3.4),('handoff',3.8),
      ('snap',4.6),('snap',5.2),('finish_g3',5.38,.4*.7*.5,.68),
      ('equip_gluepen',6.15),('gluepen',6.5,.085*.7,2),('stage',8.6),
      ('equip_scraper',9.45),('scraper',9.8,.12*.7,2),
      ('stage',11.9),('equip_polishcloth',12.65),('polishcloth',13,.085*.7,2),('cabinet_open',15.32),
      ('finish_g3',15.38),('condition_excellent',16.04),
      ('cabinet_open',18.62),('finish_g3',18.68),('condition_excellent',19.34),
      ('theme_apply',22),('album_open',23.5),('bid',25),('bid',25.8),('gavel',27),('coin',27.65)]
render('flow','完整流程 · 购工具、修复、珍品上佳亮相、重播、换柜、好友册、成交',32,cues)
for c,name in conditions:
    render('condition_before_after_'+c,name+' · 上一轮 → 当前（仅一般木管调整）',4.6,
        [('previous_condition_'+c,.6),('condition_'+c,2.6)])
render('compare_old_new_g5_good','传世品良好 · 上一轮完整组合 → 本轮完整组合',7,
    [('cabinet_open',.72),('previous_finish_g5',.78),('previous_condition_good',1.44),
     ('cabinet_open',3.92),('finish_g5',3.98),('condition_good',4.64)])
for g in [1,5]:
    render('conditions_on_grade_'+str(g),grades[g-1]+'固定 · 五档品相合奏递进',18,
        [cue for i,(c,_) in enumerate(conditions) for cue in [
         ('cabinet_open',.72+i*3.4),(f'finish_g{g}',.78+i*3.4),(f'condition_{c}',1.44+i*3.4)]])
for g in range(1,6):
    for c,name in [('ordinary','一般'),('good','良好'),('excellent','上佳')]:
        render(f'melody_balance_{g}_{c}',f'{grades[g-1]}{name} · 品质单独 → 上一轮组合 → 当前组合',10.4,
            [(f'finish_g{g}',.78),
             ('cabinet_open',3.92),(f'finish_g{g}',3.98),('previous_condition_'+c,4.64),
             ('cabinet_open',7.12),(f'finish_g{g}',7.18),('condition_'+c,7.84)])
render('compare_all_ordinary','固定木管品相 · 普品 → 传世品',18,
       [cue for g in range(1,6) for cue in [('cabinet_open',.72+(g-1)*3.4),
        (f'finish_g{g}',.78+(g-1)*3.4),('condition_ordinary',1.44+(g-1)*3.4)]])
header='''<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>拾瓷工坊 · 新模块组合试听</title><style>
*{box-sizing:border-box}body{margin:0;background:#eee8d5;color:#40534b;font:16px/1.65 system-ui,"PingFang SC",sans-serif}
main{max-width:980px;margin:auto;padding:34px 20px 130px}h1{font-size:30px;font-weight:600;letter-spacing:2px}h2{font-size:21px;margin-top:36px}
p{color:#736d5e;max-width:740px}button{font:inherit;border:1px solid #c9b999;background:#faf5e6;color:#40534b;padding:12px;border-radius:8px;cursor:pointer}
button:hover,button[aria-pressed=true]{background:#dce4d5;border-color:#697f71}button:focus-visible{outline:3px solid #697f71;outline-offset:2px}
.matrix{display:grid;grid-template-columns:100px repeat(5,minmax(100px,1fr));gap:8px;min-width:690px}.scroll{overflow:auto}.head{text-align:center;padding:8px}.grade{align-self:stretch;display:flex;align-items:center;font-weight:600;position:sticky;left:0;background:#eee8d5;z-index:1;padding:8px}
.tools{display:grid;grid-template-columns:1fr 1fr;gap:12px}.pair{background:#f9f2e2;padding:18px;border:1px solid #d2c4a7;border-radius:10px}.pair button{margin:6px 8px 0 0}
.player{position:fixed;bottom:0;background:#faf5e6ee;backdrop-filter:blur(12px);border-top:1px solid #c9b999;width:100%;padding:12px 20px}.player>div{max-width:940px;margin:auto;display:flex;align-items:center;justify-content:space-between;gap:12px}
audio{width:380px;max-width:100%}#current{font-size:14px}.minor{font-size:13px}@media(max-width:650px){.tools{grid-template-columns:1fr}.player>div{display:block}audio{width:100%;height:38px}h1{font-size:24px}main{padding-top:20px}}
</style><main><p>拾瓷工坊 · 本轮试听调整</p><h1>木管清楚，主句仍在前</h1>
<p>本轮仅调整“一般 · 木管柔和声”：提高辨识度，改为单簧管同调持音，弱起更清楚，适度提高音量。五档品质和其余四档品相保持原音频；木管仍只起一次音，在主句收尾前淡出。</p>
<p><label><input id="bgm-toggle" type="checkbox"> 加入主页音乐</label>　<button id="stop" type="button">全部停止</button></p>
<button data-clip="compare_all_ordinary">先听木管品相 · 普品 → 传世品</button> <button data-clip="flow">播放完整流程 · 32秒</button>
<h2>先听这四段</h2><p class="minor">五档连续比较；两个前后对比都是先上一轮、后本轮；五档品质均保持不变。</p>
<div class="tools"><button data-clip="compare_feedback_all_solo">当前五档 · 品质单听</button>
<button data-clip="compare_feedback_all_good">当前五档 · 良好组合</button>
<button data-clip="compare_grade4_before_after">名品 · 上一轮原句 → 当前原句（保持不变）</button>
<button data-clip="compare_grade5_before_after">传世品 · 品质原句参照（保持不变）</button></div>
<h2>放回五档里比较</h2><p class="minor">用完整五档检查递进，再检查新名品与原传世品的差距。</p>
<div class="tools"><button data-clip="compare_top_solo">名品 → 传世品 · 品质单听</button>
<button data-clip="compare_top_good">名品 → 传世品 · 良好组合</button>
<button data-clip="compare_top_excellent">名品 → 传世品 · 上佳组合</button>
<button data-clip="compare_all_good">普品 → 传世品 · 良好组合</button></div>
<h2>品质单独听</h2><p class="minor">只播放品质完成句，不含开门或品相。五段保持相近响度，以乐器、节奏和乐句区分。</p>
<button data-clip="compare_grades">五档连续对比 · 16秒</button><div class="tools">'''
parts=[header]
parts.append('<h2>主旋律与伴奏对照</h2><p>每段依次为品质单独、上一轮组合、当前组合；配乐默认关闭。</p><div class="tools">')
for g in range(1,6):
    for c,name in [('ordinary','一般'),('good','良好'),('excellent','上佳')]:
        parts.append(f'<button data-clip="melody_balance_{g}_{c}">{grades[g-1]} · {name} · 主句 / 旧组合 / 新组合</button>')
parts.append('</div>')
parts.append('<h2>本轮重点对照</h2><div class="tools"><button data-clip="compare_old_new_g5_good">传世品良好 · 旧组合 → 新组合</button><button data-clip="conditions_on_grade_1">固定普品 · 五档品相递进</button><button data-clip="conditions_on_grade_5">固定传世品 · 五档品相递进</button></div><h2>品相前后对照</h2><div class="tools">')
for c,name in conditions:
    parts.append(f'<button data-clip="condition_before_after_{c}">{name} · 上一轮 → 当前（仅一般木管调整）</button>')
parts.append('</div>')
for g in range(1,6):
    parts.append(f'<button data-clip="grade_{g}">{grades[g-1]} · {grade_styles[g-1]}</button>')
parts.append('</div><h2>品相单独听</h2><p class="minor">只播放品相层。组合与游戏使用同一电平，不通过单听额外放大。</p><button data-clip="compare_conditions">五档连续对比 · 10.5秒</button><div class="tools">')
for i,(c,name) in enumerate(conditions):
    parts.append(f'<button data-clip="condition_{c}">{name} · {condition_styles[i]}</button>')
parts.append('</div><h2>五档品质 × 五档品相</h2><p class="minor">横向固定品质、比较品相；纵向固定品相、比较品质。0.6秒静音后进入亮相，开门0.12秒、品质0.18秒、品相0.84秒。品相先用主音与五度避让主句，随后进入共同主和弦收束。</p><div class="scroll"><div class="matrix"><span></span>')
parts.extend(f'<span class="head">{name}</span>' for _,name in conditions)
for g in range(1,6):
    parts.append(f'<span class="grade">{grades[g-1]}</span>')
    parts.extend(f'<button data-clip="g{g}_{id}" aria-label="{grades[g-1]} 品相{name}试听">{name} · 试听</button>' for id,name in conditions)
parts.append('''</div></div><p><button data-clip="unknown">品相未记录</button> <button data-clip="reduced">减少动态效果</button></p>
<h2>上一轮逐档对照</h2><p class="minor">保留调整前的佳品、名品与传世品，此处均配新品相，单独比较品质变化；完整旧新组合请用上方按钮。珍品原文件保持不变。</p><div class="tools">''')
for g in [2,4,5]:
    parts.append(f'<button data-clip="previous_grade_{g}">旧版 · {grades[g-1]} · 单听</button>')
    parts.append(f'<button data-clip="previous_g{g}_good">旧版 · {grades[g-1]} · 良好组合</button>')
parts.append('</div><h2>原工具与新工具</h2><p>逐对比较材质。游戏内还会按手速与有效接触改变声音，松手即停。</p><div class="tools">')
for normal,special,label in [('clean','watergun','清洗 · 软刷 / 水枪'),('fill','gluepen','填缝 · 原胶笔 / 软头胶笔'),
                             ('scrape','scraper','刮平 · 原刮片 / 牛角刮片'),('polish','polishcloth','抛光 · 原软布 / 细绒布')]:
    parts.append(f'<div class="pair"><b>{label}</b><br><button data-clip="{normal}">原工具</button><button data-clip="{special}">新工具</button></div>')
parts.append('''</div><p class="minor">素材为本地原创合成与 GeneralUser GS 乐器采样渲染。组合已检查电平、时序和削波；听感请以实际试听为准。<a href="拾瓷工坊-声音试听.html">全部 47 项声音看板</a> · <a href="拾瓷工坊-原布局素材接入Demo.html">实际游戏 Demo</a></p></main>
<div class="player"><div><span id="current" role="status" aria-live="polite">选择一段开始试听 · 纯音效</span><audio id="player" controls preload="none"></audio></div></div><audio id="music" loop preload="none" src="'''+ 'data:audio/wav;base64,'+base64.b64encode((assets/byid['bgm']['file']).read_bytes()).decode()+'''"></audio><script>const clips='''+json.dumps(clips,ensure_ascii=False)+''';
const player=document.getElementById('player'),music=document.getElementById('music'),toggle=document.getElementById('bgm-toggle');
music.volume=.3*.22*.63;
function syncMusic(){
  if(!toggle.checked||player.paused||player.ended){music.pause();return;}
  if(Number.isFinite(music.duration))music.currentTime=player.currentTime%music.duration;
  music.play().catch(()=>{toggle.checked=false;music.pause();});
}
player.addEventListener('play',syncMusic);
player.addEventListener('pause',()=>music.pause());
player.addEventListener('ended',()=>music.pause());
player.addEventListener('seeked',syncMusic);
toggle.addEventListener('change',syncMusic);
document.getElementById('stop').onclick=()=>{player.pause();music.pause();player.currentTime=0;music.currentTime=0;};
document.querySelectorAll('[data-clip]').forEach(b=>{b.setAttribute('aria-pressed','false');b.onclick=()=>{
document.querySelectorAll('[data-clip]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));
const c=clips[b.dataset.clip];player.pause();music.pause();music.currentTime=0;player.src=c.src;player.volume=1;document.getElementById('current').textContent=c.label;
player.play().catch(()=>document.getElementById('current').textContent=c.label+' · 请点播放器播放');};});
document.addEventListener('visibilitychange',()=>{if(document.hidden){player.pause();music.pause();}});
</script></html>''')
output=root/'拾瓷工坊-新模块与分档音效试听.html'
output.write_text(''.join(parts))
versioned=root/'拾瓷工坊-木管品相清晰度试听.html'
(root/'拾瓷工坊-按反馈调整品质试听.html').write_text(''.join(parts))
versioned.write_text(''.join(parts))
report={'combinations':25,'clips':len(clips),'musicDefault':'off','musicEmbeddedInEffects':False,'soloGrades':5,'soloConditions':5,
        'mix':{'effectsVolume':.7,'musicVolume':.3,'musicBus':.22,'duck':.63,'conditionGain':.11,'conditionOrdinaryGain':.16,'conditionCueAt':.84},
        'checks':checks,'output':str(output),'listeningClaim':'仅技术混音与浏览器验证，不声称人工耳听'}
(root/'audio/local-modules-v15/组合试听检查.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
(root/'audio/local-modules-v15/preview.py').write_text(Path(__file__).read_text())
print(json.dumps({'output':str(output),'combinations':25,'clips':len(clips),'largestPeakDbFS':max(c['peakDbFS'] for c in checks)},ensure_ascii=False))
