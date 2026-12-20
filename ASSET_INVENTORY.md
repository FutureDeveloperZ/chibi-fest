# Source inventory
[Machine-readable ledger](docs/inventory.jsonl) records 11,847 paths with sizes and SHA-256 digests, 7,329 distinct contents. Excludes dependencies, caches, Godot imports under .godot and dist. Rebuild with `python tools/audit.py '../Nikke Shooter'`. No external downloads required.
Parsed 5,715 GLB, 24 glTF and 397 SDP containers, including meshes, skins, images and clip names. This is structural validation. Rendering each variant remains a separate QA task. 2,112 PNG, 395 WebP and 138 JPG sources include previews, textures, duplicate exports and portraits. No standalone WAV, OGG or MP3 library found. Audio in the source is generated. Keep map-lab intermediates and editor exports outside the public bundle. Preserve the supplied assets privately, pending distribution rights review.

## Zombies mode artwork

[Zombies.psd](artifacts/ui/Zombies.psd) is the 2400 × 1280 layered master. The three foreground renders use the supplied chibi packs `c010_00`, `c012_00` and `c011_00`. The eye lights, stitches, smoke and lettering are separate from the model renders. The center of the scene stays visible in both the taller Discover tile and the wide lobby crop.

The client positions the title independently to fit the lobby controls. Export the scene without the title and the trimmed transparent title separately. With the original layer order, run these ImageMagick commands from the project root.

```sh
magick 'artifacts/ui/Zombies.psd[1-18]' -background none -layers flatten -resize 1500x -strip -quality 91 apps/client/art/zombies.webp
magick 'artifacts/ui/Zombies.psd[19]' +repage -trim +repage -resize 730x -strip -define webp:lossless=true apps/client/art/zombies-title.webp
```

## Zombies
Nino Theater uses the kino mesh, baked lighting and texture set. Coin Rush
generates architecture in the browser. Both use Last Flight and the shared
surface atlas. Theater Blender helpers live alongside its workshop in tools/kino.

## Weapon samples

The six firing clips and rocket detonation under packages/audio/clips are
mono 24 kHz PCM. See [recording credits and license](public/audio-credits.txt).
AR and MG use separate SKS shots. SMG uses the CZ-52. SG layers a shotgun
and SKS. SR uses the Mosin Nagant. RL combines a slowed shotgun with a
filtered motor rush. The blast combines a separate rifle shot with bass,
noise and delayed debris. The game preloads the clips on audio unlock and
retains filtered noise for material impacts and sample load failures.

Zombies survivors start with Soline’s pistol (`c071_00`). The existing
standalone export supplies both the first-person viewmodel and the held prop.
The pistol uses the CZ-52 recording shared with the SMG.
The third-person pistol prop follows the right wrist. A support-arm pose lowers
the left hand while the survivor is alive and standing or moving.
