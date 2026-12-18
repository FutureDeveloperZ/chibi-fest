"""Render original Zombies cues and radio takes into seekable, gapless MP3 banks.
Requires NumPy, SciPy, SoundFile and FFmpeg. No sample library or network calls.
"""
import json
from pathlib import Path
import subprocess
import numpy as np
import soundfile as sf
from scipy.signal import butter, sosfilt, resample_poly, fftconvolve, chirp

root = Path(__file__).resolve().parents[2]
cache = root / '.cache/audio'
output = root / 'packages/audio/clips'
output.mkdir(parents=True, exist_ok=True)
sr = 32000
rng = np.random.default_rng(4291)
tau = np.pi * 2
cues = {}


def samples(seconds):
    return round(sr * seconds)


def clock(seconds):
    return np.arange(samples(seconds)) / sr


def band(y, lo, hi):
    return sosfilt(butter(2, [lo, hi], btype='bandpass', fs=sr, output='sos'), y)


def rms(y):
    return np.sqrt(np.mean(y*y)) + 1e-10


def noise(t, lo, hi):
    y = band(rng.normal(size=len(t)), lo, hi)
    return y / rms(y)


def fade(y, attack=.003, release=.04):
    y = y.copy()
    y[:samples(attack)] *= np.linspace(0, 1, samples(attack))
    y[-samples(release):] *= np.linspace(1, 0, samples(release))
    return y


def tone(hz, length, decay=4, detune=0):
    t = clock(length)
    return np.sin(tau * hz * (t + .5 * detune * t**2)) * np.exp(-t * decay)


def bell(hz, length, decay=4):
    # Inharmonic upper partials ring briefly after the strike.
    return sum(g * tone(hz*k, length, decay*d, w) for k,g,d,w in
               [(1,.9,1,-.004),(1.004,.42,1.2,-.01),(2.68,.27,2,.002),(4.1,.14,3.5,-.02)])


def sweep(low, high, length, reverse=False):
    t = clock(length)
    return chirp(t, low, length, high, method='logarithmic') * ((t/length)**2 if reverse else np.exp(-t/length*4))


def hiss(length, lo=1400, hi=9300, attack=False):
    t = clock(length)
    return noise(t,lo,hi) * ((t/length)**2.4 if attack else np.exp(-t/length*6))


def pack(bank, clips):
    channels = 2 if bank == 'effects' else 1
    rate = 160 if channels == 2 else 80
    # Silence on both sides protects adjacent cues from the MP3 filter bank.
    gap = np.zeros((samples(.112), channels))
    parts, cursor = [gap], len(gap)
    cues[bank] = {}
    for name, clip in clips.items():
        audio = clip.reshape(-1,channels)
        assert 0.34 < len(audio)/sr < 4.2 and np.isfinite(audio).all() and .08 < abs(audio).max() < .96, (bank,name)
        cues[bank][name] = [round(cursor/sr,5),round(len(audio)/sr,5)]
        parts.extend([audio,gap])
        cursor += len(audio)+len(gap)
    data = np.concatenate(parts)
    destination = output/(bank+'.mp3')
    subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(sr),'-ac',str(channels),'-i','-',
                    '-c:a','libmp3lame','-b:a',str(rate)+'k',str(destination)],input=data.astype('<f4').tobytes(),check=True)
    check,rate=sf.read(destination)
    assert rate==sr and abs(len(check)-len(data))<=1 and abs(check).max()<1
    print(bank,len(clips),'clips',round(cursor/sr,2),'seconds',round(destination.stat().st_size/1024),'KiB peak',round(abs(check).max(),3))


def voice_mix(y):
    y = resample_poly(y,4,3)
    active = np.flatnonzero(abs(y)>.035*abs(y).max())
    y = y[max(0,active[0]-samples(.03)):active[-1]+samples(.058)]
    y = fade(band(y,85,12600), release=.022)
    # Time-preserving lower double under the natural performance.
    result = subprocess.run(['ffmpeg','-v','error','-f','f32le','-ar',str(sr),
        '-ac','1','-i','-', '-af','rubberband=pitch=0.7937', '-f','f32le','-'],
        input=y.astype('<f4').tobytes(),capture_output=True,check=True)
    low = np.frombuffer(result.stdout,dtype='<f4')
    t = clock(.68)
    hall = band(np.random.default_rng(82).normal(size=len(t)),180,4700)*np.exp(-9*t)
    wet = fftconvolve(y,hall/np.linalg.norm(hall))
    out = np.pad(y,(0,samples(.7)))
    for delay, src, level in [(.025,low,.14),(.02,wet,.15),(.145,y,.075)]:
        start = samples(delay)
        out[start:start+len(src)] += level*src
    return .57*fade(np.tanh(.31*out/rms(y)),release=.16)


def radio():
    lines = json.loads((cache/'dialogue.json').read_text())
    for role, script in lines.items():
        clips = {}
        for key in script:
            audio, rate = sf.read(cache/'takes'/(role+'-'+key+'.wav'))
            assert rate==24000 and audio.ndim==1
            clips[key]=voice_mix(audio)
        pack(role, clips)


