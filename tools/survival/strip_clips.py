"""Keep and rename only the listed animation clips of a GLB: strip_clips.py in out target=source..."""

import json
import struct
import sys

source, target, *pairs = sys.argv[1:]
names = {b: a for a, b in (p.split("=") for p in pairs)}
data = open(source, "rb").read()
length = struct.unpack("<I", data[12:16])[0]
gltf = json.loads(data[20 : 20 + length])
clips = [c for c in gltf["animations"] if c["name"] in names]
if len(clips) != len(names):
    sys.exit(f"{source}: missing clips from {sorted(names)}")
for clip in clips:
    clip["name"] = names[clip["name"]]
gltf["animations"] = clips
text = json.dumps(gltf).encode()
text += b" " * (-len(text) % 4)
rest = data[20 + length :]
with open(target, "wb") as f:
    f.write(struct.pack("<4sII", b"glTF", 2, 20 + len(text) + len(rest)))
    f.write(struct.pack("<I4s", len(text), b"JSON") + text + rest)
