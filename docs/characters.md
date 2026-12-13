# Character runtime

Run `python tools/characters-import.py "/path/to/Nikke Shooter"` to copy assets from a supplied checkout. The client and tests use only local copies. No runtime connection to the original folder is needed. The private packs are provided by the user and no redistribution rights are assumed.

The audit in [characters.json](characters.json) is keyed by variant. Each clip lists frames, sample rate, channel count, authored yaw and hidden parts. The original warning and skipped part lists are preserved, including omitted external ground planes. Validation checked embedded GLB lengths, external references, bone paths and channel bounds. 397 unique SDP1 files total 778,071,300 bytes. 6,060 clips resolve to the included rigs. 393 portraits remain after deduplication.

`loadCharacter(id)` returns a grounded actor with a nominal two-unit visible height in its initial pose. Call `play(clip)`, `update(seconds)` and `dispose()`. Full clips are available via `clips`. Fallbacks cover the eleven variants without a standard idle. Preserve the supplied KHR_materials_unlit artwork and embedded color maps. Decode motion tracks lazily and share them, materials and geometries across instances. Each actor has its own mixer and skeleton.

Run `node tools/characters-test.mjs --all` with Chromium available (override CHROMIUM to change the path). This loads every variant in a browser, measures initial bounds and samples every clip for finite world transforms. It renders three independent Rapi poses, checks texture cleanup, and writes .cache/characters.png. These automated checks do not visually review all frames or guarantee perfect grounding as idle poses shift.
