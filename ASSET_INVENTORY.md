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

## Airfield Gate 01
[Blender source](artifacts/airfield/Airfield-Gate-01.blend) and [GLB export](public/environment/airfield.glb) are newly modeled for this project. The scene uses the supplied concept for composition. Three.js reuses the existing concrete, asphalt and asphalt normal maps. The editable scene includes the packed DejaVu Sans Condensed Bold typeface. See [rebuild notes](tools/airfield/README.md).

The export includes twelve modeled approach lanes, five independent gates, six landing shutters, the moving lift cabin, Dispatch, Overclock, the helipad and containment floor. [Last Flight](packages/audio/last-flight.mp3) is a locally synthesized 75 BPM stereo score with low strings, distorted percussion and reversed music-box echoes. The 76.8-second loop has 400 ms of padding on each side. Recreate it with [the generator](packages/audio/last-flight.py) using NumPy, SciPy and FFmpeg.
