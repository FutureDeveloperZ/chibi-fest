#!/usr/bin/env bash
# Pack NIKKE flipbooks and recordings for Rapture Survival from artifacts/nikke-extract.
set -euo pipefail
cd "$(dirname "$0")/../.."
src=artifacts/nikke-extract
# Tile order is the `tiles` table in packages/engine/survival/effects.ts.
tiles=(fx_c222_normal_atlas_01 fx_c222_normal_atlas_02 fx_c225_normal_muz_atlas_01 fx_c225_normal_muz_line_02
    fx_c511_atlas fx_c511_ult_hit_atlas fx_c100_hit_atlas_add fx_c260_ult_atlas_01
    fx_m_ins_strong_hit_atlas fx_m_ins_strong_muz_atlas fx_bba001_dead_explosion_atlas_blen fx_bba001_dead_explosion_atlas_add
    fx_bbg002_sk3_atlas_add fx_bbg003_sk3_atlas_blen fx_mmg008_emp_atlas_add fx_bbg002_dash_atlas_blen)
mkdir -p .cache/survival public/survival
magick montage $(printf "$src/vfx/textures/%s.png " "${tiles[@]}") -background none -tile 4x4 -geometry '512x512!+0+0' PNG32:.cache/survival/vfx.png
cwebp -quiet -q 86 -alpha_q 90 -m 6 .cache/survival/vfx.png -o public/environment/survival-vfx.webp

rm -f public/survival/*.ogg
clip() { # output, source, seconds
    local seconds=$(printf "%.2f" "$3")
    ffmpeg -nostdin -v error -y -i "$src/sfx/$2.wav" -ac 1 -ar 32000 -t "$seconds" \
        -af "silenceremove=start_periods=1:start_threshold=-50dB,loudnorm=I=-18:TP=-2,afade=t=out:st=$(awk "BEGIN{print $seconds-0.12}"):d=0.12" \
        -c:a libvorbis -q:a 3 "public/survival/$1.ogg"
}
c=characters r=raptures
jobs=(
    "c222-1 $c/c222/c222_fire_1 .9" "c222-2 $c/c222/c222_fire_2 .9" "c222-3 $c/c222/c222_fire_3 .9"
    "c225-1 $c/c225/c225_fire_1 1" "c225-2 $c/c225/c225_fire_2 1" "c225-3 $c/c225/c225_fire_3 1"
    "c511-1 $c/c511/c511_sd_fire_1 1" "c511-2 $c/c511/c511_sd_fire_2 1" "c511-3 $c/c511/c511_sd_fire_3 1"
    "c220-1 $c/c220/c220_fire .8" "c100-1 $c/c100/c100_fire 1" "c100-2 $c/c100/c100_fire_2 1"
    "c470-1 $c/c470/c470_fire 1.1" "c260-1 $c/c260/c260_fire .5" "c016-1 $c/c016/c016_fire .5"
    "c010-1 $c/c010/c010_fire .5" "c011-1 $c/c011/c011_fire .8" "c012-1 $c/c012/c012_fire 1"
    "c015-1 $c/c015/c015_fire .8" "c191-1 $c/c191/c191_fire 1" "c223-1 $c/c223/c223_sd_fire_1 .9"
    "c234-1 $c/c234/c234_fire_1 .6" "slippers $c/c511/c511_hit_1 .7" "shock $c/c222/c222_sk2_hit .9"
    "thunder $c/c101/c101_sk2_thunder_1 1.2" "missile $c/c010/c010_sk2_missile 1" "missile-hit $c/c010/c010_sk2_missile_bomb 1.2"
    "blade-hit $c/c225/c225_fire_hit_1 .6" "levelup $c/c225/c225_gaugemax 1.4" "pick $c/c016/c016_sk2_buff 1.4"
    "rapture-dead-1 $r/exp_mob_energy_1 .9" "rapture-dead-2 $r/exp_mob_energy_2 .9" "rapture-dead-3 $r/exp_mob_energy_3 .9"
    "rapture-shot-1 $r/mob_common_proj_shot_1 .8" "rapture-shot-2 $r/mob_common_proj_shot_2 .8"
    "rapture-howl-1 $r/sfx_scn_smallrapturehowl1 1.7" "rapture-howl-2 $r/sfx_scn_smallrapturehowl2 1.5"
    "elite-howl $r/sfx_scn_rapturehowl 2" "horde $r/sfx_scn_rapturesrush 4.8" "steps $r/sfx_scn_rapturerun 2.8"
    "elite-dead $r/sfx_scn_rapturecorebreak .96" "boss-appear $r/bbg002_appear_1 2.3" "boss-howl $r/sfx_scn_rapturehowlhuge 3.2"
    "boss-dash $r/bbg002_dash_jump 2.1" "boss-land $r/bbg002_dash_land_1 1.2" "boss-shot $r/bbg002_shot05_1 2"
    "boss-dead $r/bbg002_dead 5.5"
)
for job in "${jobs[@]}"; do clip $job & done
wait
test "$(ls public/survival/*.ogg | wc -l)" = "${#jobs[@]}"
du -ch public/survival/*.ogg public/environment/survival-vfx.webp | tail -1
