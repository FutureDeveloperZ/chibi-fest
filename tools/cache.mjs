import {readdirSync,readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
const files=['/','/index.html',...readdirSync('dist/assets').map(f=>'/assets/'+f),...readdirSync('dist/plaza').map(f=>'/plaza/'+f),'/modes.webp',...readdirSync('dist/viewmodel').map(f=>'/viewmodel/'+f),...readdirSync('dist/environment').map(f=>'/environment/'+f),...[10,11,12,13,20,22].map(n=>'/characters/c0'+n+'_00/c0'+n+'_00.sdp'),...[10,11,12,13,20,22].map(n=>'/characters/portraits/'+n+'.webp')]
const version=createHash('sha256')
for(const f of files.slice(1))version.update(readFileSync('dist'+f))
writeFileSync('dist/sw.js',`const name='fest-${version.digest('hex').slice(0,14)}'
// Let open matches finish on the asset set that their JS expects.
self.oninstall=e=>e.waitUntil(caches.open(name).then(c=>c.addAll(${JSON.stringify(files)}.map(path=>new Request(path,{cache:'reload'})))))
self.onactivate=e=>e.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith('fest-')&&k!==name)await caches.delete(k)})())
self.onfetch=e=>{
 const url=new URL(e.request.url)
 if(url.origin!==location.origin||e.request.method!=='GET'||url.pathname.startsWith('/api/'))return
 e.respondWith((async()=>{
 const c=await caches.open(name),key=e.request.mode==='navigate'?'/':e.request
 const found=await c.match(key,{ignoreVary:true})
 if(found)return found
 const r=await fetch(e.request)
 if(r.ok&&(url.pathname.startsWith('/characters/')||url.pathname.startsWith('/environment/')))await c.put(key,r.clone()).catch(()=>{})
 return r
 })())
}`)
