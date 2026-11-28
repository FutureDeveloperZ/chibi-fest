import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";

const loader = new GLTFLoader();
const assets = new Map();

// NKAS stores the rig and textures in GLB, with Unity-space animation channels in SDP.
async function readPack(id) {
	const response = await fetch("/models/" + encodeURIComponent(id) + ".sdp");
	if (!response.ok)
		throw Error(`Could not load model ${id} (HTTP ${response.status}).`);
	const bytes = await response.arrayBuffer();
	const data = new DataView(bytes);
	if (data.getUint32(0) !== 0x53445031) throw Error("Invalid character pack.");
	const length = data.getUint32(4, true);
	const header = JSON.parse(
		new TextDecoder().decode(new Uint8Array(bytes, 8, length)),
	);
	const base = length + 8;
	const [offset, size] = header.glb;
	const { scene } = await loader.parseAsync(
		bytes.slice(base + offset, base + offset + size),
		"",
	);
	const paths = [];
	function visit(node, parent) {
		const path = parent + "/" + (node.userData.name || node.name);
		paths.push([path, node.name]);
		for (const child of node.children) visit(child, path);
	}
	visit(scene, "");
	const bones = header.bones.map(
		(bone) => paths.find(([path]) => path.endsWith("/" + bone))?.[1],
	);
	const parts = new Map(header.parts.map((part) => [part.node, part]));
	scene.traverse((node) => {
		if (!node.isMesh) return;
		node.castShadow = true;
		node.frustumCulled = false;
		const part = parts.get(node.userData.name) ?? parts.get(node.name);
		node.userData.role = part?.role ?? "";
		if (part) {
			// The catalog also calls weapon attachments "wea001", "wp" and "sword_skin".
			const weaponPart =
				/weapon|sword|shield|bullet|(?:^|_)(?:wea|wp)(?:\d|_|$)/i;
			node.userData.weapon = [part.role, part.node, part.material].some(
				(label) => weaponPart.test(label),
			);
		}
	});

	const clips = new Map();
	const candidates = {
		idle: ["idle", "idle_01", "idle1", "talk_idle", "cover_idle"],
		run: ["run", "walk"],
		crouch: ["crouch", "cover_idle", "cover_idle_01"],
		crouchShot: ["cover_shot", "crouch_shot"],
		crouchRun: ["crouch_walk", "cover_move", "cover_walk", "walk_crouch"],
		shot: ["shot", "cover_shot"],
		death: ["death", "cover_death", "stun"],
	};
	for (const [action, keys] of Object.entries(candidates)) {
		const clip = keys.map((k) => header.clips[k]).find(Boolean);
		if (!clip) continue;
		const ticks = Float32Array.from(
			{ length: clip.frames },
			(_, i) => i / clip.fps,
		);
		const tracks = [];
		for (const [bone, type, constant, off] of clip.channels) {
			if (!bones[bone]) continue;
			const n = type === 1 ? 4 : 3;
			const values = new Float32Array((constant ? 1 : clip.frames) * n);
			for (let i = 0; i < values.length; i++) {
				const v = data.getFloat32(base + clip.off + (off + i) * 4, true);
				const axis = i % n;
				values[i] =
					(type === 0 && axis === 0) ||
					(type === 1 && (axis === 1 || axis === 2))
						? -v
						: v;
			}
			const Track =
				type === 1 ? THREE.QuaternionKeyframeTrack : THREE.VectorKeyframeTrack;
			const path =
				bones[bone] + "." + ["position", "quaternion", "scale"][type];
			tracks.push(new Track(path, constant ? [0] : ticks, values));
		}
		clips.set(action, {
			animation: new THREE.AnimationClip(action, clip.duration, tracks),
			yaw: THREE.MathUtils.degToRad(clip.frontYaw ?? header.frontYaw ?? 0),
			hide: new Set(clip.hide ?? []),
		});
	}
	return { scene, clips };
}

function disposeSource(source) {
	const textures = new Set(),
		materials = new Set();
	source.scene.traverse((node) => {
		if (!node.isMesh) return;
		node.geometry.dispose();
		node.skeleton?.dispose();
		for (const m of [].concat(node.material)) materials.add(m);
	});
	for (const m of materials) {
		for (const v of Object.values(m)) if (v?.isTexture) textures.add(v);
		m.dispose();
	}
	for (const tex of textures) {
		tex.dispose();
		tex.source.data?.close?.();
	}
}

export async function acquireCharacterPack(id) {
	let entry = assets.get(id);
	if (!entry) {
		entry = { source: readPack(id), users: 0 };
		assets.set(id, entry);
	}
	entry.users++;
	let source;
	try {
		source = await entry.source;
	} catch (error) {
		if (--entry.users === 0) assets.delete(id);
		throw error;
	}
	let released = false;
	return {
		source,
		release() {
			if (released) return;
			released = true;
			if (--entry.users === 0) {
				assets.delete(id);
				disposeSource(source);
			}
		},
	};
}

