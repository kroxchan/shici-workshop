"""Rebuild catalog and reward crops from approved content and generated artwork."""
from pathlib import Path
import json, re, shutil
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent
DOC = (ROOT.parent / "design/拾瓷工坊-文物素材目录与修复图鉴配置-v0.1.md").read_text()
ASSETS = ROOT / "assets"
FONT = "/System/Library/Fonts/Supplemental/Songti.ttc"
ids = ["C001","C002","C003","C004","C005","T001","T002","J001","J002","B001","B002","B003"]
categories = [{"id": "CERAMIC", "name":"青花瓷器"}, {"id":"PAINTED_POTTERY","name":"彩陶"}, {"id":"JADE","name":"玉器"}, {"id":"BRONZE","name":"青铜器"}]
shapes = ["盘","碗","梅瓶","天球瓶","盖罐","陶盆","陶罐","琮","龙形器","镜","爵","方尊"]
pieces = [6,6,7,8,8,7,8,7,6,6,8,10]
sources = re.findall(r'<a id="src-(\d+)"></a>.*?(https://\S+)', DOC, re.S)
urls = dict(sources)
source_ids = ["01","02","03","04","05","06","06","07","10","06","08","09"]
items = []
for i, id in enumerate(ids):
    row = re.search(rf"^\| {id} \| ([^|]+) \| ([^|]+) \| ([^|]+) \| ([^|]+) \|", DOC, re.M)
    name, reference, period, museum = (s.strip() for s in row.groups())
    card = DOC.split(f"### 2.{i+1} ")[1].split("### ")[0]
    knowledge = re.search(r"\| 图鉴短文案 \| “(.*?)” \|", card).group(1)
    grades = [1,2,3] if i < 3 else [3,4,5] if id == "J002" else [4,5] if id == "B003" else [2,3,4]
    category = categories[0 if id[0]=="C" else 1 if id[0]=="T" else 2 if id[0]=="J" else 3]["id"]
    items.append(dict(id=id,name=name,category=category,shape=shapes[i],grades=grades,pieces=pieces[i],reference=reference,period=period,museum=museum,url=urls[source_ids[i]],knowledge=knowledge,portrait=f"assets/portraits/{id}.jpg",buyers=[f"喜欢{shapes[i]}器形，愿意为完整轮廓出价。", f"关注{name}的纹样与材质层次。"]))

reward_names = ["盘碗瓶主题页","青花图鉴封面","青花纪念桌牌","彩陶图鉴封面","旋涡纹纪念桌牌","玉器图鉴封面","玉色纪念桌牌","青铜图鉴封面","青铜纪念桌牌","传世纪念底座"]
conditions = ["修好盘、碗、瓶各一件","青花五器全部修复","青花五器全部修复","两种彩陶全部修复","两种彩陶全部修复","两种玉器全部修复","两种玉器全部修复","三种青铜器全部修复","三种青铜器全部修复","首次修复 G5 传世品"]
rewards = [dict(id=f"R{i+1:03}", name=name, file=f"assets/rewards/R{i+1:03}.png", condition=conditions[i], achievement=("ACH010" if i==0 else "ACH009" if i==9 else f"SET{(i-1)//2+1:03}")) for i,name in enumerate(reward_names)]
achievements=[]
for row in re.findall(r"^\| (ACH\d+|SET\d+) \| (.*?) \| (.*?) \| (.*?) \|", DOC, re.M):
    id,name,condition,reward=row
    achievements.append(dict(id=id,name=name,condition=condition,reward=reward,icon=f"assets/achievements/{id}.png"))
catalog = dict(version="1.0", style="手绘国风 · 温润器物", items=items,rewards=rewards,categories=categories,achievements=achievements,gradeNames=["普品","佳品","珍品","名品","传世品"])
(ROOT/"catalog.json").write_text(json.dumps(catalog,ensure_ascii=False,indent=2))
markers=[]
for item in items:
    markers.append(dict(id=item["id"],reveal=dict(uvCenter=[.5,.48],uvRadius=.1,confirmAt=.68,angle=[.65,.67,1],label=item["name"]),completion=dict(action="放盖、提起" if item["id"]=="C005" else "翻面" if item["id"] in ["C001","B001"] else "扶正、环绕",assemblyDuration=.5+item["pieces"]*.48,liftDuration=.8,inspectionDuration=2.4),surface=dict(polish="低光泽陶质" if item["id"].startswith("T") else "温润玉色" if item["id"].startswith("J") else "保留铜色层次" if item["id"].startswith("B") else "柔光瓷釉"),seamWidth=.006 if item["id"].startswith("C") else .009))
(ROOT/"repair-markers.json").write_text(json.dumps(dict(version="1.0",note="游戏揭晓与镜头标记，不是现实修复教程；UV遮罩按每片网格UV共用，游戏接入时维护各片独立擦除进度。",items=markers),ensure_ascii=False,indent=2))
shutil.copyfile(ROOT.parent/"ui-concept/assets/workshop-coherent.jpg", ASSETS/"workshop.jpg")

