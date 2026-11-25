"""Build the lobby catalog from the installed chibi packs and Enikk's NKAS wish pool.

Pass nk_data/blablalink/nikke_list.json as the roster. --fetch-art uses the same
medium-portrait URL as Enikk, including costume indices. The running game reads
the resulting local files and needs no NKAS credentials or network requests.
"""
import argparse
from concurrent.futures import ThreadPoolExecutor
from io import BytesIO
import json
from pathlib import Path
import re
from subprocess import run

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("roster", type=Path, help="NKAS nikke_list.json")
parser.add_argument("--models", type=Path, default=ROOT.parent / "assets/nkas-chibi")
parser.add_argument("--bot-portraits", type=Path)
parser.add_argument("--fetch-art", action="store_true")
args = parser.parse_args()
names = json.loads((args.models / "characters.json").read_text())
manifest = json.loads((args.models / "manifest.json").read_text())
playable = {
    unit["resource_id"]: unit for unit in json.loads(args.roster.read_text())
    if unit["is_visible"] and unit["original_rare"] in ("SSR", "SR", "R")
}
portraits = ROOT / "public/portraits"
portraits.mkdir(parents=True, exist_ok=True)
ids = sorted(key for key in manifest["variants"]
             if re.fullmatch(r"c\d{3,4}_\d{2}", key)
             and (args.models / key / f"{key}.sdp").is_file())


def portrait_info(model_id):
    code, variant = model_id[1:].split("_")
    resource_id = int(code)
    filename = f"{resource_id}.webp" if variant == "00" else f"{model_id}.webp"
    output = portraits / filename
    if output.exists():
        return model_id, f"/portraits/{filename}"
    source = None
    if variant == "00" and args.bot_portraits:
        path = args.bot_portraits / f"{resource_id}.png"
        if path.is_file():
            source = path.read_bytes()
    if source is None and args.fetch_art:
        url = f"https://nkas.pages.dev/characters/mi_{model_id}_s.png"
        response = run(["curl", "--silent", "--show-error", "--location",
                        "--retry", "2", "--max-time", "20", "--write-out", "%{http_code}",
                        url], capture_output=True, check=True).stdout
        payload, status = response[:-3], response[-3:]
        if status == b"200" and payload.startswith(b"\x89PNG"):
            source = payload
        elif status != b"404" and not (status == b"200" and b"<html" in payload[:512].lower()):
            raise RuntimeError(f"{url} returned HTTP {status.decode()}")
    if source is None:
        return model_id, None
    with Image.open(BytesIO(source)) as pic:
        pic.thumbnail((280, 520), Image.Resampling.LANCZOS)
        pic.save(output, format="WEBP", quality=85, method=5)
    return model_id, f"/portraits/{filename}"


with ThreadPoolExecutor(max_workers=4) as executor:
    art = dict(executor.map(portrait_info, ids))

catalog = []
for model_id in ids:
    code, variant = model_id.split("_")
    resource_id = int(code[1:])
    unit = playable.get(resource_id, {})
    base_name = names.get(f"{code}_00") or unit.get("name_localkey", {}).get("name") or code.upper()
    name = names.get(model_id) or (base_name if variant == "00" else f"{base_name} · Outfit {variant}")
    catalog.append({
        "id": model_id,
        "name": name,
        "baseName": base_name,
        "resourceId": resource_id,
        "wishId": unit.get("name_code"),
        "rarity": unit.get("original_rare"),
        "burst": {"Step1": 1, "Step2": 2, "Step3": 3, "AllStep": "all"}.get(unit.get("use_burst_skill")),
        "weapon": unit.get("weapon"),
        "element": unit.get("element"),
        "corporation": unit.get("corporation"),
        "modelUrl": f"/models/{model_id}.sdp",
        "portraitUrl": art[model_id] or art.get(f"{code}_00"),
    })
out = ROOT / "data/catalog.json"
out.parent.mkdir(parents=True, exist_ok=True)
# One record per line keeps future catalog updates reviewable.
out.write_text("[\n" + ",\n".join(json.dumps(row, ensure_ascii=False) for row in catalog) + "\n]\n")
print(f"{len(catalog)} models, {sum(row['wishId'] is not None for row in catalog)} wish-linked, "
      f"{sum(bool(path) for path in art.values())} distinct portraits.")