export async function loadCharacter(
	id,
	{ unarmed = false, faceCamera = false } = {},
) {
	const { source, release } = await acquireCharacterPack(id);
	const rig = clone(source.scene);
	function setVisibleParts(clip) {
		rig.traverse((node) => {
			if (node.isMesh)
				node.visible =
					!(unarmed && node.userData.weapon) &&
					!clip?.hide.has(node.userData.role);
		});
	}
	setVisibleParts();
	const pivot = new THREE.Group();
	pivot.add(rig);
	const mixer = new THREE.AnimationMixer(rig);
	let current;
	function play(key) {
		const clip = source.clips.get(key) ?? source.clips.get("idle");
		if (!clip || current === clip) return;
		if (current) mixer.clipAction(current.animation).stop();
		current = clip;
		const action = mixer.clipAction(clip.animation).reset();
		if (key === "death") {
			action.setLoop(THREE.LoopOnce, 1);
			action.clampWhenFinished = true;
		}
		action.play();
		// The source viewer frames the model from -Z. The field aims along +Z.
		rig.rotation.y = Math.PI + clip.yaw;
		setVisibleParts(clip);
	}
	play("idle");
	mixer.update(0);
	rig.updateMatrixWorld(true);
	if (faceCamera) {
		const eyes = {};
		rig.traverse((node) => {
			const match = /^eye([LR])_bone(?:01)?$/i.exec(
				node.userData.name ?? node.name,
			);
			if (match) eyes[match[1].toUpperCase()] = node;
		});
		if (eyes.L && eyes.R) {
			const axis = eyes.L.getWorldPosition(new THREE.Vector3()).sub(
				eyes.R.getWorldPosition(new THREE.Vector3()),
			);
			if (Math.hypot(axis.x, axis.z) > 0.001)
				rig.rotation.y += Math.atan2(axis.z, axis.x);
		} else {
			rig.rotation.y = Math.PI;
		}
		rig.updateMatrixWorld(true);
	}
	const bounds = new THREE.Box3();
	rig.traverseVisible((node) => {
		if (node.isMesh) bounds.expandByObject(node, true);
	});
	const scale = 2.4 / Math.max(0.25, bounds.max.y - bounds.min.y);
	rig.scale.setScalar(scale);
	rig.position.y = -bounds.min.y * scale;
	let weaponBone = rig.getObjectByProperty("name", "Bip001_Prop1");
	if (!weaponBone) {
		rig.traverse((node) => {
			if (weaponBone || !node.isSkinnedMesh || !node.userData.weapon) return;
			const indices = node.geometry.getAttribute("skinIndex");
			const weights = node.geometry.getAttribute("skinWeight");
			if (indices?.count && weights?.getX(0) > 0.95)
				weaponBone = node.skeleton.bones[indices.getX(0)];
		});
	}
	const weaponSocket = new THREE.Group();
	if (weaponBone) {
		weaponBone.add(weaponSocket);
		weaponSocket.rotation.x = Math.PI / 2;
		weaponSocket.position.y = 0.22;
	}
	return {
		weaponSocket: weaponBone ? weaponSocket : null,
		object: pivot,
		hasAnimation: (key) => source.clips.has(key),
		play,
		update: (dt) => mixer.update(dt),
		dispose() {
			pivot.removeFromParent();
			mixer.stopAllAction();
			mixer.uncacheRoot(rig);
			rig.traverse((node) => node.skeleton?.dispose());
			release();
		},
	};
}

export function createPreview(canvas, onError) {
	let generation = 0,
		active,
		renderer,
		frame = 0,
		last = 0;
	const scene = new THREE.Scene();
	scene.add(new THREE.HemisphereLight(0xffffff, 0xcbcbd9, 2.5));
	const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 30);
	camera.position.set(0, 1.55, 5.5);
	camera.lookAt(0, 1.22, 0);
	function draw(now) {
		if (!active) return;
		const w = canvas.clientWidth,
			h = canvas.clientHeight;
		if (w && h) {
			renderer.setSize(w, h, false);
			camera.aspect = w / h;
			camera.updateProjectionMatrix();
			active.update(Math.min((now - last) / 1000, 0.1));
			renderer.render(scene, camera);
		}
		last = now;
		frame = requestAnimationFrame(draw);
	}
	return async (id) => {
		const token = ++generation;
		cancelAnimationFrame(frame);
		active?.dispose();
		active = null;
		renderer?.clear();
		if (!id) return;
		try {
			if (!renderer) {
				renderer = new THREE.WebGLRenderer({
					canvas,
					alpha: true,
					antialias: true,
				});
				renderer.setPixelRatio(Math.min(devicePixelRatio, 1.65));
			}
			const model = await loadCharacter(id, { faceCamera: true });
			if (token !== generation) return model.dispose();
			active = model;
			scene.add(model.object);
			last = performance.now();
			draw(last);
		} catch (e) {
			if (token === generation) onError(e.message);
		}
	};
}
