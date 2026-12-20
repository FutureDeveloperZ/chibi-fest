import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import type { Weapon } from "../simulation/types";
import { artwork } from "../viewmodel";
import type { Character } from "./index";

export interface WeaponPlacement {
  /** Character-normalized scale (character height = 2.0 in actor.root space). */
  scale: number;
  /** Grip point in normalized viewmodel GLB local space (-Z muzzle, +Y up). */
  grip: readonly [number, number, number];
}

/**
 * Character-normalized scale and grip coordinates for the viewmodel GLBs
 * (each GLB spans Z in [-0.5, +0.5] with muzzle at -Z and top at +Y).
 * Anchoring `grip` directly to Bip001 R Hand guarantees the weapon sits in the
 * character's hand across all 396 humanoid outfits regardless of rig scale or
 * parked/unsuitable Prop1 sockets.
 */
export const WEAPON_PLACEMENTS: Record<Weapon, WeaponPlacement> = {
  HG: { scale: 0.55, grip: [0, -0.12, 0.27] },
  AR: { scale: 0.98, grip: [0, -0.07, 0.22] },
  SG: { scale: 1.08, grip: [0, -0.08, 0.18] },
  RL: { scale: 1.24, grip: [0, -0.09, 0.2] },
  SR: { scale: 1.28, grip: [0, -0.07, 0.22] },
  SMG: { scale: 0.72, grip: [0, -0.07, 0.22] },
  MG: { scale: 1.38, grip: [0, -0.04, 0.18] },
};

const NORMAL_TINT = 0xffffff;
const UPGRADED_TINT = 0xf698ff;

export type WeaponLoader = (weapon: Weapon) => Promise<T.Group>;

function disposeSourceScene(root: T.Object3D) {
  const textures = new Set<T.Texture>();
  root.traverse((node) => {
    if (!(node instanceof T.Mesh)) return;
    node.geometry.dispose();
    for (const mat of [node.material].flat()) {
      for (const value of Object.values(mat)) {
        if (value instanceof T.Texture) textures.add(value);
      }
      mat.dispose();
    }
  });
  for (const tex of textures) {
    tex.dispose();
    const img = tex.image as { close?: () => void } | undefined;
    img?.close?.();
  }
}

interface CacheEntry {
  data: Promise<T.Group>;
  scene?: T.Group;
  users: number;
  lastUsed: number;
  disposed: boolean;
}

export interface AcquiredWeapon {
  scene: T.Group;
  release: () => void;
}

export interface WeaponPropCacheOptions {
  loadFn?: WeaponLoader;
  /** Keep up to N recently released weapon templates warm until cache.dispose(). Default 0. */
  maxRetained?: number;
}

/** Reference-counted cache of weapon GLB source scenes. Never mutates shared assets. */
export class WeaponPropCache {
  private entries = new Map<Weapon, CacheEntry>();
  private gltf?: GLTFLoader;
  private readonly loadFn?: WeaponLoader;
  private readonly maxRetained: number;
  private clock = 0;
  private disposed = false;

  constructor(options?: WeaponLoader | WeaponPropCacheOptions) {
    if (typeof options === "function") {
      this.loadFn = options;
      this.maxRetained = 0;
    } else {
      this.loadFn = options?.loadFn;
      this.maxRetained = Math.max(0, options?.maxRetained ?? 0);
    }
  }

  private loadWeapon(weapon: Weapon): Promise<T.Group> {
    if (this.loadFn) return this.loadFn(weapon);
    this.gltf ??= new GLTFLoader();
    return this.gltf
      .loadAsync("/viewmodel/" + artwork[weapon] + ".glb")
      .then((res) => res.scene);
  }

  /** Synchronously acquire if already loaded, otherwise return null. */
  acquireSync(weapon: Weapon): AcquiredWeapon | null {
    if (this.disposed) return null;
    const entry = this.entries.get(weapon);
    if (!entry?.scene) return null;
    entry.users++;
    entry.lastUsed = ++this.clock;
    let released = false;
    return {
      scene: entry.scene,
      release: () => {
        if (released) return;
        released = true;
        this.releaseEntry(weapon, entry);
      },
    };
  }

