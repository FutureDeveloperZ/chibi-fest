import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

const loader = new GLTFLoader();
const cache = new Map();

export async function loadGun(sourceId) {
  let entry = cache.get(sourceId);
  if (!entry) {
    entry = { users: 0, asset: loader.loadAsync("/guns/" + encodeURIComponent(sourceId) + ".glb") };
    cache.set(sourceId, entry);
  }
  entry.users++;
  let source;
  try {
    source = (await entry.asset).scene;
  } catch (error) {
    if (--entry.users === 0) cache.delete(sourceId);
    throw error;
  }
  const object = source.clone(true);
  return { object, dispose() {
    object.removeFromParent();
    if (--entry.users !== 0) return;
    cache.delete(sourceId);
    source.traverse(node => {
      if (!node.isMesh) return;
      node.geometry.dispose();
      for (const material of [].concat(node.material)) {
        material.map?.dispose();
        material.map?.source.data?.close?.();
        material.dispose();
      }
    });
  }};
}
