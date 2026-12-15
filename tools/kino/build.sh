#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
if [[ " $* " == *" --export-only "* ]]; then
    blender -b artifacts/kino/Kino.blend --python-exit-code 1 -P tools/kino/build.py -- --export-only
else
    blender -b --factory-startup --python-exit-code 1 -P tools/kino/build.py
fi
python3 tools/lighting/bake.py kino "$@"