  async acquire(weapon: Weapon): Promise<AcquiredWeapon> {
    if (this.disposed) throw Error("WeaponPropCache disposed");
    const sync = this.acquireSync(weapon);
    if (sync) return sync;

    let entry = this.entries.get(weapon);
    if (!entry) {
      const created: CacheEntry = {
        data: this.loadWeapon(weapon).then((scene) => {
          if (this.disposed || created.disposed) {
            disposeSourceScene(scene);
            throw Error("WeaponPropCache disposed");
          }
          created.scene = scene;
          return scene;
        }),
        users: 0,
        lastUsed: ++this.clock,
        disposed: false,
      };
      entry = created;
      this.entries.set(weapon, entry);
    }
    entry.users++;
    entry.lastUsed = ++this.clock;
    let released = false;
    const release = () => {
      if (released) return;
      released = true;
      this.releaseEntry(weapon, entry!);
    };
    try {
      const scene = await entry.data;
      return { scene, release };
    } catch (err) {
      release();
      throw err;
    }
  }

  private evictEntry(weapon: Weapon, entry: CacheEntry) {
    entry.disposed = true;
    if (this.entries.get(weapon) === entry) this.entries.delete(weapon);
    if (entry.scene) {
      disposeSourceScene(entry.scene);
      entry.scene = undefined;
    }
  }

  private trimRetained() {
    if (this.maxRetained <= 0) return;
    const idle: [Weapon, CacheEntry][] = [];
    for (const pair of this.entries) {
      if (pair[1].users <= 0 && pair[1].scene) idle.push(pair);
    }
    if (idle.length <= this.maxRetained) return;
    idle.sort((a, b) => a[1].lastUsed - b[1].lastUsed);
    const excess = idle.length - this.maxRetained;
    for (let i = 0; i < excess; i++) {
      this.evictEntry(idle[i][0], idle[i][1]);
    }
  }

  private releaseEntry(weapon: Weapon, entry: CacheEntry) {
    entry.users--;
    if (entry.users <= 0) {
      entry.users = 0;
      entry.lastUsed = ++this.clock;
      if (this.disposed || this.maxRetained === 0 || !entry.scene) {
        this.evictEntry(weapon, entry);
      } else {
        this.trimRetained();
      }
    }
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    for (const [weapon, entry] of [...this.entries]) {
      this.evictEntry(weapon, entry);
    }
    this.entries.clear();
  }

  size() {
    return this.entries.size;
  }

  users(weapon: Weapon) {
    return this.entries.get(weapon)?.users ?? 0;
  }
}

const defaultCache = new WeaponPropCache();

export function getWeaponPropCache() {
  return defaultCache;
}

interface MountedProp {
  weapon: Weapon;
  group: T.Group;
  materials: T.Material[];
  upgraded: boolean;
  setUpgraded(upgraded: boolean): void;
  setBodyScale(scale: number): void;
  dispose(): void;
}

function instantiateWeaponProp(
  weapon: Weapon,
  acquired: AcquiredWeapon,
  upgraded: boolean,
): MountedProp {
  const wrapper = new T.Group();
  wrapper.name = "equipped_weapon_" + weapon;
  const clone = acquired.scene.clone(true);
  const materials: T.Material[] = [];

  clone.traverse((node) => {
    if (!(node instanceof T.Mesh)) return;
    node.castShadow = true;
    node.receiveShadow = false;
    const cloned = Array.isArray(node.material)
      ? node.material.map((m) => {
          const c = m.clone();
          materials.push(c);
          return c;
        })
      : (() => {
          const c = node.material.clone();
          materials.push(c);
          return c;
        })();
    node.material = cloned;
  });

  // Position the weapon in mount space (-Z forward, +Y up, +X right) so its
  // pistol grip sits directly at the mount origin (0, 0, 0) = Right Hand wrist.
  const placement = WEAPON_PLACEMENTS[weapon];
  let currentBodyScale = 0;
  function setBodyScale(bodyScale: number) {
    if (Math.abs(currentBodyScale - bodyScale) < 1e-4) return;
    currentBodyScale = bodyScale;
    const s = placement.scale * bodyScale;
    clone.scale.setScalar(s);
    clone.position.set(
      -placement.grip[0] * s,
      -placement.grip[1] * s,
      -placement.grip[2] * s,
    );
  }
  setBodyScale(1);

  wrapper.add(clone);

  let currentUpgraded = !upgraded;
  function setUpgraded(next: boolean) {
    if (currentUpgraded === next) return;
    currentUpgraded = next;
    const hex = next ? UPGRADED_TINT : NORMAL_TINT;
    for (const mat of materials) {
      if (
        mat instanceof T.MeshBasicMaterial ||
        mat instanceof T.MeshStandardMaterial
      ) {
        mat.color.setHex(hex);
      }
    }
  }
  setUpgraded(upgraded);

  let disposed = false;
  return {
    weapon,
    group: wrapper,
    materials,
    get upgraded() {
      return currentUpgraded;
    },
    setUpgraded,
    setBodyScale,
    dispose() {
      if (disposed) return;
      disposed = true;
      wrapper.removeFromParent();
      for (const mat of materials) mat.dispose();
      materials.length = 0;
      acquired.release();
    },
  };
}

