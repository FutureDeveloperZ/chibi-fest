"""Import ElevenLabs v3 Brittney (esy0r39YPLQjOczyOib8) downloads by cue."""
import csv
import json
import subprocess
from pathlib import Path

root = Path(__file__).resolve().parents[2]
cache = root / '.cache/audio'
raw = cache / 'takes'
lines = {}
with (root/'docs/audio/announcer-sheet.csv').open() as sheet:
    for row in csv.DictReader(sheet):
        key = row['cue']
        lines[key] = row['spoken_text']
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', raw/(key+'.src'),
                        '-af', 'atempo=1.17', '-ac', '1', '-ar', '24000', raw/row['filename']], check=True)
(cache/'dialogue.json').write_text(json.dumps({'announcer': lines}, indent=2)+'\n')
