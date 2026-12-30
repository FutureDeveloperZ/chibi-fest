#!/usr/bin/env bash
# Pack the Rapture Survival roster from artifacts/nikke-extract/raptures into public/raptures.
set -euo pipefail
cd "$(dirname "$0")/../.."
work=.cache/survival/raptures
mkdir -p "$work" public/raptures
pack() { # id, triangle ratio, texture size, clips as target=source
    local id=$1 ratio=$2 size=$3
    shift 3
    python3 tools/survival/strip_clips.py "artifacts/nikke-extract/raptures/$id.glb" "$work/$id.glb" "$@"
    npx --yes @gltf-transform/cli@4.5.1 optimize "$work/$id.glb" "public/raptures/$id.glb" \
        --compress meshopt --texture-compress webp --texture-size "$size" \
        --simplify true --simplify-ratio "$ratio" --simplify-error 0.02 \
        --flatten false --join false --instance false --palette false >"$work/$id.log" 2>&1 ||
        { cat "$work/$id.log"; return 1; }
}
pids=()
pack mmg001 0.3 256 move=move_front attack=shot_01 & pids+=($!)
pack mmg004 0.4 256 move=move_front attack=shot_01 & pids+=($!)
pack bmg001 0.55 256 move=move_front attack=shot_01 & pids+=($!)
pack mma001 1 256 move=move_front attack=shot_01 & pids+=($!)
pack mcg001 0.45 256 move=move_front attack=shot_02 dead=dead_01 & pids+=($!)
pack bbg002 0.6 1024 move=move_front_01 attack=skill_fire_03 dead=dead dash=front_dash_loop_01 & pids+=($!)
pack bbg003 0.6 1024 move=move_front_01 attack=skill_fire_03 dead=dead dash=jump_loop_01 & pids+=($!)
for pid in "${pids[@]}"; do wait "$pid"; done
ls -l public/raptures