function findNode(root: T.Object3D, exact: string): T.Object3D | null {
  let found: T.Object3D | null = null;
  root.traverse((node) => {
    if (found) return;
    const rawName =
      typeof node.userData?.name === "string" ? node.userData.name : node.name;
    if (rawName === exact || node.name === exact) found = node;
  });
  return found;
}

interface Anchor {
  kind: "hands" | "forearm" | "root";
  mount: T.Group;
  parent: T.Object3D;
  bodyScale: number;
  update(oneHanded?: boolean): void;
}

// Reusable scratch objects for zero per-frame allocations during anchor updates.
const _rootInv = new T.Matrix4();
const _nodeMat = new T.Matrix4();
const _basis = new T.Matrix4();
const _rPos = new T.Vector3();
const _lPos = new T.Vector3();
const _headPos = new T.Vector3();
const _pelvisPos = new T.Vector3();
const _pPos = new T.Vector3();
const _pScl = new T.Vector3();
const _pQuat = new T.Quaternion();
const _pFwd = new T.Vector3();
const _pUp = new T.Vector3();
const _span = new T.Vector3();
const _fwd = new T.Vector3();
const _upRef = new T.Vector3();
const _right = new T.Vector3();
const _up = new T.Vector3();
const _back = new T.Vector3();
const _worldUp = new T.Vector3(0, 1, 0);
const _readyFwd = new T.Vector3(0.14, 0.04, 0.99).normalize();

const NOMINAL_TORSO_HEIGHT = 0.62;

function finiteVec(v: T.Vector3) {
  return Number.isFinite(v.x) && Number.isFinite(v.y) && Number.isFinite(v.z);
}

function clamp(v: number, lo: number, hi: number) {
  return v < lo ? lo : v > hi ? hi : v;
}

function setMountBasis(mount: T.Group, fwd: T.Vector3, upRef: T.Vector3) {
  _right.crossVectors(fwd, upRef);
  if (_right.lengthSq() < 1e-5) {
    _right.set(1, 0, 0);
  } else {
    _right.normalize();
  }
  _up.crossVectors(_right, fwd).normalize();
  _back.copy(fwd).negate();
  _basis.makeBasis(_right, _up, _back);
  mount.quaternion.setFromRotationMatrix(_basis);
}

function measureBodyScale(
  actor: Character,
  head: T.Object3D | null,
  pelvis: T.Object3D | null,
) {
  if (!head || !pelvis) return 1;
  actor.root.updateMatrixWorld(true);
  _rootInv.copy(actor.root.matrixWorld).invert();
  head.getWorldPosition(_headPos).applyMatrix4(_rootInv);
  pelvis.getWorldPosition(_pelvisPos).applyMatrix4(_rootInv);
  if (!finiteVec(_headPos) || !finiteVec(_pelvisPos)) return 1;
  const torso = _headPos.distanceTo(_pelvisPos);
  if (!(torso > 0.05)) return 1;
  return clamp(torso / NOMINAL_TORSO_HEIGHT, 0.35, 1.25);
}

