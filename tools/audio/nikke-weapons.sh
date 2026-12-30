#!/usr/bin/env bash
# Pack authentic NIKKE gunfire & reload recordings for the 15 custom 1:1 weapons
# (Zombies & 1v1 Duel) and the Goddeath sword from artifacts/nikke-extract/sfx/characters/.
set -euo pipefail
cd "$(dirname "$0")/../.."

src=artifacts/nikke-extract/sfx/characters
out=public/audio/weapons
mkdir -p "$out"
rm -f "$out"/*.ogg

# Peak-normalize a mono clip to target linear peak (e.g. 0.70 for fire, 0.50 for reload)
# without loudnorm pumping or clipping.
encode_peak() { # wav_in, ogg_out, pre_filter, target_peak
    local wav="$1"
    local dest="$2"
    local pre="$3"
    local target="$4"
    local tmp="${dest}.norm.wav"
    ffmpeg -nostdin -v error -y -i "$wav" -ac 1 -ar 32000 -af "$pre" -c:a pcm_s16le "$tmp"
    local gain
    gain=$(python3 - "$tmp" "$target" <<'PY'
import math, struct, sys, wave
with wave.open(sys.argv[1], 'rb') as w:
    raw = w.readframes(w.getnframes())
vals = struct.unpack(f'<{len(raw)//2}h', raw)
peak = max((abs(v) for v in vals), default=0) / 32768.0
target = float(sys.argv[2])
db = 0.0 if peak < 1e-5 else 20.0 * math.log10(target / peak)
print(f'{db:.2f}')
PY
    )
    ffmpeg -nostdin -v error -y -i "$tmp" -ac 1 -ar 32000 -af "volume=${gain}dB" \
        -c:a libvorbis -q:a 3 "$dest"
    rm -f "$tmp"
}

fire_clip() { # output_name, rel_wav, seconds
    local name="$1"
    local wav="$src/$2.wav"
    local seconds=$(printf "%.3f" "$3")
    local fade_start=$(awk "BEGIN{s=$seconds-0.14; print (s>0.06?s:0.06)}")
    local pre="silenceremove=start_periods=1:start_threshold=-45dB,atrim=0:${seconds},afade=t=out:st=${fade_start}:d=0.14"
    encode_peak "$wav" "$out/$name.ogg" "$pre" "0.70"
}

# Slice one clean single shot from a multi-shot NIKKE burst/loop WAV so 1 bullet = 1 shot.
shot_slice() { # output_name, rel_wav, start_sec, dur_sec, fade_sec
    local name="$1"
    local wav="$src/$2.wav"
    local start="$3"
    local dur="$4"
    local fade="$5"
    local end=$(awk "BEGIN{printf \"%.4f\", $start + $dur}")
    local fade_start=$(awk "BEGIN{s=$dur-$fade; printf \"%.4f\", (s>0.01?s:0.01)}")
    local pre="atrim=start=${start}:end=${end},asetpts=PTS-STARTPTS,afade=t=in:st=0:d=0.003,afade=t=out:st=${fade_start}:d=${fade}:curve=exp"
    encode_peak "$wav" "$out/$name.ogg" "$pre" "0.70"
}

# Stitch authentic NIKKE mechanical reload stages spaced to match weapons[w].reload exactly.
reload_clip() { # output_name, cid, target_sec, wav1 [wav2] [wav3]
    local name="$1"
    local cid="$2"
    local total="$3"
    shift 3
    local tmp="$out/.${name}-reload.tmp.wav"
    python3 - "$src/$cid" "$total" "$tmp" "$@" <<'PY'
import math, struct, subprocess, sys, wave

base, total, dest = sys.argv[1], float(sys.argv[2]), sys.argv[3]
stems = sys.argv[4:]
sr = 32000
out_len = int(round(total * sr))
buf = [0.0] * out_len

def load_mono(path):
    raw = subprocess.check_output([
        'ffmpeg', '-nostdin', '-v', 'error', '-i', path,
        '-ac', '1', '-ar', str(sr),
        '-af', 'silenceremove=start_periods=1:start_threshold=-42dB,atrim=0:0.45',
        '-f', 'f32le', '-'
    ])
    return list(struct.unpack(f'<{len(raw)//4}f', raw))

clips = [load_mono(f'{base}/{s}.wav') for s in stems]
n = len(clips)
# Place stage 0 near start (mag out), middle stage around 45% (mag in), final stage ending right at reload complete.
if n == 1:
    starts = [int(0.08 * sr)]
elif n == 2:
    starts = [int(0.06 * sr), max(int(0.45 * out_len), out_len - len(clips[1]) - int(0.06 * sr))]
else:
    s0 = int(0.05 * sr)
    s2 = max(int(0.62 * out_len), out_len - len(clips[2]) - int(0.05 * sr))
    s1 = int(0.44 * out_len)
    starts = [s0, s1, s2]

for clip, st in zip(clips, starts):
    fade = min(int(0.025 * sr), max(1, len(clip) // 6))
    for i, v in enumerate(clip):
        idx = st + i
        if idx >= out_len:
            break
        w = 1.0
        if i >= len(clip) - fade:
            w = (len(clip) - i) / fade
        buf[idx] += v * w

peak = max((abs(v) for v in buf), default=0.0)
scale = (0.50 / peak) if peak > 1e-5 else 1.0
pcm = struct.pack(f'<{out_len}h', *(max(-32767, min(32767, int(v * scale * 32767))) for v in buf))
with wave.open(dest, 'wb') as w:
    w.setnchannels(1)
    w.setsampwidth(2)
    w.setframerate(sr)
    w.writeframes(pcm)
PY
    ffmpeg -nostdin -v error -y -i "$tmp" -ac 1 -ar 32000 -c:a libvorbis -q:a 3 "$out/${name}-reload.ogg"
    rm -f "$tmp"
}

# Single-shot slices from multi-shot NIKKE loop WAVs (3 unique takes each -> 1 bullet = 1 crisp shot!)
shot_slice hg_soline    c071/c071_fire      0.000 0.054 0.028 &
shot_slice hg_soline-2  c071/c071_fire      0.050 0.054 0.028 &
shot_slice hg_soline-3  c071/c071_fire      0.100 0.054 0.028 &

shot_slice hg_quency    c403/c403_fire_loop 0.000 0.046 0.024 &
shot_slice hg_quency-2  c403/c403_fire_loop 0.078 0.048 0.024 &
shot_slice hg_quency-3  c403/c403_fire_loop 0.120 0.048 0.024 &

shot_slice smg_signal   c022/c022_fire      0.000 0.072 0.036 &
shot_slice smg_signal-2 c022/c022_fire      0.070 0.072 0.036 &
shot_slice smg_signal-3 c022/c022_fire      0.140 0.072 0.036 &

shot_slice smg_miranda   c032/c032_fire     0.000 0.076 0.038 &
shot_slice smg_miranda-2 c032/c032_fire     0.075 0.076 0.038 &
shot_slice smg_miranda-3 c032/c032_fire     0.155 0.076 0.038 &

# Native single-shot NIKKE weapons
fire_jobs=(
    "ar_rapi c010/c010_fire 0.95"
    "ar_dorothy c233/c233_fire 0.95"
    "sg_neon c011/c011_fire 0.85"
    "sg_drake c101/c101_fire 0.85"
    "mg_diesel c072/c072_fire 0.65"
    "mg_elegg c500/c500_fire 0.72"
    "sr_delta c020/c020_fire 1.15"
    "sr_alice c191/c191_fire 1.10"
    "sr_alice-2 c191/c191_fire2 1.10"
    "sr_redhood c470/c470_fire 1.15"
    "rl_anis c012/c012_fire 1.05"
    "rl_laplace c100/c100_fire 1.05"
    "rl_laplace-2 c100/c100_fire_2 1.05"
    # Scarlet: Black Shadow's own cuts. The Goddeath bank does not unpack.
    "blade_goddeath c225/c225_fire_1 0.90"
    "blade_goddeath-2 c225/c225_fire_2 0.90"
    "blade_goddeath-3 c225/c225_fire_3 0.90"
    "blade_goddeath-hit c225/c225_fire_hit_1 0.95"
)

for job in "${fire_jobs[@]}"; do
    fire_clip $job &
done

# 15 custom 1:1 NIKKE weapon reload clips timed to weapons[w].reload
reload_clip hg_soline   c071 1.15 c071_reload_1 c071_reload_2 c071_reload_3 &
reload_clip hg_quency   c403 1.15 c403_reload_1 c403_reload_2 c403_reload_3 &
reload_clip ar_rapi     c010 1.35 c010_reload_1 c010_reload_2 c010_reload_3 &
reload_clip ar_dorothy  c233 1.35 c233_reload_1 c233_reload_2 c233_reload_3 &
reload_clip smg_signal  c022 1.15 c022_reload_1 c022_reload_2 c022_reload_3 &
reload_clip smg_miranda c032 1.15 c032_reload_1 c032_reload_2 &
reload_clip sg_neon     c011 1.55 c011_reload_1 c011_reload_2 c011_reload_3 &
reload_clip sg_drake    c101 1.55 c101_reload_1 c101_reload_2 &
reload_clip mg_diesel   c072 2.05 c072_reload_1 c072_reload_2 c072_reload_3 &
reload_clip mg_elegg    c500 2.05 c500_reload_1 c500_reload_2 c500_reload_3 &
reload_clip sr_delta    c020 1.60 c020_reload_1 c020_reload_2 c020_reload_3 &
reload_clip sr_alice    c191 1.60 c191_reload_1 c191_reload_2 c191_reload_3 &
reload_clip sr_redhood  c470 1.60 c470_reload_1 c470_reload_2 c470_reload_3 &
reload_clip rl_anis     c012 2.10 c012_reload_1 c012_reload_2 &
reload_clip rl_laplace  c100 2.10 c100_reload_1 c100_reload_2 c100_reload_3 &
reload_clip blade_goddeath c225 1.60 c225_reload_1 c225_reload_2 c225_reload_3 &

wait
du -ch "$out"/*.ogg | tail -1
