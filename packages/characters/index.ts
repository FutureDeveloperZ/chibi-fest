import {
  AnimationAction,
  AnimationMixer,
  Box3,
  Group,
  LoopOnce,
  Mesh,
} from "three";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { readPack, releaseSkeleton } from "./pack";
export { default as roster } from "./roster.json";
import roster from "./roster.json";

const ids = new Set(roster.map((item) => item.id));
export function packUrl(id: string) {
  if (!ids.has(id)) throw Error("Unknown character: " + id);
  return "/characters/" + id + "/" + id + ".sdp";
}

type Source = Awaited<ReturnType<typeof readPack>>;
const sources = new Map<string, { data: Promise<Source>; users: number }>();

function instantiate(source: Source, release: () => void) {
  const root = new Group();
  const rig = clone(source.scene);
  root.add(rig);
  const mixer = new AnimationMixer(rig);
  const idle =
    source.motion("idle") ??
    source.motion("talk_idle") ??
    source.motion("cover_idle");
  if (!idle) throw Error("Character has no idle animation");
  const fallback: Record<string, string> = {
    death: "stun",
    shot: "cover_shot",
    talk_1: "talk_2",
    talk_2: "talk_1",
  };
  let action: AnimationAction | undefined;
  let target = 0;
  let disposed = false;
  function play(name: string) {
    if (disposed) return;
    const motion = source.motion(name) ?? source.motion(fallback[name]) ?? idle;

    if (!motion) return;
    if (action?.getClip() === motion.clip) return;
    const next = mixer.clipAction(motion.clip).reset();
    if (name === "death" && motion !== idle) {
      next.setLoop(LoopOnce, 1);
      next.clampWhenFinished = true;
    }
    target = Math.PI + motion.yaw;
    if (action) next.crossFadeFrom(action, 0.16, false);
    else rig.rotation.y = target;
    action = next.play();
    rig.traverse((node) => {
      if (node instanceof Mesh)
        node.visible = !motion.hidden.has(node.userData.role) &&
          !((name.startsWith("talk") || name === "portrait") && /weapon|sword|shield|bullet/i.test(node.userData.role ?? node.name));
    });
  }
  play("idle");
  mixer.update(0);
  rig.updateMatrixWorld(true);
  const bounds = new Box3();
  rig.traverseVisible((node) => {
    if (node instanceof Mesh) bounds.expandByObject(node, true);
  });
  const height = bounds.max.y - bounds.min.y;
  if (!(height > 0)) throw Error("Invalid character bounds");
  const scale = 2 / height;
  rig.scale.setScalar(scale);
  rig.position.y = -bounds.min.y * scale;
  rig.updateMatrixWorld(true);
  return {
    root,
    play,
    clips: source.clips,
    update(dt: number) {
      if (disposed) return;
      const delta = target - rig.rotation.y;
      rig.rotation.y +=
        Math.atan2(Math.sin(delta), Math.cos(delta)) * (1 - Math.exp(-22 * dt));
      mixer.update(dt);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      root.removeFromParent();
      mixer.stopAllAction();
      mixer.uncacheRoot(rig);
      releaseSkeleton(rig);
      root.clear();
      release();
    },
  };
}

/** A two-unit-tall actor looking down +Z. Dispose when removed, including stale loads. */
export async function loadCharacter(id: string) {
  const entry = sources.get(id) ?? { data: readPack(packUrl(id)), users: 0 };
  sources.set(id, entry);
  entry.users++;
  let source: Source | undefined;
  function release() {
    if (--entry.users === 0) {
      sources.delete(id);
      source?.dispose();
    }
  }
  try {
    source = await entry.data;
    return instantiate(source, release);
  } catch (error) {
    release();
    throw error;
  }
}
export type Character = Awaited<ReturnType<typeof loadCharacter>>;
