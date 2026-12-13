"""Last Flight • original Airfield nocturne. Rebuild with Python, NumPy, SciPy and FFmpeg.

75 BPM, 24 four-beat bars, D minor with a Phrygian second. No samples.
Events and reverb wrap into the beginning. Keep 400 ms of matching material on
both ends for the Web Audio loop, clear of the codec's start and end padding.
"""
from pathlib import Path
import subprocess
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve

rate = 32000
beat = .8
frames = round(rate * beat * 96)
mix = np.zeros((2, frames))
room = np.zeros_like(mix)
rng = np.random.default_rng(71)
tau = np.pi * 2


def clock(seconds):
    return np.arange(round(rate * seconds)) / rate


def frequency(midi):
    return 440 * 2 ** ((midi - 69) / 12)


def band(y, low, high):
    return sosfilt(butter(2, [low, high], btype='bandpass', fs=rate, output='sos'), y)


def air(t, low, high):
    y = band(rng.normal(size=len(t)), low, high)
    return y / y.std()


def place(start, y, pan=0., wet=.25):
    offset = round(start * beat * rate) % frames
    # Always fade extreme ends to zero, including the reversed bell tails.
    y = y.copy()
    y[:64] *= np.linspace(0, 1, 64)
    y[-640:] *= np.linspace(1, 0, 640)
    for ch, level in enumerate(np.sqrt([1-pan, 1+pan])):
        dry = level * y
        n = min(len(y), frames-offset)
        for bus, gain in [(mix, 1), (room, wet)]:
            bus[ch, offset:offset+n] += dry[:n] * gain
            if n < len(y):
                bus[ch, :len(y)-n] += dry[n:] * gain


def bow(start, midi, beats, gain, pan, choir=False):
    """Uneven ensemble bowing with slow glissandi, or quiet open-vowel harmonics."""
    t = clock(beats * beat)
    contour = np.sin(np.pi * t / t[-1]) ** .78
    phase = rng.uniform(0, tau)
    vibrato = np.sin(tau * 4.7 * t + phase) * .017
    drift = np.sin(t * 1.9 + phase) * .4
    f = frequency(midi)
    y = np.zeros_like(t)
    for unison in [-.004, .003]:
        base = tau*f*(1 + unison)*t + vibrato + drift + rng.uniform(0, tau)
        for h in range(1, 14):
            weight = 1 / h ** 1.3
            if choir:
                weight = weight*.62 + .34*np.exp(-((h*f-640)/144)**2) + .13*np.exp(-((h*f-1180)/180)**2)
            y += weight*np.sin(h*base + rng.uniform(0,tau))
    y += air(t, 420, 2400) * .049
    place(start, y * contour * gain, pan, .7 if choir else .29)


def bell(start, midi, gain, pan, backwards=False):
    t = clock(4.8)
    y = np.zeros_like(t)
    for ratio, strength, decay in [(1,1,.97), (1.005,.53,.87), (2.014,.28,.48), (2.76,.19,.31), (5.42,.09,.17)]:
        y += strength*np.sin(tau*frequency(midi)*ratio*t)*np.exp(-t/decay)
    y += .12*air(t,1800,3500)*np.exp(-t*89)
    y *= gain * (1-np.exp(-t*170))
    if backwards:
        place(start-6, y[::-1], -pan, .78)
    else:
        place(start, y, pan, .58)
        place(start+.75, y*.24, -pan, .35)
        place(start+1.5, y*.13, pan, .21)


def drum(start, weight, pitch):
    t = clock(1.9)
    phase = tau*(pitch*t + 1.6*(1-np.exp(-t*37)))
    y = np.sin(phase)*np.exp(-t*5.2) + .36*np.sin(phase*1.99)*np.exp(-t*10)
    y += .15*air(t, 105, 680)*np.exp(-t*28)
    place(start, weight*y, 0, .13)


def pulse(start, midi, weight, pan):
    t = clock(.59)
    p = tau*frequency(midi)*t + .17*np.sin(23*t)
    y = sum(np.sin(p*i)/i for i in range(1, 10))
    y += .13 * air(t, 700, 2300)
    place(start, weight*y*(1-np.exp(-t*48))*np.exp(-t*7.2), pan, .27)


