"""Apply legible Chinese inscriptions as original typography, keeping source sheets."""
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
root=Path(__file__).resolve().parent
font="/System/Library/Fonts/Supplemental/Songti.ttc"
for n,label,color in [(3,"青花相映","#31587b"),(5,"远古彩绘","#775133"),(7,"玉色温润","#4c6d54"),(9,"铜纹有声","#6b6548")]:
    sheet=Image.open(root/"assets/rewards/plaque-sheet.jpg").convert("RGB")
    index=(n-3)//2
    w,h=sheet.size
    x,y=(index%2)*w//2,(index//2)*h//2
    im=sheet.crop((x+24,y+24,x+w//2-24,y+h//2-24)).resize((768,768))
    d=ImageDraw.Draw(im)
    for j,char in enumerate(label):
        d.text((358,360+j*60),char,font=ImageFont.truetype(font,46),fill=color,anchor="mt")
    im.save(root/f"assets/rewards/R{n:03}.png")
print("Four commemorative plaques inscribed.")
