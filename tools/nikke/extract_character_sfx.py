"""Extract NIKKE per-character combat/weapon/sword/reload SFX and Rapture SFX to WAV + manifest."""
import argparse
import json
from pathlib import Path
import re
import sys
import UnityPy
from UnityPy.export.AudioClipConverter import extract_audioclip_samples

sys.path.insert(0, str(Path(__file__).resolve().parent))
from cache import DEFAULT_CACHE, NikkeProjectCache


def extract_clips_from_bundle(bundle_path: Path, out_dir: Path, name_filter: re.Pattern | None = None) -> list[dict]:
    env = UnityPy.load(str(bundle_path))
    out_dir.mkdir(parents=True, exist_ok=True)
    saved = []
    for o in env.objects:
        if o.type.name != "AudioClip":
            continue
        ac = o.read()
        cname = ac.m_Name
        if name_filter and not name_filter.search(cname):
            continue
        try:
            samples = extract_audioclip_samples(ac)
        except Exception as exc:
            print(f"  WARN audio decode failed {cname}: {exc}", file=sys.stderr)
            continue
        for fname, wav_bytes in samples.items():
            clean = re.sub(r"[^A-Za-z0-9_.-]+", "_", fname)
            dest = out_dir / clean
            dest.write_bytes(wav_bytes)
            saved.append({"name": cname, "file": str(dest), "bytes": len(wav_bytes)})
    return saved


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path, default=DEFAULT_CACHE)
    parser.add_argument("--work", type=Path, default=Path(".cache/nikke-extract"))
    parser.add_argument("--out", type=Path, default=Path("artifacts/nikke-extract/sfx"))
    parser.add_argument(
        "--characters",
        nargs="*",
        help="Character base IDs (e.g. c222 c225 c010 c016 c220 c100 c191). Omit with --all-characters for all.",
    )
    parser.add_argument("--all-characters", action="store_true")
    parser.add_argument("--raptures", action="store_true", help="Also extract Rapture footsteps, roars, and spot SFX")
    parser.add_argument("--combat-only", action="store_true", help="Only fire/reload/hit/blade/ult/skill clips")
    args = parser.parse_args()

    core = NikkeProjectCache(args.cache, "core", args.work)
    dp = NikkeProjectCache(args.cache, "dp", args.work)
    roster_map = {}
    roster_path = Path("packages/characters/roster.json")
    if roster_path.exists():
        for row in json.loads(roster_path.read_text()):
            base = row["id"].split("_")[0]
            roster_map.setdefault(base, row["name"])

    pc_keys = {
        re.search(r"required(c\d+)_", k).group(1): k
        for k in core.keys("audiogrouppcsfx_assets_requiredc%")
        if re.search(r"required(c\d+)_", k)
    }
    dp_keys = {
        re.search(r"required(c\d+)_", k).group(1): k
        for k in dp.keys("sfx_assets_requiredc%")
        if re.search(r"required(c\d+)_", k)
    }

    if args.all_characters:
        char_ids = sorted(set(pc_keys) | set(dp_keys))
    elif args.characters:
        char_ids = [c.split("_")[0].lower() for c in args.characters]
    else:
        char_ids = ["c222", "c225", "c010", "c016", "c220", "c100", "c191"]

    combat_rx = re.compile(r"fire|reload|hit|blade|slash|shot|charge|ult|sk\d|far", re.I) if args.combat_only else None
    bundle_dir = args.work / "bundles/sfx"
    manifest: dict = {"characters": {}, "raptures": []}

    for cid in char_ids:
        char_out = args.out / "characters" / cid
        clips = []
        if cid in pc_keys:
            bp = core.extract_bundle(pc_keys[cid], bundle_dir / Path(pc_keys[cid]).name)
            clips.extend(extract_clips_from_bundle(bp, char_out, combat_rx))
        if cid in dp_keys:
            bp = dp.extract_bundle(dp_keys[cid], bundle_dir / Path(dp_keys[cid]).name)
            clips.extend(extract_clips_from_bundle(bp, char_out, combat_rx))
        manifest["characters"][cid] = {
            "id": cid,
            "name": roster_map.get(cid, cid),
            "clips": clips,
        }
        names = [c["name"] for c in clips]
        print(f"OK {cid} ({roster_map.get(cid, cid):24s}): {len(clips):2d} WAV clips -> {names[:8]}", flush=True)

    if args.raptures:
        rap_out = args.out / "raptures"
        rap_keys = [
            k
            for k in core.keys("audiogroupscenario_assets_%rapture%")
            if core.is_downloaded(k)
        ] + [
            k
            for k in core.keys("audiogroupspot_assets_mmg%")
            if core.is_downloaded(k)
        ][:20] + [
            k
            for k in core.keys("audiogroupspot_assets_bbg002%")
            if core.is_downloaded(k)
        ][:15]
        for rk in rap_keys:
            bp = core.extract_bundle(rk, bundle_dir / Path(rk).name)
            saved = extract_clips_from_bundle(bp, rap_out)
            manifest["raptures"].extend(saved)
        print(f"OK raptures SFX: {len(manifest['raptures'])} WAV clips -> {rap_out}", flush=True)

    mpath = args.out / "manifest.json"
    mpath.parent.mkdir(parents=True, exist_ok=True)
    mpath.write_text(json.dumps(manifest, indent=2))
    print(f"\nWrote SFX manifest -> {mpath}")


if __name__ == "__main__":
    main()
