"""Verify exported deliverables and assemble the reviewable asset bundle."""
from pathlib import Path
import json, struct, hashlib, zipfile
root=Path(__file__).resolve().parent
catalog=json.loads((root/"catalog.json").read_text())
manifest=json.loads((root/"export-manifest.json").read_text())
assert len(manifest["variants"])==35 and not manifest["errors"]
required=[]
for item in catalog["items"]:
    required.append(root/f'assets/silhouettes/{item["id"]}.png')
    for grade in item["grades"]:
        key=f'{item["id"]}_G{grade}'
        for folder,suffix in [("models",""),("fragments","_fragments"),("animations","_assembly")]:
            file=root/f"assets/{folder}/{key}{suffix}.glb"
            data=file.read_bytes()
            magic,version,length=struct.unpack_from("<III",data)
            assert magic==0x46546C67 and version==2 and length==len(data),str(file)
            length,type=struct.unpack_from("<II",data,12)
            assert type==0x4E4F534A,str(file)
            gltf=json.loads(data[20:20+length])
            assert len(gltf.get("meshes",[]))>=item["pieces"],str(file)
            assert gltf.get("images") and all("bufferView" in x for x in gltf["images"]),str(file)
            if folder=="animations":
                assert gltf.get("animations"),str(file)
                assert not any(m.get("name","").endswith("_repair") for m in gltf.get("materials",[])),str(file)+" residual repair material"
            if folder=="models":assert not gltf.get("animations"),str(file)
            required.append(file)
        required.extend([root/f'assets/thumbnails/{key}.png',root/f'assets/details/{key}_discovery.png',root/f'assets/comparisons/{key}_pair.jpg'])
for r in catalog["rewards"]:required.append(root/r["file"])
assert all(f.exists() and f.stat().st_size>0 for f in required)
inventory={}
for folder in ["models","fragments","animations","textures","thumbnails","comparisons","details","silhouettes","portraits","rewards","categories","grades","achievements"]:
    files=list((root/"assets"/folder).glob("*"))
    inventory[folder]={"files":len(files),"bytes":sum(f.stat().st_size for f in files)}
(root/"素材交付清单.json").write_text(json.dumps({"catalogs":12,"variants":35,"rewards":10,"achievements":14,"verifiedGLB":105,"inventory":inventory,"limitations":["风格化游戏模型，非馆藏扫描复刻","完整素材库，未压缩为微信发布包","污层为可接入遮罩；触控擦除与领奖逻辑未接入原游戏"]},ensure_ascii=False,indent=2))
files=sorted(f for f in root.rglob("*") if f.is_file() and f.suffix not in [".zip",".pyc"] and "__pycache__" not in f.parts)
(root/"SHA256SUMS.txt").write_text("\n".join(f'{hashlib.sha256(f.read_bytes()).hexdigest()}  {f.relative_to(root)}' for f in files if f.name!="SHA256SUMS.txt"))
bundle=root.parent/"拾瓷工坊-完整素材库-v1.zip"
with zipfile.ZipFile(bundle,"w",zipfile.ZIP_DEFLATED,compresslevel=6) as z:
    for f in files:
        z.write(f,Path("拾瓷工坊-素材库")/f.relative_to(root))
    z.write(root/"SHA256SUMS.txt","拾瓷工坊-素材库/SHA256SUMS.txt")
print(json.dumps({"verifiedGLB":105,"bundle":str(bundle),"bundleMB":round(bundle.stat().st_size/1024/1024,1),"inventory":inventory},ensure_ascii=False))