function createAnchor(actor: Character): Anchor {
  const mount = new T.Group();
  mount.name = "equipped_weapon_mount";

  const rHand = findNode(actor.rig, "Bip001 R Hand");
  const lHand = findNode(actor.rig, "Bip001 L Hand");
  const prop1 = findNode(actor.rig, "Bip001 Prop1");
  const head = findNode(actor.rig, "Bip001 Head");
  const pelvis = findNode(actor.rig, "Bip001 Pelvis");
  const spine = findNode(actor.rig, "Bip001 Spine1") ?? pelvis;
  const bodyScale = measureBodyScale(actor, head, pelvis);

  if (rHand) {
    return {
      kind: "hands",
      mount,
      parent: actor.root,
      bodyScale,
      update(oneHanded) {
        if (!mount.parent) return;
        actor.root.updateMatrixWorld(true);
        _rootInv.copy(actor.root.matrixWorld).invert();

        rHand.getWorldPosition(_rPos).applyMatrix4(_rootInv);
        if (!finiteVec(_rPos)) return;
        mount.position.copy(_rPos);
        if (oneHanded) {
          _fwd.set(0, 0, 1);
          setMountBasis(mount, _fwd, _worldUp);
          return;
        }

        let hasLHand = false;
        let handDist = 0;
        if (lHand) {
          lHand.getWorldPosition(_lPos).applyMatrix4(_rootInv);
          if (finiteVec(_lPos)) {
            hasLHand = true;
            _span.subVectors(_lPos, _rPos);
            handDist = _span.length();
          }
        }

        let torsoZ = 0;
        if (spine) {
          spine.getWorldPosition(_pelvisPos).applyMatrix4(_rootInv);
          if (finiteVec(_pelvisPos)) torsoZ = _pelvisPos.z;
        }

        // 1. Prefer Bip001 Prop1 orientation ONLY when Prop1 is physically near the hands
        //    and oriented like a held weapon (not parked 1-20m away, underground, or hanging).
        let oriented = false;
        if (prop1) {
          _nodeMat.multiplyMatrices(_rootInv, prop1.matrixWorld);
          _nodeMat.decompose(_pPos, _pQuat, _pScl);
          if (finiteVec(_pPos)) {
            _pFwd.set(0, 1, 0).applyQuaternion(_pQuat).normalize();
            _pUp.set(0, 0, 1).applyQuaternion(_pQuat).normalize();
            const nearR = _pPos.distanceTo(_rPos) < 0.52 * bodyScale;
            const nearL = !hasLHand || _pPos.distanceTo(_lPos) < 0.62 * bodyScale;
            const upright = _pUp.y > 0.25;
            const level = Math.abs(_pFwd.y) < 0.72 && _pFwd.z > -0.22;
            let alignsWithHands = true;
            if (hasLHand && handDist > 0.14 * bodyScale) {
              alignsWithHands = _pFwd.dot(_span) / handDist > 0.45;
            }
            if (nearR && nearL && upright && level && alignsWithHands) {
              _fwd.copy(_pFwd);
              _upRef.copy(_pUp);
              oriented = true;
            }
          }
        }

        // 2. Fallback to two-handed (R Hand -> L Hand) vector ONLY when both hands are
        //    actually positioned forward of the torso in a two-handed carry span.
        if (
          !oriented &&
          hasLHand &&
          handDist >= 0.16 * bodyScale &&
          handDist <= 0.78 * bodyScale &&
          (_rPos.z > torsoZ + 0.08 * bodyScale || _lPos.z > torsoZ + 0.1 * bodyScale)
        ) {
          _fwd.copy(_span).divideScalar(handDist);
          if (Math.abs(_fwd.y) < 0.65 && _fwd.z > -0.15) {
            if (_fwd.z < 0.18) {
              _fwd.z = 0.18;
              _fwd.normalize();
            }
            _upRef.copy(_worldUp);
            oriented = true;
          }
        }

        // 3. Final stable ready-forward fallback (for relaxed arms-at-sides / waving / sword poses).
        if (!oriented) {
          _fwd.copy(_readyFwd);
          _upRef.copy(_worldUp);
        }

        setMountBasis(mount, _fwd, _upRef);
      },
    };
  }

  // Handless rig fallback (e.g. c993_00 mech with Bip001 R Forearm001 / socket_rifle).
  const forearm =
    findNode(actor.rig, "Bip001 R Forearm001") ??
    findNode(actor.rig, "Bip001 R Forearm");
  const socket = findNode(actor.rig, "socket_rifle");
  const refNode = forearm ?? socket?.parent ?? null;
  if (refNode) {
    return {
      kind: "forearm",
      mount,
      parent: actor.root,
      bodyScale,
      update() {
        if (!mount.parent) return;
        actor.root.updateMatrixWorld(true);
        _rootInv.copy(actor.root.matrixWorld).invert();
        refNode.getWorldPosition(_rPos).applyMatrix4(_rootInv);
        if (!finiteVec(_rPos)) return;
        mount.position.copy(_rPos);
        let oriented = false;
        if (socket && socket !== refNode) {
          socket.getWorldPosition(_lPos).applyMatrix4(_rootInv);
          if (finiteVec(_lPos)) {
            _span.subVectors(_lPos, _rPos);
            const len = _span.length();
            if (len > 0.05 && len < 1.5) {
              _fwd.copy(_span).divideScalar(len);
              if (Math.abs(_fwd.y) < 0.8 && _fwd.z > -0.3) {
                _upRef.copy(_worldUp);
                oriented = true;
              }
            }
          }
        }
        if (!oriented) {
          _fwd.set(0, 0, 1);
          _upRef.copy(_worldUp);
        }
        setMountBasis(mount, _fwd, _upRef);
      },
    };
  }

  // Last-resort fallback if a custom rig has neither hands nor forearm/socket.
  return {
    kind: "root",
    mount,
    parent: actor.root,
    bodyScale: 1,
    update() {
      if (!mount.parent) return;
      mount.position.set(-0.22, 0.9, 0.25);
      setMountBasis(mount, _readyFwd, _worldUp);
    },
  };
}