reward_dir=ASSETS/"rewards"
for sheet, targets in [("book-sheet",[2,4,6,8]),("plaque-sheet",[3,5,7,9])]:
    im=Image.open(reward_dir/f"{sheet}.jpg").convert("RGB")
    w,h=im.size
    for j,n in enumerate(targets):
        x,y=(j%2)*w//2,(j//2)*h//2
        crop=im.crop((x+24,y+24,x+w//2-24,y+h//2-24)).resize((768,768))
        crop.save(reward_dir/f"R{n:03}.png")
for n in [1,10]:
    Image.open(reward_dir/f"R{n:03}.jpg").resize((1024,1024)).save(reward_dir/f"R{n:03}.png")

# Labels are reusable transparent layers: game UI controls text scale and placement.
for reward in rewards:
    im=Image.new("RGBA",(640,128))
    d=ImageDraw.Draw(im)
    d.text((320,64),reward["name"],font=ImageFont.truetype(FONT,44),fill="#574537",anchor="mm")
    im.save(reward_dir/f'{reward["id"]}_title.png')

colors=["#738980","#578b7b","#466f9c","#827394","#b89855"]
for folder in ["grades","categories","achievements"]:
    (ASSETS/folder).mkdir(exist_ok=True)
def badge(filename,label,color,marks=0):
    im=Image.new("RGBA",(256,256))
    d=ImageDraw.Draw(im)
    d.rounded_rectangle((25,25,231,231),radius=24,fill="#f4ecd5",outline=color,width=7)
    d.rounded_rectangle((37,37,219,219),radius=17,outline=color,width=2)
    font=ImageFont.truetype(FONT,70 if len(label)<=2 else 42)
    d.text((128,117),label,font=font,fill=color,anchor="mm")
    for j in range(marks):
        x=128+(j-(marks-1)/2)*25
        d.ellipse((x-6,178,x+6,190),fill=color)
    im.save(filename.with_suffix(".png"))
    dots="".join(f'<circle cx="{128+(j-(marks-1)/2)*25}" cy="184" r="6" fill="{color}"/>' for j in range(marks))
    filename.with_suffix(".svg").write_text(f'<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256"><rect x="25" y="25" width="206" height="206" rx="24" fill="#f4ecd5" stroke="{color}" stroke-width="7"/><rect x="37" y="37" width="182" height="182" rx="17" fill="none" stroke="{color}" stroke-width="2"/><text x="128" y="135" text-anchor="middle" font-family="Songti SC,serif" font-size="{70 if len(label)<=2 else 42}" fill="{color}">{label}</text>{dots}</svg>')
for n,name in enumerate(["普品","佳品","珍品","名品","传世"],1):
    badge(ASSETS/"grades"/f"G{n}",name,colors[n-1],n)
for category,label,color in zip(categories,["青花","彩陶","玉器","青铜"],["#466f9c","#a96f47","#578b7b","#7e8055"]):
    badge(ASSETS/"categories"/category["id"],label,color)
    shapes={
        "CERAMIC":'<path d="M110 55h36v17c-5 9-4 15 4 21 25 16 32 47 23 69H83c-9-22-2-53 23-69 8-6 9-12 4-21z"/><path d="M97 130c23-19 39 23 62-2M101 148c14-11 26-8 43 4"/>',
        "PAINTED_POTTERY":'<ellipse cx="128" cy="89" rx="67" ry="23"/><path d="M61 89c3 50 24 76 67 76s64-26 67-76"/><path d="M107 103c36-7 43 32 16 39-25 5-31-18-14-24 14-5 22 7 13 13"/>',
        "JADE":'<path d="M72 80l58-22 58 22v76l-58 20-58-20zM72 80l58 22 58-22M130 102v74M73 115l57 19 57-19"/><ellipse cx="130" cy="80" rx="27" ry="11"/>',
        "BRONZE":'<path d="M66 82h115l-15 23-7 38H91L82 99zM66 82l-15-8M91 143l-9 32M116 143l-1 36M149 143l16 32M98 81V58M133 81V58M161 104c34-4 33 36-4 30M95 116c20-21 43 18 57-4"/><path d="M89 58h18M124 58h18"/>'
    }
    path=ASSETS/"categories"/category["id"]
    path.with_suffix(".svg").write_text(f'<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256"><rect x="25" y="25" width="206" height="206" rx="24" fill="#f4ecd5" stroke="{color}" stroke-width="5"/><g stroke="{color}" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="5">{shapes[category["id"]]}</g><text x="128" y="212" text-anchor="middle" font-family="Songti SC,serif" font-size="26" fill="{color}">{label}</text></svg>')
for i,ach in enumerate(achievements):
    label=["初修","手艺","初鉴","广见","识物","见闻","珍品","名品","传世","器形","青花","彩陶","玉器","青铜"][i]
    badge(ASSETS/"achievements"/ach["id"],label,colors[min(i//3,4)],min(i//3+1,5))
import runpy
runpy.run_path(str(ROOT/"finish-rewards.py"))
print(f"catalog: {len(items)} artifacts / {sum(len(x['grades']) for x in items)} grades / {len(rewards)} rewards / {len(achievements)} achievements")
