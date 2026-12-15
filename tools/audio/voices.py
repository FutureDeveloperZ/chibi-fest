"""Original English voice directions, blend weights, delivery rates and dialogue.
The cast is synthetic. Each role uses a blend of stock speaker embeddings."""
from pathlib import Path
import hashlib
import json
import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro
from onnxruntime import InferenceSession, SessionOptions

root = Path(__file__).resolve().parents[2]
cache = root / '.cache/audio'
raw = cache / 'takes'
# Each list has a first round, three ordinary rounds, one fifth-round warning,
# three all-clear lines and two versions of every shared drop.
ids = ['first','wave','wave2','wave3','alert','clear','clear2','clear3',
       'ammo','ammo2','double','double2','purge','purge2','repair','repair2']
roles = {
    'lead': ('af_kore', 'af_heart', .72, 1.055, [
        "Squad ready! Here they come!",
        "Contact! Another wave!",
        "Commander, we've got company.",
        "New wave. Hold the line!",
        "Heads up, Commander. Big wave incoming!",
        "Area secure.",
        "All clear. Catch your breath.",
        "That's the last of them.",
        "Max ammo!",
        "Squad fully resupplied.",
        "Double points!",
        "Double points. Make them count!",
        "Purge mode activated!",
        "Purge is online.",
        "Barricades restored.",
        "All windows secured.",
    ]),
    'spark': ('af_bella','af_sky',.72,1.105, [
        "It's showtime, Commander!",
        "Heads up! More of them!",
        "Incoming! Let's go!",
        "Here comes another wave!",
        "Whoa! That's a big wave!",
        "And that's a wrap!",
        "Wave clear!",
        "Did you see that, Commander?",
        "Max ammo!",
        "Full ammo! Yes!",
        "Double points!",
        "Twice the points!",
        "Purge time!",
        "Purge activated!",
        "Barricades fixed!",
        "Boards are back up!",
    ]),
    'scout': ('af_nova','af_jessica',.66,1.01, [
        "There goes our quiet night.",
        "Oh, great. More of them!",
        "Incoming, Commander!",
        "Another wave? Seriously?",
        "That's a whole crowd! Get ready!",
        "Finally! Time for a soda.",
        "All clear. For now.",
        "Wave cleared!",
        "Max ammo!",
        "Nice! More ammo!",
        "Oh, double points!",
        "Twice the points? I'll take it!",
        "Purge is on!",
        "Purge time!",
        "Windows patched!",
        "Barricades are back!",
    ]),
    'support': ('af_heart','af_sarah',.76,1.075, [
        "Stay close, Commander!",
        "New wave, dead ahead!",
        "They're coming!",
        "Everyone together! Incoming!",
        "Commander! A big wave is closing in!",
        "We did it!",
        "Wave clear. Everyone okay?",
        "We're safe for now.",
        "Max ammo!",
        "Ammo for everyone!",
        "Double points!",
        "We're earning double!",
        "Purge activated!",
        "Purge is ready!",
        "The barriers are up!",
        "All fixed, Commander!",
    ]),
    'watch': ('bf_emma','bf_isabella',.8,1.06, [
        "Visual contact. Stand by.",
        "Movement. New wave inbound.",
        "Contact at the perimeter.",
        "Another wave approaching.",
        "Multiple contacts. Heavy wave inbound!",
        "Sector clear.",
        "No movement. All clear.",
        "Wave neutralized.",
        "Max ammo.",
        "Ammunition restored.",
        "Double points active.",
        "Double points confirmed.",
        "Purge protocol active.",
        "Purge is live.",
        "Perimeter restored.",
        "All barricades secure.",
    ]),
    'relay': ('af_sky','af_heart',.68,1.035, [
        "Commander? I'm picking up movement!",
        "Another wave!",
        "Incoming! Can you hear me?",
        "They're getting closer!",
        "So many signals! Big wave incoming!",
        "The signal's clear!",
        "That's everyone. We made it!",
        "Wave clear!",
        "Max ammo!",
        "Ammo restored!",
        "Double points!",
        "We're getting double points!",
        "Purge active!",
        "Purge online!",
        "Barricades repaired!",
        "Windows secure!",
    ]),
}

def generate():
    raw.mkdir(parents=True,exist_ok=True)
    options = SessionOptions()
    options.intra_op_num_threads = 4
    session = InferenceSession(str(cache/'kokoro-v1.0.onnx'), options, providers=['CPUExecutionProvider'])
    synth = Kokoro.from_session(session, str(cache/'voices-v1.0.bin'))
    lines = {}
    for role, (a,b,weight,rate,script) in roles.items():
        voice = synth.get_voice_style(a)*weight+synth.get_voice_style(b)*(1-weight)
        lines[role] = dict(zip(ids,script,strict=True))
        for key, text in lines[role].items():
            name = role+'-'+key
            digest = hashlib.sha256(repr((a,b,weight,rate,text)).encode()).hexdigest()
            stamp = raw / (name+'.sha')
            file = raw / (name+'.wav')
            if file.exists() and stamp.exists() and stamp.read_text()==digest:
                continue
            y, sr = synth.create(text, voice=voice, speed=rate, lang='en-gb' if a.startswith('b') else 'en-us',
                                 sentence_pause=.115,clause_pause=.06)
            assert 0.37 < len(y)/sr < 4 and np.isfinite(y).all() and abs(y).max()>.05, name
            sf.write(file,y,sr,subtype='FLOAT')
            stamp.write_text(digest)
            print(name,round(len(y)/sr,2),text,flush=True)
    (cache/'dialogue.json').write_text(json.dumps(lines,indent=2)+'\n')

if __name__=='__main__':
    generate()