/** Apply the support-arm pose after the mixer and release it before the next frame. */
function pistolSupportArm(actor: Character) {
  const arm = actor.sharedSkeleton.leftUpperArm?.node;
  const forearm = actor.sharedSkeleton.leftForearm?.node;
  const hand = actor.sharedSkeleton.leftHand?.node;
  if (!arm || !forearm || !hand) return;

  const upperPose = new T.Quaternion();
  const lowerPose = new T.Quaternion();
  const rotation = new T.Quaternion();
  const origin = new T.Vector3();
  const current = new T.Vector3();
  const target = new T.Vector3();
  let applied = false;

  function point(bone: T.Object3D, child: T.Object3D, x: number, y: number, z: number) {
    const parent = bone.parent;
    if (!parent) return;
    parent.worldToLocal(child.getWorldPosition(current));
    current.sub(bone.position);
    actor.root.localToWorld(target.set(x, y, z));
    actor.root.getWorldPosition(origin);
    parent.worldToLocal(target).sub(parent.worldToLocal(origin));
    if (current.lengthSq() < 1e-10 || target.lengthSq() < 1e-10) return;
    rotation.setFromUnitVectors(current.normalize(), target.normalize());
    bone.quaternion.premultiply(rotation);
  }

  function restore() {
    if (!applied) return;
    arm!.quaternion.copy(upperPose);
    forearm!.quaternion.copy(lowerPose);
    applied = false;
  }

  return {
    restore,
    apply() {
      restore();
      upperPose.copy(arm.quaternion);
      lowerPose.copy(forearm.quaternion);
      point(arm, forearm, 0.18, -1, 0.05);
      point(forearm, hand, 0.12, -1, 0.26);
      applied = true;
    },
  };
}

export interface EquippedItemState {
  weapon: Weapon | null;
  upgraded?: boolean;
  posePistol?: boolean;
  /** False hides and detaches the 3P prop (e.g. for local first-person camera / shadowOnly). */
  visible?: boolean;
  /**
   * When true, if the character's native model already matches the unupgraded weapon
   * (e.g. Rapi c010_00 holding unupgraded AR), display the native default mesh instead of
   * mounting an extra GLB.
   */
  keepNativeIfMatch?: boolean;
}

export interface EquippedItemController {
  sync(state: EquippedItemState): void;
  update(): void;
  reset(): void;
  dispose(): void;
  readonly mountedWeapon: Weapon | null;
  readonly desiredWeapon: Weapon | null;
  readonly defaultHidden: boolean;
}

export function isNativeWeaponMatch(
  characterId: string,
  weapon: Weapon,
  upgraded: boolean,
) {
  return weapon !== "HG" && !upgraded && artwork[weapon] === characterId;
}

/**
 * Manages the visual equipped game item on a remote chibi avatar.
 * Handles bidirectional switches, same-slot replacement, upgrade tinting,
 * async load races/cancellation, match reset, and full resource cleanup.
 */
