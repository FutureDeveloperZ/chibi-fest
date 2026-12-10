import {
	Animation,
	AnimationGroup,
	Color3,
	Color4,
	EngineStore,
	FreeCamera,
	HemisphericLight,
	Quaternion,
	SceneLoader,
	TransformNode,
	Vector3,
	VertexBuffer,
} from "@babylonjs/core";
import "@babylonjs/loaders/glTF/index.js";
import { createBabylonEngine } from "./babylon-engine.js";

const assetsByScene = new WeakMap();

const CLIP_CANDIDATES = {
	idle: ["idle", "idle_01", "idle1", "talk_idle", "cover_idle"],
	run: ["run", "walk"],
	crouch: ["crouch", "cover_idle", "cover_idle_01"],
	crouchShot: ["cover_shot", "crouch_shot"],
	crouchRun: ["crouch_walk", "cover_move", "cover_walk", "walk_crouch"],
	shot: ["shot", "cover_shot"],
	death: ["death", "cover_death", "stun"],
};

const WEAPON_PART_RE =
	/weapon|sword|shield|bullet|(?:^|_)(?:wea|wp)(?:\d|_|$)/i;

function gltfNodeName(node) {
	return node?.metadata?.gltf?.extras?.name || node?.name || "";
}

function getSceneAssetCache(scene) {
	let cache = assetsByScene.get(scene);
	if (!cache) {
		cache = new Map();
		assetsByScene.set(scene, cache);
		scene.onDisposeObservable.addOnce(() => {
			for (const entry of cache.values()) {
				entry.source
					.then((source) => disposeSource(source))
					.catch(() => {});
			}
			cache.clear();
			assetsByScene.delete(scene);
		});
	}
	return cache;
}

// NKAS stores the rig and textures in GLB, with Unity-space animation channels in SDP.
async function readPack(id, scene) {
	const response = await fetch(`/models/${encodeURIComponent(id)}.sdp`);
	if (!response.ok) {
		throw Error(`Could not load model ${id} (HTTP ${response.status}).`);
	}
	const bytes = await response.arrayBuffer();
	const data = new DataView(bytes);
	if (data.getUint32(0) !== 0x53445031) {
		throw Error("Invalid character pack.");
	}
	const length = data.getUint32(4, true);
	const header = JSON.parse(
		new TextDecoder().decode(new Uint8Array(bytes, 8, length)),
	);
	const base = length + 8;
	const [offset, size] = header.glb;
	const glb = new Uint8Array(bytes, base + offset, size);

	const container = await SceneLoader.LoadAssetContainerAsync(
		"",
		glb,
		scene,
		undefined,
		".glb",
	);

	// Remove any built-in GLB animations so only our SDP clips live on the container.
	for (const group of container.animationGroups) {
		group.dispose();
	}
	container.animationGroups.length = 0;

	const paths = [];
	function visit(node, parentPath) {
		const path = `${parentPath}/${gltfNodeName(node)}`;
		paths.push([path, node]);
		for (const child of node.getChildren(undefined, true)) {
			visit(child, path);
		}
	}
	for (const root of container.rootNodes) {
		visit(root, "");
	}

	const bones = header.bones.map(
		(bone) => paths.find(([path]) => path.endsWith(`/${bone}`))?.[1] ?? null,
	);

	const parts = new Map(header.parts.map((part) => [part.node, part]));
	for (const mesh of container.meshes) {
		mesh.alwaysSelectAsActiveMesh = true;
		const part = parts.get(gltfNodeName(mesh)) ?? parts.get(mesh.name);
		const weapon = part
			? [part.role, part.node, part.material].some((label) =>
					WEAPON_PART_RE.test(label ?? ""),
				)
			: false;
		mesh.metadata = {
			...(mesh.metadata || {}),
			role: part?.role ?? "",
			weapon,
		};
	}

	const clips = new Map();
	for (const [action, keys] of Object.entries(CLIP_CANDIDATES)) {
		const clip = keys.map((k) => header.clips[k]).find(Boolean);
		if (!clip) continue;

		const fps = clip.fps || 30;
		const frames = Math.max(1, clip.frames ?? 1);
		const lastFrame = frames - 1;
		const loopMode =
			action === "death"
				? Animation.ANIMATIONLOOPMODE_CONSTANT
				: Animation.ANIMATIONLOOPMODE_CYCLE;

		const group = new AnimationGroup(action, scene);
		for (const [boneIndex, type, constant, off] of clip.channels) {
			const target = bones[boneIndex];
			if (!target) continue;
			if (type === 1 && !target.rotationQuaternion) {
				target.rotationQuaternion = Quaternion.FromEulerVector(target.rotation);
			}
			const n = type === 1 ? 4 : 3;
			const sampleCount = constant ? 1 : frames;
			const values = new Float32Array(sampleCount * n);
			for (let i = 0; i < values.length; i++) {
				const v = data.getFloat32(base + clip.off + (off + i) * 4, true);
				const axis = i % n;
				values[i] =
					(type === 0 && axis === 0) ||
					(type === 1 && (axis === 1 || axis === 2))
						? -v
						: v;
			}

			const property = ["position", "rotationQuaternion", "scaling"][type];
			const dataType =
				type === 1
					? Animation.ANIMATIONTYPE_QUATERNION
					: Animation.ANIMATIONTYPE_VECTOR3;

			const animKeys = [];
			if (constant) {
				const val =
					type === 1
						? new Quaternion(values[0], values[1], values[2], values[3])
						: new Vector3(values[0], values[1], values[2]);
				animKeys.push({ frame: 0, value: val });
				if (lastFrame > 0) {
					animKeys.push({ frame: lastFrame, value: val.clone() });
				}
			} else {
				for (let f = 0; f < sampleCount; f++) {
					const idx = f * n;
					const val =
						type === 1
							? new Quaternion(
									values[idx],
									values[idx + 1],
									values[idx + 2],
									values[idx + 3],
								)
							: new Vector3(values[idx], values[idx + 1], values[idx + 2]);
					animKeys.push({ frame: f, value: val });
				}
			}

			const anim = new Animation(
				`${action}_${boneIndex}_${property}`,
				property,
				fps,
				dataType,
				loopMode,
			);
			anim.setKeys(animKeys);
			group.addTargetedAnimation(anim, target);
		}

		// Keep template AnimationGroups inside the AssetContainer (off-scene).
		scene.removeAnimationGroup(group);
		container.animationGroups.push(group);

		clips.set(action, {
			name: action,
			yaw: ((clip.frontYaw ?? header.frontYaw ?? 0) * Math.PI) / 180,
			hide: new Set(clip.hide ?? []),
		});
	}

	return { container, clips };
}

