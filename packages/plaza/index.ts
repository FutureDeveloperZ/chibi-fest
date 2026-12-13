import * as T from "three";
import { waterfront } from "./waterfront";
import { stage } from "./stage";
import { festival } from "./festival";

/** Adds the festival pier without changing caller-owned camera, fog or lighting. Time is in seconds. */
export function createPlaza(scene: T.Scene) {
  const plaza = new T.Group();
  plaza.name = "Lantern Pier";
  scene.add(plaza);
  let seed = 752;
  const random = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const time = { value: 0 };
  const panorama = waterfront(plaza, time);
  stage(plaza, time);
  const animate = festival(plaza, random);
  animate(0);
  return {
    update(t: number) {
      time.value = t;
      animate(t);
    },
    dispose() {
      scene.remove(plaza);
      plaza.traverse((obj) => {
        if (obj instanceof T.Mesh) {
          obj.geometry.dispose();
          obj.material.map?.dispose();
          obj.material.dispose();
          if (obj instanceof T.InstancedMesh) obj.dispose();
        }
      });
      panorama.dispose();
    },
  };
}