export function createEquippedItem(
  actor: Character,
  cache: WeaponPropCache = defaultCache,
): EquippedItemController {
  const anchor = createAnchor(actor);
  const supportArm = pistolSupportArm(actor);
  let posePistol = true;
  let mounted: MountedProp | null = null;
  let desiredWeapon: Weapon | null = null;
  let desiredUpgraded = false;
  let desiredVisible = true;
  let loadingWeapon: Weapon | null = null;
  let failedWeapon: Weapon | null = null;
  let defaultHidden = false;
  let requestId = 0;
  let disposed = false;

  function setDefaultHidden(hidden: boolean) {
    if (defaultHidden === hidden) return;
    defaultHidden = hidden;
    actor.setDefaultWeaponHidden(hidden);
  }

  function unmountProp() {
    if (mounted) {
      mounted.dispose();
      mounted = null;
    }
    if (anchor.mount.parent) {
      anchor.mount.removeFromParent();
    }
  }

  function mountAcquired(weapon: Weapon, acquired: AcquiredWeapon) {
    unmountProp();
    if (!anchor.mount.parent) anchor.parent.add(anchor.mount);
    mounted = instantiateWeaponProp(weapon, acquired, desiredUpgraded);
    mounted.setBodyScale(anchor.bodyScale);
    anchor.mount.add(mounted.group);
    setDefaultHidden(true);
    anchor.update(weapon === "HG");
  }

  function sync(state: EquippedItemState) {
    if (disposed) return;
    supportArm?.restore();
    posePistol = state.posePistol ?? true;
    const weapon = state.weapon;
    const upgraded = Boolean(state.upgraded);
    const visible = state.visible ?? true;
    const keepNative = state.keepNativeIfMatch ?? true;

    desiredWeapon = weapon;
    desiredUpgraded = upgraded;
    desiredVisible = visible;

    if (!visible) {
      requestId++;
      loadingWeapon = null;
      failedWeapon = null;
      unmountProp();
      setDefaultHidden(false);
      return;
    }

    if (
      !weapon ||
      (keepNative && isNativeWeaponMatch(actor.id, weapon, upgraded))
    ) {
      requestId++;
      loadingWeapon = null;
      failedWeapon = null;
      unmountProp();
      setDefaultHidden(false);
      return;
    }

    if (failedWeapon !== null && failedWeapon !== weapon) {
      failedWeapon = null;
    }

    // Replacement prop is needed.
    if (mounted && mounted.weapon === weapon) {
      // Cancel any superseded pending load if we switched back to the mounted weapon.
      if (loadingWeapon !== null) {
        requestId++;
        loadingWeapon = null;
      }
      mounted.setUpgraded(upgraded);
      setDefaultHidden(true);
      return;
    }

    if (loadingWeapon === weapon || failedWeapon === weapon) {
      // Already loading this exact weapon, or it failed and should not retry every frame.
      return;
    }

    // Fast synchronous path if already resident in cache.
    const syncHandle = cache.acquireSync(weapon);
    if (syncHandle) {
      requestId++;
      loadingWeapon = null;
      mountAcquired(weapon, syncHandle);
      return;
    }

    const myRequest = ++requestId;
    loadingWeapon = weapon;
    void cache
      .acquire(weapon)
      .then((handle) => {
        if (disposed || myRequest !== requestId || !desiredVisible) {
          handle.release();
          return;
        }
        loadingWeapon = null;
        failedWeapon = null;
        mountAcquired(weapon, handle);
      })
      .catch(() => {
        if (disposed || myRequest !== requestId) return;
        loadingWeapon = null;
        failedWeapon = weapon;
        // Avoid leaving a wrong stale prop attached if replacement failed.
        unmountProp();
        setDefaultHidden(false);
      });
  }

  return {
    sync,
    update() {
      if (disposed || !mounted || !desiredVisible) return;
      const pistol = mounted.weapon === "HG";
      if (pistol && posePistol && desiredWeapon === "HG") supportArm?.apply();
      anchor.update(pistol);
    },
    reset() {
      sync({ weapon: null, upgraded: false, visible: true });
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      supportArm?.restore();
      requestId++;
      loadingWeapon = null;
      failedWeapon = null;
      unmountProp();
      setDefaultHidden(false);
    },
    get mountedWeapon() {
      return mounted?.weapon ?? null;
    },
    get desiredWeapon() {
      return desiredWeapon;
    },
    get defaultHidden() {
      return defaultHidden;
    },
  };
}
