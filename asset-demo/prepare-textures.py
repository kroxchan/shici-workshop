"""Resize the delivered artwork without repainting it."""
import json
import pathlib
import subprocess

root = pathlib.Path(__file__).resolve().parent.parent
target = root / "asset-demo/assets/textures"
target.mkdir(parents=True, exist_ok=True)
catalog = json.loads((root / "art-library/catalog.json").read_text())
for item in catalog["items"]:
    for grade in item["grades"]:
        key = f'{item["id"]}_G{grade}'
        for face in ("inner", "outer", "lid"):
            name = f"{key}_{key}_{face}.png"
            source = root / "art-library/assets/textures" / name
            destination = target / name
            if not destination.exists():
                subprocess.run(["sips", "-Z", "512", str(source), "--out", str(destination)], check=True, capture_output=True)
print("Prepared all 35 variants from delivered texture PNGs")
