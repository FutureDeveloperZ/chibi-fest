"""Build the source takes from the extracted Free Firearm Sound Library.
Run from the repo root with NumPy, SciPy, SoundFile and FFmpeg installed.
"""

from pathlib import Path
import subprocess
import numpy as np
import soundfile as sf
from scipy.signal import resample_poly, butter, sosfilt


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
        assert sr == rate and abs(y).max() < 1 and len(y) == n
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
        build(key, *profile)
