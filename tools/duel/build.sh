#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
blender -b --factory-startup --python-exit-code 1 -P tools/duel/build.py
bash tools/kino/build.sh --overpass-probes
model=public/environment/overpass.glb
packed=public/environment/overpass.packed.glb
trap 'rm -f "$packed"' EXIT
npx --yes @gltf-transform/cli@4.5.1 meshopt "$model" "$packed" \
    --level medium --quantize-position 16 --quantize-texcoord 16 --quantize-color 8
mv "$packed" "$model"
ls -lh "$model"
