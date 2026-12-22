"""Build the source takes from the extracted Free Firearm Sound Library.
Run from the repo root with NumPy, SciPy, SoundFile and FFmpeg installed.
"""

from pathlib import Path
import subprocess
import numpy as np
import soundfile as sf
from scipy.signal import resample_poly, butter, sosfilt, sosfiltfilt


cache = Path(".cache/guns")
output = Path("packages/audio/clips")
rate = 44100
# Mid, close, shot offsets, pitch ratio and duration. Each tuple pairs isolated shots.
profiles = {
    "HG": ("A_34P", "A_42P", [(6.656, 5.002), (1.543, 0.941)], 0.97, 0.85),
    "AR": ("D_24P", "D_32P", [(0.549, 0.706), (3.91, 5.649)], 1, 1.1),
    "MG": ("C_31P", "C_28P", [(0.338, 0.613), (4.42, 3.259)], 0.85, 1.0),
    "SMG": (
        "G_20P",
        "G_31P",
        [(0.348, 0.312), (2.26, 3.502), (5.267, 6.729)],
        1.09,
        0.52,
    ),
    "SG": ("K_17P", "K_22P", [(0.908, 0.842), (7.058, 7.445)], 0.94, 1.48),
    "RL": ("H_16P", "H_21P", [(0.607, 0.464), (4.118, 3.075)], 0.57, 1.34),
    "SR": ("B_16P", "B_24P", [(0.607, 1.31), (5.972, 6.733)], 0.92, 1.95),
}


def layer(name, at, channel, pitch, n):
    path = next((cache / "sfx").rglob(name + ".wav"))
    with sf.SoundFile(path) as f:
        f.seek(round((at - 0.08) * f.samplerate))
        x = f.read(round((n / rate * pitch + 0.2) * f.samplerate))[:, channel]
        x = resample_poly(x, rate, round(f.samplerate * pitch))
    peak = abs(x[: round(0.16 * rate / pitch)]).max()
    start = max(0, np.argmax(abs(x) > 0.12 * peak) - 44)
    assert len(x) >= start + n and peak > 0.001, (name, at, channel)
    return x[start : start + n] / peak


def build(key, mid, near, offsets, pitch, length):
    n = round(length * rate)
    clock = np.arange(n) / rate

    def recording(i):
        a, b = offsets[i % len(offsets)]
        body = layer(mid, a, 0, pitch, n)
        if key == "RL":
            motor, sr = sf.read(output / "RL.wav")
            motor = resample_poly(motor, rate, sr)
            body[: len(motor)] += (
                motor * np.clip((clock[: len(motor)] - 0.04) / 0.06, 0, 1) * 0.32
            )
        crack = layer(near, b, i // 2, pitch, round(0.15 * rate))
        body[: len(crack)] += (
            0.8 * crack * np.exp(-np.maximum(0, clock[: len(crack)] - 0.02) / 0.02)
        )
        return sosfilt(butter(2, 65, "high", fs=rate, output="sos"), body)

    # The Source button used pairing 3. Keep its natural decay on all takes.
    for i, pairing in enumerate((3, 1, 2 if len(offsets) == 3 else 0)):
        x = recording(pairing)
        x *= 0.8 / abs(x).max()
        path = output / f"{key}-{i + 1}.ogg"
        encode(path, x)


def ramp(t, start, end):
    return np.clip((t - start) / (end - start), 0, 1)


def band(x, lo, hi):
    return sosfiltfilt(butter(2, [lo, hi], fs=rate, btype="band", output="sos"), x)


def reflections(at, channel, pitch, n, mid):
    # Remove the muzzle transient before borrowing the natural echo.
    x = layer(mid, at, channel, pitch, n)
    return band(x, 170, 4700) * ramp(np.arange(n) / rate, 0.06, 0.145)


def rifles():
    # Shuffle 01 and 03. The final trims match the three audition takes in loudness.
    for key, near, pitch, length, amount, bass, lift, delay, echo_pitch, trims in [
        ("AR", "MG", 0.91, 1.15, 1.04, 9, 5, 0.047, 0.83, [0.897246, 0.843505, 1]),
        ("MG", "AR", 0.96, 1.53, 0.56, 8, 11, 0.058, 0.91, [0.933740, 0.859227, 1]),
    ]:
        mid, _, positions, *_ = profiles[key]
        _, close, attacks, *_ = profiles[near]
        n = round(length * rate)
        t = np.arange(n) / rate
        for i, trim in enumerate(trims):
            idx = i % 2
            base = layer(mid, positions[idx][0], 0, pitch, n)
            snap = layer(close, attacks[idx][1], i // 2, 0.96, round(0.16 * rate))
            base[: len(snap)] += (
                snap * amount * np.exp(-np.maximum(0, t[: len(snap)] - 0.02) / 0.02)
            )
            base = sosfilt(butter(2, 56, "high", fs=rate, output="sos"), base)
            tail = reflections(positions[1 - idx][0], 1, echo_pitch, n, mid)
            shift = round(delay * rate)
            tail = np.r_[np.zeros(shift), tail[:-shift]]
            rms = lambda x: np.sqrt(np.mean(x * x))
            tail *= (
                rms(base[:2205])
                * 10 ** ((lift - 22) / 20)
                / rms(tail[(t > 0.18) & (t < 0.55)])
            )
            x = base + band(base, 78, 255) * (10 ** (bass / 20) - 1) * (
                1 - ramp(t, 0.13, 0.32)
            )
            x += (
                band(base, 380, 850)
                * (10 ** (bass * 0.35 / 20) - 1)
                * (1 - ramp(t, 0.1, 0.24))
            )
            x += tail
            x *= ramp(t, 0, 0.0005) * (1 - ramp(t, length - 0.095, length))
            encode(output / f"{key}-{i + 1}.ogg", x * (0.82 * trim / abs(x).max()))
    # Shuffle 02's forward AK reflections, trimmed to start at the fade-in.
    mid, _, positions, *_ = profiles["MG"]
    for i, (at, _) in enumerate(positions):
        x = reflections(at, 0, 0.76, round(1.73 * rate), mid)[round(0.06 * rate) :]
        x *= 1 - ramp(np.arange(len(x)) / rate, 1.55, 1.67)
        encode(output / f"return-{i + 1}.ogg", x * (0.65 / abs(x).max()))


def encode(path, x):
    subprocess.run(
        [
            "ffmpeg",
            "-v",
            "error",
            "-y",
            "-f",
            "f32le",
            "-ar",
            str(rate),
            "-ac",
            "1",
            "-i",
            "-",
            "-c:a",
            "libvorbis",
            "-q:a",
            "6",
            str(path),
        ],
        input=x.astype("<f4").tobytes(),
        check=True,
    )
    y, sr = sf.read(path)
    assert sr == rate and abs(y).max() < 1 and len(y) == len(x)
    correlation = np.corrcoef(x, y)[0, 1]
    assert correlation > 0.97, (path, correlation)
    print(
        path.stem,
        "peak",
        round(abs(y).max(), 3),
        "correlation",
        round(correlation, 4),
    )


if __name__ == "__main__":
    for key, profile in profiles.items():
        if key not in ("AR", "MG"):
            build(key, *profile)
    rifles()
