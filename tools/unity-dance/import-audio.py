"""Pair locally baked dances with audio from the two original mod ZIPs."""
import argparse
import json
from pathlib import Path
import re
import subprocess
from zipfile import ZipFile

import UnityPy
from UnityPy.export.AudioClipConverter import extract_audioclip_samples


def key(name):
    return re.sub(r"[^a-z0-9]", "", name.lower())


GLIZZY_ALIASES = {
    "livinglarge": "livinglarge_music",
    "flairloop": "FlairDMCA",
    "ridethepony": "Pony2",
    "wormintro": "worm_music",
    "wormloop": "worm_music",
    "lunarparty": "lunar_music",
}
BADASS_ALIASES = {
    "armybunny": "ArmyBunnyLoop",
    "bimbambomtest": "BimBamBom",
    "boneybounce": "BoneyBounceLoop",
    "bythefirelead": "ByTheFire",
    "bythefirepartner": "ByTheFire",
    "congaft": "Conga",
    "dancemoves": "Fortnite default dance sound",
    "extraterrestial": "Extraterestrial",
    "fastflex": "FastFlexLoop",
    "flamencointro": "Flamenco",
    "galaxyobservatory": "GalaxyObservatory1",
    "gggg2": "GGGG",
    "gggg3": "GGGG",
    "imamystery": "Im a Mystery Loop",
    "inhamood": "InHaMoodLoop",
    "intensityintro": "IntesityIntro",
    "myworldjoin": "MyWorld",
    "nevergonna": "Never Gonna Give you Up",
    "pointandstrut": "PointAndStrutLoop",
    "ppmusicfollow": "PPmusic",
    "showyaloop": "ShowYa",
    "squatkickloop": "SquatKick",
    "swaylead": "Sway",
    "swaypartner": "Sway",
    "trainpassenger": "Trainloop",
    "virtualinsanityintro": "VirtualInsanityStart",
    "vsworldleft": "VSWORLD",
    "youshouldseemeinacrowloop": "YouShouldSeeMeInACrownLoop",
}


def import_pack(entries, archive, pack, bundles, aliases, folder):
    pending = [
        entry for entry in entries
        if entry["label"].endswith(" · " + pack)
        and not (entry.get("audio") and (folder / (entry["id"] + ".ogg")).is_file())
    ]
    pending = [(entry, key(entry["label"].rsplit(" · ", 1)[0])) for entry in pending]
    with ZipFile(archive) as zip_file:
        for bundle in bundles:
            env = UnityPy.load(zip_file.read("plugins/assetbundles/" + bundle))
            clips = {}
            for obj in env.objects:
                if obj.type.name == "AudioClip":
                    clip = obj.parse_as_object()
                    clips.setdefault(key(clip.m_Name), clip)
            remaining = []
            for entry, name in pending:
                clip = clips.get(key(aliases.get(name, name)))
                if clip is None or clip.m_Length < 0.5:
                    remaining.append((entry, name))
                    continue
                sample = next(iter(extract_audioclip_samples(clip).values()))
                filename = entry["id"] + ".ogg"
                subprocess.run([
                    "ffmpeg", "-loglevel", "error", "-y", "-i", "pipe:0",
                    "-c:a", "libopus", "-b:a", "96k", str(folder / filename),
                ], input=sample, check=True)
                entry["audio"] = "/local-dances/" + filename
            pending = remaining
    print(pack, "unmatched:", ", ".join(entry["label"].rsplit(" · ", 1)[0] for entry, _ in pending))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("glizzy_zip")
    parser.add_argument("badass_zip")
    args = parser.parse_args()
    folder = Path(".cache/local-dances")
    index = folder / "index.json"
    entries = json.loads(index.read_text())
    import_pack(entries, args.glizzy_zip, "GlizzyEmotes", ["glizzysound"], GLIZZY_ALIASES, folder)
    import_pack(entries, args.badass_zip, "BadAssCompany",
                ["baddassaudio", "badassupdate10and11"], BADASS_ALIASES, folder)
    temporary = index.with_suffix(".tmp")
    temporary.write_text(json.dumps(entries))
    temporary.replace(index)
    print("Paired", sum("audio" in entry for entry in entries), "clips")


if __name__ == "__main__":
    main()