function disposeSource(source) {
	if (!source?.container) return;
	source.container.dispose();
}

export async function acquireCharacterPack(
	id,
	scene = EngineStore.LastCreatedScene,
) {
	if (!scene) {
		throw new Error("acquireCharacterPack requires an active Babylon Scene.");
	}
	const assets = getSceneAssetCache(scene);
	let entry = assets.get(id);
	if (!entry) {
		entry = { source: readPack(id, scene), users: 0 };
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

function refreshHierarchyMatrices(root, skeletons) {
	root.computeWorldMatrix(true);
	for (const node of root.getDescendants(false)) {
		node.computeWorldMatrix(true);
	}
	for (const skeleton of skeletons) {
		skeleton.prepare();
	}
}

export async function loadCharacter(
	id,
	{ unarmed = false, faceCamera = false, scene } = {},
) {
	const targetScene = scene ?? EngineStore.LastCreatedScene;
	if (!targetScene) {
		throw new Error("loadCharacter requires an active Babylon Scene.");
	}
	const { source, release } = await acquireCharacterPack(id, targetScene);
	const instantiated = source.container.instantiateModelsToScene(
		(name) => name,
		false,
		{ doNotInstantiate: true },
	);

	const groupsByAction = new Map();
	for (const group of instantiated.animationGroups) {
		group.stop();
		groupsByAction.set(group.name, group);
	}

	const pivot = new TransformNode(`character_${id}`, targetScene);
	const rig = new TransformNode(`characterRig_${id}`, targetScene);
	rig.parent = pivot;
	for (const root of instantiated.rootNodes) {
		root.parent = rig;
	}

	const meshes = rig
		.getChildMeshes(false)
		.filter((m) => m.getTotalVertices() > 0);
	for (const mesh of meshes) {
		mesh.alwaysSelectAsActiveMesh = true;
	}

	const shadowGenerator = targetScene.metadata?.shadowGenerator ?? null;
	if (shadowGenerator) {
		for (const mesh of meshes) {
			shadowGenerator.addShadowCaster(mesh);
		}
	}

	function setVisibleParts(clip) {
		for (const mesh of meshes) {
			mesh.isVisible =
				!(unarmed && mesh.metadata?.weapon) &&
				!clip?.hide.has(mesh.metadata?.role ?? "");
		}
	}
	setVisibleParts(null);

	let current = null;
	let currentGroup = null;
	function play(key) {
		const clip = source.clips.get(key) ?? source.clips.get("idle");
		if (!clip || current === clip) return;
		const group = groupsByAction.get(clip.name);
		if (!group) return;
		if (currentGroup) currentGroup.stop();
		current = clip;
		currentGroup = group;
		const loop = key !== "death";
		group.start(loop, 1, group.from, group.to, false);
		group.goToFrame(group.from);
		// The source viewer frames the model from -Z. The field aims along +Z.
		rig.rotation.y = Math.PI + clip.yaw;
		setVisibleParts(clip);
	}

	play("idle");
	refreshHierarchyMatrices(rig, instantiated.skeletons);

	if (faceCamera) {
		const eyes = {};
		for (const node of rig.getDescendants(false)) {
			const match = /^eye([LR])_bone(?:01)?$/i.exec(gltfNodeName(node));
			if (match) eyes[match[1].toUpperCase()] = node;
		}
		if (eyes.L && eyes.R) {
			const axis = eyes.L
				.getAbsolutePosition()
				.subtract(eyes.R.getAbsolutePosition());
			if (Math.hypot(axis.x, axis.z) > 0.001) {
				rig.rotation.y += Math.atan2(axis.z, axis.x);
			}
		} else {
			rig.rotation.y = Math.PI;
		}
		refreshHierarchyMatrices(rig, instantiated.skeletons);
	}

	let minY = Infinity;
	let maxY = -Infinity;
	for (const mesh of meshes) {
		if (!mesh.isVisible) continue;
		mesh.computeWorldMatrix(true);
		mesh.refreshBoundingInfo(true);
		const bb = mesh.getBoundingInfo().boundingBox;
		if (bb.minimumWorld.y < minY) minY = bb.minimumWorld.y;
		if (bb.maximumWorld.y > maxY) maxY = bb.maximumWorld.y;
	}
	if (Number.isFinite(minY) && Number.isFinite(maxY)) {
		const scale = 2.4 / Math.max(0.25, maxY - minY);
		rig.scaling.setAll(scale);
		rig.position.y = -minY * scale;
	}

	let weaponBone = null;
	for (const node of rig.getDescendants(false)) {
		if (gltfNodeName(node) === "Bip001_Prop1" || node.name === "Bip001_Prop1") {
			weaponBone = node;
			break;
		}
	}
	if (!weaponBone) {
		for (const mesh of meshes) {
			if (!mesh.skeleton || !mesh.metadata?.weapon) continue;
			const indices = mesh.getVerticesData(VertexBuffer.MatricesIndicesKind);
			const weights = mesh.getVerticesData(VertexBuffer.MatricesWeightsKind);
			if (indices?.length && weights?.[0] > 0.95) {
				const bone = mesh.skeleton.bones[indices[0]];
				weaponBone = bone?.getTransformNode() ?? null;
				if (weaponBone) break;
			}
		}
	}

	let weaponSocket = null;
	if (weaponBone) {
		weaponSocket = new TransformNode("weaponSocket", targetScene);
		weaponSocket.parent = weaponBone;
		weaponSocket.rotation.x = Math.PI / 2;
		weaponSocket.position.y = 0.22;
	}

	let disposed = false;
	return {
		weaponSocket,
		object: pivot,
		hasAnimation: (key) => source.clips.has(key),
		play,
		update: (_dt) => {
			// Babylon AnimationGroups advance automatically during scene.render().
		},
		dispose() {
			if (disposed) return;
			disposed = true;
			if (shadowGenerator) {
				for (const mesh of meshes) {
					shadowGenerator.removeShadowCaster(mesh);
				}
			}
			for (const group of instantiated.animationGroups) {
				group.stop();
			}
			weaponSocket?.dispose();
			instantiated.dispose();
			rig.dispose();
			pivot.dispose();
			release();
		},
	};
}

export function createPreview(canvas, onError) {
	let generation = 0;
	let active = null;
	let engine = null;
	let scene = null;
	let camera = null;
	let frame = 0;
	let lastWidth = 0;
	let lastHeight = 0;
	const clearColor = new Color4(0, 0, 0, 0);

	function ensureEngine() {
		if (engine) return;
		const created = createBabylonEngine(canvas, {
			alpha: true,
			antialias: true,
		});
		engine = created.engine;
		scene = created.scene;
		scene.clearColor = clearColor;

		const light = new HemisphericLight(
			"previewLight",
			new Vector3(0, 1, 0),
			scene,
		);
		light.diffuse = Color3.White();
		light.groundColor = Color3.FromHexString("#cbcbd9");
		light.intensity = 2.0;

		camera = new FreeCamera("previewCamera", new Vector3(0, 1.55, 5.5), scene);
		camera.setTarget(new Vector3(0, 1.22, 0));
		camera.fov = (30 * Math.PI) / 180;
		camera.minZ = 0.1;
		camera.maxZ = 30;
		scene.activeCamera = camera;
	}

	function draw() {
		if (!active || !engine || !scene) return;
		const w = canvas.clientWidth;
		const h = canvas.clientHeight;
		if (w && h) {
			if (w !== lastWidth || h !== lastHeight) {
				lastWidth = w;
				lastHeight = h;
				engine.resize();
			}
			scene.render();
		}
		frame = requestAnimationFrame(draw);
	}

	return async (id) => {
		const token = ++generation;
		cancelAnimationFrame(frame);
		active?.dispose();
		active = null;
		if (engine) {
			engine.clear(clearColor, true, true);
		}
		if (!id) return;
		try {
			ensureEngine();
			const model = await loadCharacter(id, { faceCamera: true, scene });
			if (token !== generation) {
				model.dispose();
				return;
			}
			active = model;
			frame = requestAnimationFrame(draw);
		} catch (e) {
			if (token === generation) onError(e.message);
		}
	};
}
