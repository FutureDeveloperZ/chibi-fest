"""Read-only source manifest. Run from the worktree with the source directory argument."""
import collections, hashlib, json, struct, sys
from pathlib import Path
source = Path(sys.argv[1])
counts = collections.Counter()
seen = set()
with open('docs/inventory.jsonl','w') as out:
 for p in sorted(source.rglob('*')):
  if not p.is_file() or p.is_symlink() or {'node_modules','.git','.map-venv','__pycache__','dist','.godot'}.intersection(p.parts): continue
  with p.open('rb') as f:
   digest = hashlib.file_digest(f,'sha256').hexdigest()
   f.seek(0)
   row = dict(path=str(p.relative_to(source)),size=p.stat().st_size,sha256=digest)
   if p.suffix in ('.glb','.sdp','.gltf'):
    try:
     if p.suffix=='.sdp':
      sig,n = struct.unpack('<4sI',f.read(8))
      h=json.loads(f.read(n))
      row['clips']=list(h['clips'])
      f.seek(h['glb'][0],1)
     if p.suffix=='.gltf': data=json.load(f)
     else:
      sig,v,total,n,chunk=struct.unpack('<4sIIII',f.read(20))
      assert sig==b'glTF' and v==2
      data=json.loads(f.read(n))
     row.update({k:len(data.get(k,[])) for k in ['nodes','skins','materials','images','meshes']})
     row['animations']=[a.get('name','') for a in data.get('animations',[])]
    except Exception as e: row['error']=str(e);counts['error']+=1
   counts[p.suffix]+=1
   seen.add(digest)
   print(json.dumps(row,separators=(',',':')),file=out)
print(len(seen),counts.most_common(25),counts['error'])
