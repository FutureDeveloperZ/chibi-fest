#!/usr/bin/env bash
# Rebuild Ruined Mega-City from artifacts/nikke-extract. See docs/maps/mega-city/specification.md.
set -euo pipefail
cd "$(dirname "$0")/../.."
work=.cache/survival
rm -rf "$work/textures"
mkdir -p "$work"
blender -b --factory-startup --python-exit-code 1 -P tools/survival/build.py
blender -b --factory-startup --python-exit-code 1 -P tools/survival/plan.py &
python3 tools/survival/audit.py &
audit=$!
npx --yes @gltf-transform/cli@4.5.1 weld "$work/megacity.glb" "$work/welded.glb"
npx --yes @gltf-transform/cli@4.5.1 meshopt "$work/welded.glb" public/environment/megacity.glb \
    --level medium --quantize-position 16 --quantize-texcoord 14 --quantize-normal 8 &
rm -f public/environment/megacity-*.webp
for name in $(grep -aoE '(ground|prop|leaf)__[a-z0-9_]+"' "$work/welded.glb" | grep -vE '__-?[0-9]+_-?[0-9]+"' |
    sed -E 's/^[a-z]+__//; s/"$//' | sort -u); do
    size=1024
    case "$name" in *main_building* | *crystaldesert* | *broken* | *bg_03* | *barrier* | *factory* | *leaf*) size=512 ;; esac
    cwebp -quiet -q 84 -resize "$size" 0 "$work/textures/$name.png" -o "public/environment/megacity-$name.webp" &
done
wait "$audit"
node_modules/.bin/biome format --write packages/simulation/survival-map.json
wait
ls -l public/environment/megacity*