# Six phrases. Two pairs of low strings overlap through the bar lines.
bass = [38, 38, 34, 33, 38, 39, 34, 33, 38, 34, 39, 33]
upper = [(57,65), (58,64), (53,62), (52,61), (57,65), (55,63),
         (58,65), (52,61), (57,62), (53,62), (55,63), (52,61)]
for i, root in enumerate(bass):
    start = i * 8
    bow(start-1.8, root, 11.7, .145, -.14)
    bow(start-1.3, root+7, 10.4, .048, .16)
    for n, note in enumerate(upper[i]):
        bow(start-1+n, note, 9.4, .049 if i<4 else .061, [-.54,.51][n], True)
    # A slow breath of hangar wind.
    t = clock(9)
    place(start-2, air(t,180,830)*np.sin(np.pi*t/9)**2*.018, rng.uniform(-.7,.7), .66)
    for j in (0, 2, 4, 6):
        if i in (3, 7, 11) and j==6:
            continue
        drum(start+j, .37 if j==0 else .224, 48)
        drum(start+j+.32, .13, 65)
    if 2 <= i <= 10:
        pattern = [0,1.5,3,3.5,4,5.5,7] if i<6 else [0,.5,1.5,2,3,3.5,4,4.5,5.5,6,7,7.5]
        for n, tick in enumerate(pattern):
            degree = [12,19,12,13,12,19,12,12][n%8]
            pulse(start+tick, root+degree, .126 if tick%2==0 else .083, (-1)**n*.33)

# A broken call-and-response between a music box and its reversed echo.
for bar, notes in [
    (0, [(0,74),(1.5,75),(3,69),(5.75,62)]),
    (2, [(0,77),(2,76),(3.5,74),(6,73)]),
    (5, [(0,74),(1.5,75),(3,69)]),
    (7, [(0,69),(1,70),(1.75,73),(3,76)]),
    (8, [(0,86),(1.5,87),(3,81),(5,77)]),
    (11,[(0,79),(3,75),(5.5,74)]),
    (13,[(0,77),(1.5,76),(2,74),(4.5,70)]),
    (16,[(0,74),(1.5,75),(3,69),(4.5,74),(6,81)]),
    (18,[(0,82),(2,77),(3.5,76),(6,74)]),
    (20,[(0,79),(2,75),(5.5,70)]),
    (22,[(0,69),(1.5,70),(3,73)]),
]:
    for j,(offset,note) in enumerate(notes):
        pan = .41*(-1)**(bar+j)
        level = .117 if note<81 else .074
        bell(4*bar+offset, note, level if j==0 else level*.73, pan)
    bell(4*bar, notes[0][1], .053, .33, True)

# Rising steel, then a resonating impact at each change of texture.
for end in [0,16,32,48,64,80]:
    t=clock(4.8)
    y=air(t,310,1700)*.048
    for mult in [1,1.013,1.48]:
        y += .034*np.sin(tau*mult*(212*t+7*t*t))
    place(end-6, y*(t/t[-1])**3, -.38, .87)
    drum(end, .41, 40)
    t=clock(4)
    place(end, .12*air(t,65,960)*np.exp(-t*2.9), .13, .45)

# Decorrelated, damped concrete-hall tails. Fold the convolution over the seam.
for ch in range(2):
    t=clock(4.8)
    ir=np.exp(-1.55*t)*band(rng.normal(size=len(t)), 155, 4750)
    ir[:round(rate*.039)]=0
    ir /= np.linalg.norm(ir)
    echo=fftconvolve(room[ch], ir)
    mix[ch] += echo[:frames]
    mix[ch,:len(echo)-frames] += echo[frames:]
    filtered=band(np.tile(mix[ch],2),31,9800)
    mix[ch] = filtered[-frames:]
mix = .88*np.tanh(mix*1.08)
margin=round(rate*.4)
data=np.concatenate((mix[:,-margin:],mix,mix[:,:margin]),axis=1)
subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(rate),'-ac','2','-i','-',
                '-codec:a','libmp3lame','-b:a','128k','-metadata','title=Last Flight',
                '-metadata','artist=Chibi Fest',str(Path(__file__).with_suffix('.mp3'))],
               input=data.T.astype('<f4').tobytes(),check=True)
