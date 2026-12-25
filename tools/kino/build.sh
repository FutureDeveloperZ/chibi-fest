#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
if [[ "${1:-}" == "--overpass-probes" ]]; then
    node tools/lighting/materials.mjs --overpass-probes
    exit
fi
if [[ "${1:-}" == "--materials-only" ]]; then
    node tools/lighting/materials.mjs
    exit
fi
if [[ " $* " == *" --export-only "* ]]; then
    blender -b artifacts/kino/Kino.blend --python-exit-code 1 -P tools/kino/build.py -- --export-only
else
    blender -b --factory-startup --python-exit-code 1 -P tools/kino/build.py
fi
python3 tools/lighting/bake.py kino "$@"
# Preserve the bake's full UV16 charts and byte finish IDs. No post-bake simplification.
model=public/environment/kino.glb
packed=public/environment/kino.packed.glb
trap 'rm -f "$packed"' EXIT
npx --yes @gltf-transform/cli@4.5.1 meshopt "$model" "$packed" \
    --level medium --quantize-position 16 --quantize-texcoord 16 --quantize-color 8
mv "$packed" "$model"
