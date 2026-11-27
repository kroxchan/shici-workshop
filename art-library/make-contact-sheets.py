from pathlib import Path
import json
from PIL import Image,ImageDraw,ImageFont,ImageOps
root=Path(__file__).resolve().parent
catalog=json.loads((root/"catalog.json").read_text())
fontpath="/System/Library/Fonts/Supplemental/Songti.ttc"
def font(n):return ImageFont.truetype(fontpath,n)
def sheet(entries,path,title,subtitle,cols=4,cell=420):
    rows=(len(entries)+cols-1)//cols
    im=Image.new("RGB",(cols*cell+80,rows*(cell+70)+180),"#f5eedb")
    d=ImageDraw.Draw(im)
    d.text((40,30),title,font=font(40),fill="#544436")
    d.text((40,88),subtitle,font=font(21),fill="#83735d")
    for i,(file,label) in enumerate(entries):
        x=40+(i%cols)*cell;y=145+(i//cols)*(cell+70)
        src=Image.open(file).convert("RGBA")
        src=ImageOps.contain(src,(cell-22,cell-22))
        im.paste(src,(x+(cell-22-src.width)//2,y+(cell-22-src.height)//2),src)
        d.text((x+10,y+cell),label,font=font(24),fill="#544436")
    im.save(root/path)
sheet([(root/i["portrait"],f'{i["id"]}  {i["name"]}') for i in catalog["items"]],
      "手绘器物总览.png","拾瓷工坊 · 十二器手绘素材","青花五器 / 彩陶两器 / 玉器两器 / 青铜三器 · 手绘概念插画")
sheet([(root/r["file"],f'{r["id"]}  {r["name"]}') for r in catalog["rewards"]],
      "图鉴奖励总览.png","拾瓷工坊 · 图鉴纪念奖励","主题页、四类封面、纪念桌牌与传世陈列底座")
variants=[(root/f'assets/thumbnails/{i["id"]}_G{g}.png',f'{i["id"]} G{g} · {i["name"]}') for i in catalog["items"] for g in i["grades"]]
if all(path.exists() for path,_ in variants):
    for path,_ in variants:
        thumb=Image.open(path).convert("RGBA")
        if thumb.size==(512,512):continue
        box=thumb.getchannel("A").getbbox()
        if box:
            crop=thumb.crop(box)
            crop=ImageOps.contain(crop,(472,472))
            square=Image.new("RGBA",(512,512))
            square.paste(crop,((512-crop.width)//2,(512-crop.height)//2),crop)
            square.save(path)
    sheet(variants,"三维器物35版本总览.png","拾瓷工坊 · 三维器物素材","同一基础器形，不同纹样密度与材质细节 · 35 个游戏品级版本",cols=5,cell=320)
    for i in catalog["items"]:
        g=max(i["grades"]);key=f'{i["id"]}_G{g}'
        thumb=Image.open(root/f'assets/thumbnails/{key}.png').convert("RGBA")
        alpha=thumb.getchannel("A")
        silhouette=Image.new("RGBA",thumb.size,"#7d8068");silhouette.putalpha(alpha)
        silhouette.save(root/f'assets/silhouettes/{i["id"]}.png')
        for grade in i["grades"]:
            key=f'{i["id"]}_G{grade}'
            before=Image.open(root/f'assets/comparisons/{key}_before.png').convert("RGBA")
            after=Image.open(root/f'assets/comparisons/{key}_after.png').convert("RGBA")
            w,h=after.size;im=Image.new("RGB",(w*2,h+70),"#f5eedb")
            im.paste(before,(0,50),before);im.paste(after,(w,50),after)
            d=ImageDraw.Draw(im);d.text((20,8),"拾得碎片",font=font(25),fill="#66533d");d.text((w+20,8),"修复完成",font=font(25),fill="#66533d")
            im.save(root/f'assets/comparisons/{key}_pair.jpg',quality=90)
            # Discovery detail uses actual UV art, keeping illustrations separate.
            paths=sorted((root/"assets/textures").glob(f'{key}_*inner.png')) if i["id"] in ["C001","C002","T001"] else []
            if not paths:paths=sorted((root/"assets/textures").glob(f'{key}_*outer.png'))
            if paths:
                tex=Image.open(paths[0]);w,h=tex.size
                tex.crop((w//4,h//4,w*3//4,h*3//4)).save(root/f'assets/details/{key}_discovery.png')
print("Contact sheets and catalogue images written.")
