"""Copy supplied SDP1 packs, deduplicate portraits, validate channels and audit rigs."""
import hashlib
import io
import json
import struct
import argparse
import re
from urllib.parse import urlparse
from urllib.request import urlopen, Request
from collections import Counter
from pathlib import Path
from PIL import Image

root = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('source', nargs='?', default='https://nkas.einkk.moe/chibi/')
parser.add_argument('--update', action='store_true')
parser.add_argument('--check', action='store_true')
parser.add_argument('--nkas', action='store_true',
                    help='read the NKAS manifest, characters.json, packs and portraits')
args = parser.parse_args()
remote = args.source.startswith('https://') or args.source.startswith('http://')
parsed = urlparse(args.source)
nkas = args.nkas or parsed.hostname == 'nkas.einkk.moe' or parsed.path.rstrip('/').endswith('/chibi')
if remote and not (args.update or args.check):
    parser.error('Remote sources require --update or --check')
if not remote and nkas and not args.nkas:
    nkas = False

def fetch(url, limit):
    request = Request(url, headers={'User-Agent': 'ChibiFestUpdater/1.0'})
    with urlopen(request, timeout=60) as response:
        data = response.read(limit + 1)
    if len(data) > limit:
        raise ValueError('Download too large: ' + url)
    return data

def read(path, limit=16_000_000, base=None):
    if remote:
        return fetch((base or args.source).rstrip('/') + '/' + path, limit)
    return (Path(base or args.source) / path).read_bytes()

if nkas:
    if parsed.hostname == 'nkas.einkk.moe':
        api_base = 'https://nkas-l2d.pages.dev'
        pack_base = 'https://nkas-chibis.pages.dev'
        art_base = 'https://nkas.pages.dev/characters'
    else:
        api_base = pack_base = args.source.rstrip('/')
        art_base = api_base + '/characters'
    manifest = json.loads(read('manifest.json', 8_000_000, pack_base))
    names = json.loads(read('characters.json', 1_000_000, api_base))
    catalog = []
    for code, variant in manifest['variants'].items():
        if not re.fullmatch(r'c[0-9]+_[0-9]+', code):
            continue
        pack = variant.get('pack')
        if not isinstance(pack, str) or not re.fullmatch(r'packs/' + re.escape(code) + r'[.]sdp', pack):
            raise ValueError('Invalid pack path for ' + code)
        catalog.append(dict(id=code, name=names.get(code, code), rarity=None,
                            portraitUrl=None, pack=pack))
else:
    catalog = json.loads(read('battle-royale/data/catalog.json'))

def square_portrait(data, code):
    if data[:8] != b'\x89PNG\r\n\x1a\n':
        raise ValueError('Invalid PNG portrait: ' + code)
    image = Image.open(io.BytesIO(data)).convert('RGBA')
    width, height = image.size
    if height < width or width < 256:
        raise ValueError('Unexpected medium portrait dimensions: ' + code)
    # Frame the face near the top of the bust art without enlarging the source.
    top = round((height - width) / 5)
    image = image.crop((0, top, width, top + width))
    if width > 256:
        image = image.resize((256, 256), Image.LANCZOS)
    output = io.BytesIO()
    image.save(output, 'WEBP', quality=90, method=6)
    return output.getvalue()

dest = root / 'public/characters'
roster_path = root / 'packages/characters/roster.json'
audit_path = root / 'docs/characters.json'
roster, audit, portraits = [], {}, {}
clips = Counter()
if args.update or args.check:
    roster = json.loads(roster_path.read_text())
    audit = json.loads(audit_path.read_text())
    installed = {row['id'] for row in roster}
    catalog = [row for row in catalog if row['id'] not in installed]
if any(not re.fullmatch(r'c[0-9]+_[0-9]+', row['id']) for row in catalog):
    raise ValueError('Invalid character ID')
if len({row['id'] for row in catalog}) != len(catalog):
    raise ValueError('Duplicate character ID')
print(len(catalog), 'candidate packs')
for row in catalog:
    print(row['id'], row['name'])
if args.check or not catalog:
    raise SystemExit(0)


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

# Validate the complete batch before publishing any new files.
pending = {}
if args.update:
    for image in (dest / 'portraits').glob('*.webp'):
        portraits[hashlib.sha256(image.read_bytes()).hexdigest()] = image.name
for row in catalog:
    code = row['id']
    if nkas:
        data = read(row['pack'], 16_000_000, pack_base)
    else:
        data = read(f'assets/nkas-chibi/{code}/{code}.sdp')
    audit[code] = inspect(data)
    pending[dest / code / (code+'.sdp')] = data
    if nkas:
        pixels = square_portrait(read(f'mi_{code}_s.png', 8_000_000, art_base), code)
    else:
        path = row['portraitUrl'].lstrip('/')
        if not re.fullmatch(r'portraits/[A-Za-z0-9_-]+[.]webp', path):
            raise ValueError('Invalid portrait path: ' + path)
        pixels = read('battle-royale/public/' + path, 2_000_000)
        if pixels[:4] != b'RIFF' or pixels[8:12] != b'WEBP':
            raise ValueError('Invalid WebP: ' + path)
    digest = hashlib.sha256(pixels).hexdigest()
    if digest not in portraits:
        name = digest + '.webp' if (args.update or nkas) else Path(path).name
        portraits[digest] = name
        pending[dest / 'portraits' / name] = pixels
    roster.append(dict(id=code,name=row['name'],rarity=row.get('rarity') or 'Standard',
                       portrait='/characters/portraits/'+portraits[digest]))
for path, data in pending.items():
    path.parent.mkdir(exist_ok=True, parents=True)
    path.write_bytes(data)
roster.sort(key=lambda r: r['id']!='c010_00')
audit_path.write_text(json.dumps(audit,ensure_ascii=False,separators=(',',':'))+'\n')
roster_path.write_text(json.dumps(roster,ensure_ascii=False,indent=2)+'\n')
print(len(roster), 'total characters')