class Bus:
    def __init__(self,length):
        self.mix=np.zeros((samples(length),2))

    def add(self,start,src,level,pan=0):
        src=fade(src,.0008,min(.055,len(src)/sr*.2))
        i=samples(start)
        end=min(i+len(src),len(self.mix))
        self.mix[i:end] += (src[:end-i]*level)[:,None] * np.sqrt([1-pan,1+pan])

    def finish(self,volume=.13,room=.12):
        # Short, decorrelated stereo early reflections and a diffuse tail.
        for ch in (0,1):
            t=clock(.66)
            ir=noise(t,260,5400)*np.exp(-t*8.8)
            ir[:samples(.018)]=0
            ir/=np.sqrt(ir@ir)
            dry=self.mix[:,ch]
            dry+=room*fftconvolve(dry,ir)[:len(dry)]
        env=np.maximum(abs(self.mix[:,0]),abs(self.mix[:,1]))
        value=rms(self.mix[env>np.max(env)*.025])
        mixed = .79 * np.tanh(self.mix * (volume/value))
        mixed[-samples(.08):] *= np.linspace(1,0,samples(.08))[:,None]
        return mixed


def effects():
    fx={}
    # A spring latch, two hollow case knocks, loose metal and a rising reward chord.
    b=Bus(1.14)
    for at,hz,g,pan in [(0,138,.82,-.22),(.084,490,.52,.3),(.172,189,.93,.11),(.245,744,.24,-.35)]:
        b.add(at,hiss(.116,450,9350),.21*g,pan)
        b.add(at,bell(hz,.25,31),g,pan)
    for i,f in enumerate([587.33,880,1174.66]):
        b.add(.178+.06*i,bell(f,.78,6),.18-i*.035,i*.35-.35)
    fx['ammo']=b.finish(.164)
    # The double pickup answers itself on the opposite channel.
    b=Bus(1.29)
    for i,at in enumerate([0,.168]):
        pan=.48*(2*i-1)
        b.add(at,hiss(.13),.19,pan)
        b.add(at,bell([880,1318.51][i],1,5),.56,pan)
        b.add(at,sweep(333,105,.33),.61)
        for j in range(3):
            b.add(at+.13+.075*j,tone(1760*2**(j/12),.29,11),.095,-pan)
    fx['double']=b.finish(.133,.28)
    # A compressed air intake, low impact and dissonant descending pulse.
    b=Bus(1.65)
    b.add(0,hiss(.19,380,5600,True),.19)
    b.add(.16,sweep(241,39,1.13),.93)
    b.add(.168,hiss(.81,87,1500),.36)
    for s in (-1,1):
        b.add(.169,tone(294+s*1.7,1.41,2.5,-.31),.27,s*.71)
        b.add(.164,bell(311.12,1.27,4),.16,s*.3)
    fx['purge']=b.finish(.18,.23)
    # Wooden impacts and a resonant locking pin.
    b=Bus(1.19)
    for j,(at,f) in enumerate([(0,285),(.114,245),(.31,440)]):
        pan=(j-1)*.38
        b.add(at,hiss(.255,100,2100),.32,pan)
        b.add(at,bell(f,.24,28),.58,pan)
        b.add(at+.019,hiss(.125,2000,9500),.07,pan)
    b.add(.318,bell(880,.84,5.2),.25)
    fx['repair']=b.finish(.159)
    # D minor fragments share the pitch center of Last Flight. The every-fifth
    # warning adds another strike and a gliding low choir.
    for alert in (False,True):
        b=Bus(3.38 if alert else 2.65)
        for at in ([0,.56] if alert else [0]):
            b.add(at,hiss(.31,240,4800,True),.086)
            b.add(at,bell(293.66,.31,9)[::-1],.38)
            b.add(at+.294,sweep(152,40,1.7),.83)
            b.add(at+.3,hiss(1.02,65,1100),.185)
            b.add(at+.31,bell(146.83,2.1,2.58),.38)
        for i,hz in enumerate([73.42,110,155.56,220,233.08,293.66]):
            t=clock(2.82 if alert else 2.16)
            y=np.sin(tau*hz*t*(1+(.018 if alert else .006)*np.sin(3*t+i*.42)))
            swell=(1-np.exp(-28*t))*np.exp(-1.79*t)
            b.add(.32,y*swell,.245-i*.027,.66*(2*(i%2)-1))
        b.add(.304,hiss(1.23),.042)
        fx['alert' if alert else 'wave']=b.finish(.15 if alert else .138,.31)
    b=Bus(2.26)
    for i,f in enumerate([220,329.63,440,587.33]):
        b.add(.137*i,bell(f,1.72,2.67),.31-.039*i,-.45+.31*i)
    b.add(.006,sweep(128,53,.94),.39)
    b.add(.392,hiss(1.21,1134,7290),.041)
    fx['clear']=b.finish(.115,.29)
    # The theater and the other Zombies maps share local station feedback.
    for key,notes in [('perk',[440,554,659,880]),('box',[392,622,554,784]),('upgrade',[220,440,554,659,880])]:
        b=Bus(1.52)
        b.add(0,hiss(.18,520,8470),.23)
        b.add(.012,sweep(305,79,.27),.31)
        for i,f in enumerate(notes):
            b.add(.053+i*.086,bell(f,1,5.5),.25+.017*i,.48*np.sin(i*2))
        fx[key]=b.finish(.127,.19)
    for key,start,end in [('power',70,220),('link',220,880),('teleport',980,81)]:
        b=Bus(1.72)
        for side in (-1,1):
            b.add(0,sweep(start,end+3*side,.44,True),.39,side*.66)
            b.add(.43,bell(end+side,1.24,3.65),.31,side*.55)
        b.add(.427,sweep(224,56,.68),.58)
        b.add(.429,hiss(1,240,6500),.15)
        fx[key]=b.finish(.148,.3)
    pack('effects',fx)


if __name__=='__main__':
    radio()
    cues["effects"] = json.loads((output/"cues.json").read_text())["effects"]
    (output/'cues.json').write_text(json.dumps(cues,indent=2)+'\n')
