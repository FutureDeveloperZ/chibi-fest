"""Copy supplied SDP1 packs, deduplicate portraits, validate channels and audit rigs."""
import hashlib
import json
import struct
import sys
from collections import Counter
from pathlib import Path

root = Path(__file__).resolve().parents[1]
source = Path(sys.argv[1]) if len(sys.argv)>1 else root.parent / 'Nikke Shooter'
dest = root / 'public/characters'
catalog = json.loads((source / 'battle-royale/data/catalog.json').read_text())
roster, audit, portraits = [], {}, {}
clips = Counter()
(dest/'portraits').mkdir(exist_ok=True,parents=True)

def inspect(data):
    sig, size = struct.unpack_from('<4sI', data)
    assert sig == b'SDP1'
    payload = size + 8
    header = json.loads(data[8:payload])
    offset, length = header['glb']
    start = payload + offset
    sig, version, file_size, json_size, section = struct.unpack_from('<4sIII4s',data,start)
    assert (sig,version,file_size,section) == (b'glTF',2,length,b'JSON')
    assert start+length <= len(data)
    gltf = json.loads(data[start+20:start+20+json_size])
    assert all('uri' not in item for key in ['buffers','images'] for item in gltf[key])
    paths = set()
    def visit(i, prefix=''):
        node = gltf['nodes'][i]
        path = prefix + '/' + node['name']
        paths.add(path)
        for child in node.get('children',[]): visit(child,path)
    for node in gltf['scenes'][gltf['scene']]['nodes']: visit(node)
    missing = [name for name in header['bones'] if not any(p.endswith('/'+name) for p in paths)]
    motions = {}
    for name, clip in header['clips'].items():
        clips[name]+=1
        frames, fps = clip['frames'],clip['fps']
        assert frames>0 and fps>0 and clip['off']+payload+clip['len']<=len(data)
        for index, kind, constant, offset in clip['channels']:
            assert 0<=index<len(header['bones']) and kind in (0,1,2)
            assert 0<=offset and (offset+(1 if constant else frames)*(4 if kind==1 else 3))*4<=clip['len']
        motions[name] = [frames,fps,len(clip['channels']),clip.get('frontYaw'),clip.get('hide',[])]
    return dict(sha256=hashlib.sha256(data).hexdigest(),bytes=len(data),bones=len(header['bones']),
                meshes=len(gltf['meshes']),textures=len(gltf['images']),missingBones=missing,
                warnings=header.get('warnings',[]), skipped=header.get('skippedParts',[]),clips=motions)

for row in catalog:
    code = row['id']
    data = (source / f'assets/nkas-chibi/{code}/{code}.sdp').read_bytes()
    audit[code] = inspect(data)
    folder = dest / code
    folder.mkdir(exist_ok=True)
    (folder / (code+'.sdp')).write_bytes(data)
    image = source / 'battle-royale/public' / row['portraitUrl'].lstrip('/')
    pixels = image.read_bytes()
    digest = hashlib.sha256(pixels).hexdigest()
    if digest not in portraits:
        portraits[digest] = image.name
        (dest / 'portraits' / image.name).write_bytes(pixels)
    roster.append(dict(id=code,name=row['name'],rarity=row['rarity'] or 'Standard',
                       portrait='/characters/portraits/'+portraits[digest]))
roster.sort(key=lambda r: r['id']!='c010_00')
(root/'packages/characters/roster.json').write_text(json.dumps(roster,ensure_ascii=False,indent=2)+'\n')
(root/'docs/characters.json').write_text(json.dumps(audit,ensure_ascii=False,separators=(',',':'))+'\n')
print(len(roster),'packs,',len(portraits),'portraits,',sum(clips.values()),'clips,',sum(len(x['missingBones']) for x in audit.values()),'unmatched bones')
print(clips.most_common(20))
