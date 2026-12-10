import {
	ArcRotateCamera,
	Color3,
	GizmoManager,
	HighlightLayer,
	Matrix,
	Mesh,
	MeshBuilder,
	Quaternion,
	SceneLoader,
	StandardMaterial,
	TransformNode,
	Vector3,
	Viewport,
} from "@babylonjs/core";
import "@babylonjs/loaders/glTF/index.js";
import { editorStorm } from "../../shared/editor-gameplay.js";
import { terrainHeight } from "../../shared/world.js";
import { createEditorMarkers } from "./markers.js";

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

function composeLocalFromWorldMatrix(mesh, matrix) {
	const scaling = new Vector3();
	const rotation = new Quaternion();
	const translation = new Vector3();
	matrix.decompose(scaling, rotation, translation);
	mesh.position.copyFrom(translation);
	mesh.rotationQuaternion = rotation;
	mesh.scaling.copyFrom(scaling);
}

export function attachEditorViewport(
	adapter,
	{
		engine,
		scene,
		camera,
		canvas,
		renderer,
		props: lobbyProps,
		getWorld,
		getPosition,
		canSelect,
		onMode,
		onBusy,
		onSelectProp,
		onPropDragStart,
		onPropDragLive,
		onCommitPropTransform,
	},
) {
	const domCanvas = canvas ?? renderer?.domElement;
	const babylonEngine = engine ?? scene.getEngine();
	const markers = createEditorMarkers(scene, () => adapter.lastSnapshot);

	// ── Unified Gizmo Proxy & Single GizmoManager ───────────────────────────
	const dummy = new TransformNode("editorGizmoProxy", scene);
	dummy.rotationQuaternion = Quaternion.Identity();

	const gizmoManager = new GizmoManager(scene);
	gizmoManager.usePointerToAttachGizmos = false;
	gizmoManager.clearGizmoOnEmptyPointerEvent = false;

	let gizmoMode = "translate"; // "translate" | "rotate" | "scale"
	let gizmoSpace = "world"; // "world" | "local"
	let snapEnabled = false;
	let gridVisible = true;
	let editing = true;
	let selected = null;
	let isDragging = false;
	let dragStartScale = 1;
	let dragIsProp = false;
	let lastDragEndTime = 0;
	const hookedGizmos = new WeakSet();

	function readDummyTransform() {
		const quat = dummy.rotationQuaternion ?? Quaternion.Identity();
		const euler = quat.toEulerAngles();
		const maxScale = adapter.profile === "lobby" ? 10 : 12;
		const s = clamp(dummy.scaling.x, 0.05, maxScale);
		return {
			x: dummy.position.x,
			y: dummy.position.y,
			z: dummy.position.z,
			pitch: euler.x,
			yaw: euler.y,
			roll: euler.z,
			scale: s,
		};
	}

	function syncHighlightFromDummy() {
		if (!highlightRoot || !highlightRoot.isEnabled()) return;
		highlightRoot.position.copyFrom(dummy.position);
		if (!highlightRoot.rotationQuaternion) {
			highlightRoot.rotationQuaternion = Quaternion.Identity();
		}
		if (dummy.rotationQuaternion) {
			highlightRoot.rotationQuaternion.copyFrom(dummy.rotationQuaternion);
		}
		highlightRoot.scaling.copyFrom(dummy.scaling);
	}

	function handleGizmoDrag() {
		if (!selected || !isDragging) return;
		if (gizmoMode === "scale") {
			const sx = dummy.scaling.x;
			const sy = dummy.scaling.y;
			const sz = dummy.scaling.z;
			const ref = dragStartScale;
			let chosen = sx;
			if (Math.abs(sy - ref) > Math.abs(chosen - ref)) chosen = sy;
			if (Math.abs(sz - ref) > Math.abs(chosen - ref)) chosen = sz;
			const maxScale = adapter.profile === "lobby" ? 10 : 12;
			const clamped = clamp(chosen, 0.05, maxScale);
			dummy.scaling.set(clamped, clamped, clamped);
		}
		const transform = readDummyTransform();
		syncHighlightFromDummy();
		if (dragIsProp && onPropDragLive) {
			onPropDragLive(selected, transform);
		}
		adapter.events.emit("live-transform", { id: selected, ...transform });
	}

	function hookGizmo(gizmo, kind) {
		if (!gizmo || hookedGizmos.has(gizmo)) return;
		hookedGizmos.add(gizmo);

		gizmo.onDragStartObservable.add(() => {
			if (!selected) return;
			isDragging = true;
			dragStartScale = dummy.scaling.x || 1;
			const docObj = adapter.lastSnapshot?.editor?.objects?.find(
				(o) => o.id === selected,
			);
			dragIsProp = docObj?.type === "prop";
			onBusy?.(true);
			if (dragIsProp && onPropDragStart) {
				onPropDragStart(selected);
			}
		});

		const subGizmos = [
			gizmo.xGizmo,
			gizmo.yGizmo,
			gizmo.zGizmo,
			gizmo.xPlaneGizmo,
			gizmo.yPlaneGizmo,
			gizmo.zPlaneGizmo,
			gizmo.uniformScaleGizmo,
		].filter(Boolean);

		for (const sub of subGizmos) {
			sub.dragBehavior?.onDragObservable?.add(handleGizmoDrag);
		}

		gizmo.onDragEndObservable.add(async () => {
			const wasDragging = isDragging;
			isDragging = false;
			lastDragEndTime = performance.now();
			onBusy?.(false);
			if (!wasDragging || !selected) return;

			const targetId = selected;
			const transform = readDummyTransform();

			if (dragIsProp && onCommitPropTransform) {
				try {
					await onCommitPropTransform(targetId, transform);
				} catch (err) {
					adapter.events.emit("command", err.message);
				}
				if (selected === targetId) select(targetId);
				return;
			}

			const d = adapter.exportMap();
			const o = d.editor?.objects?.find((item) => item.id === targetId);
			if (!o) return;
			Object.assign(o, transform);
			try {
				await adapter.loadMap(d, { propagateGroups: true });
			} catch (error) {
				adapter.events.emit("command", error.message);
			}
			if (selected === targetId) select(targetId);
		});

		if (kind === "rotate") {
			// Ensure all 3 rotation axes (X pitch, Y yaw, Z roll) are active
			gizmo.xGizmo.isEnabled = true;
			gizmo.yGizmo.isEnabled = true;
			gizmo.zGizmo.isEnabled = true;
		}
	}

	function applyGizmoConfig() {
		gizmoManager.positionGizmoEnabled = editing && gizmoMode === "translate";
		gizmoManager.rotationGizmoEnabled = editing && gizmoMode === "rotate";
		gizmoManager.scaleGizmoEnabled = editing && gizmoMode === "scale";

		const pg = gizmoManager.gizmos.positionGizmo;
		if (pg) {
			pg.updateGizmoRotationToMatchAttachedMesh = gizmoSpace === "local";
			pg.snapDistance = snapEnabled ? 1 : 0;
			pg.scaleRatio = 1.15;
			hookGizmo(pg, "translate");
		}
		const rg = gizmoManager.gizmos.rotationGizmo;
		if (rg) {
			rg.updateGizmoRotationToMatchAttachedMesh = gizmoSpace === "local";
			rg.snapDistance = snapEnabled ? Math.PI / 12 : 0;
			rg.scaleRatio = 1.15;
			hookGizmo(rg, "rotate");
		}
		const sg = gizmoManager.gizmos.scaleGizmo;
		if (sg) {
			sg.updateGizmoRotationToMatchAttachedMesh = true;
			sg.snapDistance = snapEnabled ? 0.1 : 0;
			sg.scaleRatio = 1.15;
			hookGizmo(sg, "scale");
		}
	}

	function setGizmoMode(nextMode) {
		const normalized =
			{ move: "translate", translate: "translate", rotate: "rotate", scale: "scale" }[
				nextMode
			] ?? "translate";
		gizmoMode = normalized;
		applyGizmoConfig();
		if (editing && selected) {
			gizmoManager.attachToNode(dummy);
		}
		emitGizmoState();
	}

	function emitGizmoState() {
		adapter.events.emit("gizmo-state", {
			mode: gizmoMode,
			space: gizmoSpace,
			snap: snapEnabled,
			grid: gridVisible,
		});
	}

	applyGizmoConfig();

	// ── Glowing Selection Outline (HighlightLayer) ──────────────────────────
	let highlightLayer = null;
	try {
		highlightLayer = new HighlightLayer("editorSelectionHL", scene, {
			mainTextureRatio: 0.5,
			blurHorizontalSize: 1.5,
			blurVerticalSize: 1.5,
		});
		highlightLayer.innerGlow = false;
		highlightLayer.outerGlow = true;
	} catch {
		highlightLayer = null;
	}

	const highlightColor = Color3.FromHexString("#d946ef");
	const highlightSecondaryColor = Color3.FromHexString("#38bdf8");
	const highlightRoot = new TransformNode("editorHighlightRoot", scene);
	highlightRoot.rotationQuaternion = Quaternion.Identity();
	highlightRoot.setEnabled(false);

	const highlightMaskMat = new StandardMaterial("editorHighlightMaskMat", scene);
	highlightMaskMat.disableLighting = true;
	highlightMaskMat.disableColorWrite = true;
	highlightMaskMat.disableDepthWrite = true;
	highlightMaskMat.backFaceCulling = false;

	const fallbackBoxMat = new StandardMaterial("editorHighlightFallbackMat", scene);
	fallbackBoxMat.emissiveColor = highlightSecondaryColor;
	fallbackBoxMat.disableLighting = true;
	fallbackBoxMat.wireframe = true;
	fallbackBoxMat.alpha = 0.75;

	let highlightProxyMeshes = [];
	let highlightedDirectMeshes = [];

	function clearSelectionHighlight() {
		for (const m of highlightProxyMeshes) {
			highlightLayer?.removeMesh(m);
			if (!m.isDisposed()) m.dispose(false, false);
		}
		highlightProxyMeshes = [];
		for (const m of highlightedDirectMeshes) {
			if (!m.isDisposed()) highlightLayer?.removeMesh(m);
		}
		highlightedDirectMeshes = [];
		highlightRoot.setEnabled(false);
	}

	function buildSelectionHighlight(o) {
		clearSelectionHighlight();
		if (!o || !editing) return;

		highlightRoot.position.set(o.x, o.y, o.z);
		highlightRoot.rotationQuaternion = Quaternion.RotationYawPitchRoll(
			o.yaw ?? 0,
			o.pitch ?? 0,
			o.roll ?? 0,
		);
		highlightRoot.scaling.set(o.scale ?? 1, o.scale ?? 1, o.scale ?? 1);
		highlightRoot.setEnabled(true);

		// Case 1: Map thin-instanced prop — clone lightweight proxy meshes sharing batch geometry
		if (o.type === "prop" && adapter.profile === "map") {
			const assetId = o.properties?.assetId;
			const group = getWorld?.()?.metadata?.cityAssetManager?.groupsByAsset?.get(
				assetId,
			);
			const seenGeoms = new Set();
			if (group) {
				for (const batchMesh of group.getChildMeshes(true)) {
					if (!batchMesh.geometry) continue;
					const geomId = batchMesh.geometry.id;
					if (seenGeoms.has(geomId)) continue;
					seenGeoms.add(geomId);

					const proxy = new Mesh(`hl_${o.id}_${seenGeoms.size}`, scene);
					batchMesh.geometry.applyToMesh(proxy);
					proxy.material = highlightMaskMat;
					proxy.useVertexColors = false;
					proxy.isPickable = false;
					proxy.receiveShadows = false;
					const srcMat =
						batchMesh.metadata?.sourceMatrixWorld ?? Matrix.IdentityReadOnly;
					composeLocalFromWorldMatrix(proxy, srcMat);
					proxy.parent = highlightRoot;
					highlightLayer?.addMesh(proxy, highlightColor);
					highlightProxyMeshes.push(proxy);
				}
			}
			if (highlightProxyMeshes.length) return;
		}

		// Case 2: Lobby prop (direct scene node)
		if (o.type === "prop" && lobbyProps?.has?.(o.id)) {
			const node = lobbyProps.get(o.id);
			const meshes = node?.getChildMeshes ? node.getChildMeshes(false) : [];
			for (const m of meshes) {
				if (m.getTotalVertices?.() > 0) {
					highlightLayer?.addMesh(m, highlightColor);
					highlightedDirectMeshes.push(m);
				}
			}
			if (highlightedDirectMeshes.length) {
				highlightRoot.setEnabled(false);
				return;
			}
		}

		// Fallback wireframe glowing box for markers or loading props
		const box = MeshBuilder.CreateBox(`hl_fallback_${o.id}`, { size: 2 }, scene);
		box.material = fallbackBoxMat;
		box.position.y = 1;
		box.isPickable = false;
		box.parent = highlightRoot;
		highlightLayer?.addMesh(box, highlightSecondaryColor);
		highlightProxyMeshes.push(box);
	}

	// ── 3D Holographic Placement Ghost ──────────────────────────────────────
	const ghostRoot = new TransformNode("editorPlacementGhost", scene);
	ghostRoot.setEnabled(false);

	const ghostMat = new StandardMaterial("editorGhostMat", scene);
	ghostMat.diffuseColor = Color3.FromHexString("#38bdf8");
	ghostMat.emissiveColor = Color3.FromHexString("#0284c7");
	ghostMat.specularColor = Color3.Black();
	ghostMat.alpha = 0.52;
	ghostMat.backFaceCulling = false;
	ghostMat.disableDepthWrite = true;

	const ghostBoxMat = new StandardMaterial("editorGhostBoxMat", scene);
	ghostBoxMat.emissiveColor = Color3.FromHexString("#38bdf8");
	ghostBoxMat.disableLighting = true;
	ghostBoxMat.wireframe = true;
	ghostBoxMat.alpha = 0.4;

	const ghostBox = MeshBuilder.CreateBox("editorGhostBox", { size: 1 }, scene);
	ghostBox.material = ghostBoxMat;
	ghostBox.isPickable = false;
	ghostBox.parent = ghostRoot;

	const ghostContainerCache = new Map();
	let ghostAsset = null;
	let placementAsset = null;
	let ghostYaw = 0;
	let ghostInstanceNodes = [];

	function clearGhostModel() {
		for (const node of ghostInstanceNodes) {
			if (!node.isDisposed()) node.dispose(false, false);
		}
		ghostInstanceNodes = [];
	}

	async function setGhostAsset(asset) {
		ghostAsset = asset;
		clearGhostModel();
		ghostRoot.setEnabled(Boolean(asset));
		if (!asset) return;

		ghostBox.scaling.set(asset.size.x, asset.size.y, asset.size.z);
		ghostBox.position.y = asset.size.y / 2;
		ghostRoot.rotationQuaternion = Quaternion.RotationYawPitchRoll(ghostYaw, 0, 0);

		const url = `/environment/${asset.id}.glb?v=${asset.packSha256?.slice(0, 12) ?? asset.sha256.slice(0, 12)}`;
		let containerPromise = ghostContainerCache.get(url);
		if (!containerPromise) {
			containerPromise = SceneLoader.LoadAssetContainerAsync(
				"",
				url,
				scene,
				undefined,
				".glb",
			).catch((err) => {
				ghostContainerCache.delete(url);
				throw err;
			});
			ghostContainerCache.set(url, containerPromise);
		}

		try {
			const container = await containerPromise;
			if (ghostAsset?.id !== asset.id || scene.isDisposed) return;
			const instantiated = container.instantiateModelsToScene(
				(name) => `ghost_${asset.id}_${name}`,
				false,
			);
			for (const root of instantiated.rootNodes) {
				root.parent = ghostRoot;
				ghostInstanceNodes.push(root);
				for (const m of root.getChildMeshes(false)) {
					m.useVertexColors = false;
					m.material = ghostMat;
					m.isPickable = false;
					m.receiveShadows = false;
				}
			}
		} catch {
			// Retain wireframe ghost box if GLB fails to load
		}
	}

	adapter.events.on("asset-ghost", (asset) => {
		if (!placementAsset) void setGhostAsset(asset);
	});
	adapter.events.on("placement-mode", (asset) => {
		placementAsset = asset;
		ghostYaw = 0;
		void setGhostAsset(asset);
	});

	// ── Ground Grid (Babylon CreateLineSystem) ──────────────────────────────
	function createGroundGrid() {
		const half = 600;
		const step = 20;
		const lines = [];
		for (let i = -half; i <= half; i += step) {
			lines.push([new Vector3(i, 0.08, -half), new Vector3(i, 0.08, half)]);
			lines.push([new Vector3(-half, 0.08, i), new Vector3(half, 0.08, i)]);
		}
		const lineSystem = MeshBuilder.CreateLineSystem(
			"editorGroundGrid",
			{ lines },
			scene,
		);
		lineSystem.color = Color3.FromHexString("#38bdf8");
		lineSystem.alpha = 0.22;
		lineSystem.isPickable = false;
		lineSystem.isVisible = gridVisible;
		return lineSystem;
	}
	const grid = createGroundGrid();

	adapter.tools.register("grid", () => {
		gridVisible = !gridVisible;
		grid.isVisible = editing && gridVisible;
		emitGizmoState();
	});

	// ── Storm Preview Ring ──────────────────────────────────────────────────
	const stormMat = new StandardMaterial("editorStormMat", scene);
	stormMat.emissiveColor = Color3.FromHexString("#c084fc");
	stormMat.disableLighting = true;
	stormMat.alpha = 0.85;
	stormMat.backFaceCulling = false;

	const stormPreview = MeshBuilder.CreateTorus(
		"editorStormPreview",
		{ diameter: 2, thickness: 0.015, tessellation: 96 },
		scene,
	);
	stormPreview.material = stormMat;
	stormPreview.isPickable = false;
	stormPreview.isVisible = false;
	stormPreview.renderingGroupId = 1;
	let stormStart = 0;

	adapter.tools.register("storm-preview", () => {
		stormPreview.isVisible = !stormPreview.isVisible;
		stormStart = performance.now();
	});

	// ── Measurement Ruler ───────────────────────────────────────────────────
	let measuring = false;
	let measureStart = null;
	let rulerMesh = null;

	function setRulerLine(a, b) {
		if (rulerMesh && !rulerMesh.isDisposed()) rulerMesh.dispose();
		rulerMesh = null;
		if (!a || !b) return;
		rulerMesh = MeshBuilder.CreateLines(
			"editorRuler",
			{
				points: [
					new Vector3(a.x, a.y + 0.3, a.z),
					new Vector3(b.x, b.y + 0.3, b.z),
				],
			},
			scene,
		);
		rulerMesh.color = Color3.FromHexString("#ffb830");
		rulerMesh.isPickable = false;
		rulerMesh.renderingGroupId = 2;
	}

	adapter.tools.register("measure", () => {
		measuring = !measuring;
		measureStart = null;
		if (!measuring) setRulerLine(null, null);
		adapter.events.emit(
			"command",
			measuring ? "Click two ground points to measure" : "Measure disabled",
		);
	});

	// ── Lobby Camera Orbit Support ──────────────────────────────────────────
	let lobbyOrbitCam = null;
	const originalLobbyCam = camera;
	if (adapter.profile === "lobby") {
		adapter.tools.register("camera-orbit", () => {
			originalLobbyCam.metadata = originalLobbyCam.metadata ?? {};
			originalLobbyCam.userData = originalLobbyCam.metadata;
			originalLobbyCam.metadata.editorOverride = true;
			if (!lobbyOrbitCam) {
				lobbyOrbitCam = new ArcRotateCamera(
					"lobbyOrbitCam",
					Math.PI / 2,
					Math.PI / 2.6,
					14,
					new Vector3(0, 1, 0),
					scene,
				);
				lobbyOrbitCam.minZ = 0.1;
				lobbyOrbitCam.maxZ = 400;
			}
			lobbyOrbitCam.attachControl(domCanvas, true);
			scene.activeCamera = lobbyOrbitCam;
			camera = lobbyOrbitCam;
		});
		adapter.tools.register("camera-fly", () => {
			if (lobbyOrbitCam) lobbyOrbitCam.detachControl();
			originalLobbyCam.metadata = originalLobbyCam.metadata ?? {};
			originalLobbyCam.userData = originalLobbyCam.metadata;
			originalLobbyCam.metadata.editorOverride = false;
			scene.activeCamera = originalLobbyCam;
			camera = originalLobbyCam;
		});
		adapter.events.on("camera-focus", (target) => {
			if (lobbyOrbitCam && scene.activeCamera === lobbyOrbitCam) {
				lobbyOrbitCam.setTarget(new Vector3(target.x, target.y, target.z));
			} else if (camera?.setTarget) {
				camera.setTarget(new Vector3(target.x, target.y, target.z));
			}
		});
	}

	// ── Raycasting & Picking Helpers ────────────────────────────────────────
	function pointerCoords(clientX, clientY) {
		const rect = domCanvas.getBoundingClientRect();
		if (document.pointerLockElement === domCanvas) {
			return { x: rect.width / 2, y: rect.height / 2, rect };
		}
		return {
			x: clientX - rect.left,
			y: clientY - rect.top,
			rect,
		};
	}

	function raycastGround(clientX, clientY) {
		if (!domCanvas || !camera) return null;
		const { x, y } = pointerCoords(clientX, clientY);
		const ray = scene.createPickingRay(x, y, Matrix.Identity(), camera);
		const dir = ray.direction;
		const origin = ray.origin;

		if (adapter.profile === "map") {
			if (Math.abs(dir.y) < 0.015) return null;
			let dist = -origin.y / dir.y;
			const p = new Vector3();
			for (let i = 0; i < 6; i++) {
				p.set(origin.x + dir.x * dist, origin.y + dir.y * dist, origin.z + dir.z * dist);
				dist = (terrainHeight(p.x, p.z) - origin.y) / dir.y;
			}
			if (dist < 0 || dist > 2400) return null;
			p.set(origin.x + dir.x * dist, 0, origin.z + dir.z * dist);
			p.y = terrainHeight(p.x, p.z);
			return p;
		}

		if (Math.abs(dir.y) < 0.005) return null;
		const dist = -origin.y / dir.y;
		if (dist < 0 || dist > 1000) return null;
		return new Vector3(origin.x + dir.x * dist, 0, origin.z + dir.z * dist);
	}

	function ensureThinPickingEnabled() {
		const groups = getWorld?.()?.metadata?.cityAssetManager?.groupsByAsset;
		if (!groups) return;
		for (const group of groups.values()) {
			for (const m of group.getChildMeshes(true)) {
				if (m.metadata?.placements && !m.thinInstanceEnablePicking) {
					m.thinInstanceEnablePicking = true;
				}
			}
		}
	}

	function objectAt(e) {
		if (!domCanvas || !camera) return null;
		ensureThinPickingEnabled();
		const { x, y } = pointerCoords(e.clientX, e.clientY);
		const doc = adapter.lastSnapshot?.editor ?? adapter.exportMap().editor;

		const pick = scene.pick(
			x,
			y,
			(mesh) => {
				if (!mesh.isEnabled() || !mesh.isVisible) return false;
				if (mesh.metadata?.placements) return true;
				for (let n = mesh; n; n = n.parent) {
					if (n.metadata?.editorObject || n.userData?.editorObject) return true;
				}
				return false;
			},
			false,
			camera,
		);

		if (!pick?.hit || !pick.pickedMesh) return null;

		let id = null;
		const placements = pick.pickedMesh.metadata?.placements;
		if (placements && pick.thinInstanceIndex >= 0) {
			id = placements[pick.thinInstanceIndex]?.id ?? null;
		}
		if (!id) {
			for (let n = pick.pickedMesh; n; n = n.parent) {
				id = n.metadata?.editorObject ?? n.userData?.editorObject ?? null;
				if (id) break;
			}
		}
		if (!id) return null;
		const object = doc?.objects?.find((o) => o.id === id);
		if (!object) return null;
		const layer = doc.layers?.find((l) => l.id === object.layer);
		if (layer?.locked || layer?.visible === false) return null;
		return object;
	}

	function selectObject(id) {
		adapter.events.emit("select", id);
		adapter.events.emit("selection-set", id ? [id] : []);
	}

	function select(id) {
		selected = id ?? null;
		if (!selected) {
			gizmoManager.attachToNode(null);
			clearSelectionHighlight();
			onSelectProp?.(null);
			return;
		}
		const d = adapter.lastSnapshot ?? adapter.exportMap();
		const o = d.editor?.objects?.find((item) => item.id === selected);
		if (!o) {
			selected = null;
			gizmoManager.attachToNode(null);
			clearSelectionHighlight();
			onSelectProp?.(null);
			return;
		}

		onSelectProp?.(o.type === "prop" ? o.id : null);

		dummy.position.set(o.x, o.y, o.z);
		dummy.rotationQuaternion = Quaternion.RotationYawPitchRoll(
			o.yaw ?? 0,
			o.pitch ?? 0,
			o.roll ?? 0,
		);
		const s = o.scale ?? 1;
		dummy.scaling.set(s, s, s);

		applyGizmoConfig();
		if (editing) {
			gizmoManager.attachToNode(dummy);
			buildSelectionHighlight(o);
		} else {
			gizmoManager.attachToNode(null);
			clearSelectionHighlight();
		}
	}

	// ── Registered Viewport Tools ───────────────────────────────────────────
	adapter.tools.register("move", () => setGizmoMode("translate"));
	adapter.tools.register("rotate", () => setGizmoMode("rotate"));
	adapter.tools.register("scale", () => setGizmoMode("scale"));

	adapter.tools.register("space", () => {
		gizmoSpace = gizmoSpace === "world" ? "local" : "world";
		applyGizmoConfig();
		emitGizmoState();
	});

	adapter.tools.register("snap", () => {
		snapEnabled = !snapEnabled;
		applyGizmoConfig();
		emitGizmoState();
	});

	adapter.tools.register("surface-snap", async () => {
		if (!selected) return;
		const d = adapter.exportMap();
		const o = d.editor?.objects?.find((item) => item.id === selected);
		if (!o) return;
		const groundY = adapter.profile === "map" ? terrainHeight(o.x, o.z) : 0;
		if (o.type === "prop" && onCommitPropTransform) {
			await onCommitPropTransform(o.id, {
				x: o.x,
				y: groundY,
				z: o.z,
				pitch: o.pitch ?? 0,
				yaw: o.yaw ?? 0,
				roll: o.roll ?? 0,
				scale: o.scale ?? 1,
			});
			select(selected);
			adapter.events.emit("command", "Snapped to ground");
			return;
		}
		o.y = groundY;
		await adapter.loadMap(d, { propagateGroups: true });
		select(selected);
		adapter.events.emit("command", "Snapped to ground");
	});

	adapter.tools.register("focus", () => {
		if (!selected || !camera) return;
		const d = adapter.lastSnapshot ?? adapter.exportMap();
		const o = d.editor?.objects?.find((item) => item.id === selected);
		if (!o) return;
		const target = new Vector3(o.x, o.y, o.z);
		camera.position.set(o.x + 16, o.y + 11, o.z + 16);
		if (camera.setTarget) camera.setTarget(target);
		adapter.events.emit("camera-focus", o);
	});

	adapter.tools.register("thumbnail", () => {
		if (!domCanvas) return;
		scene.render();
		const data = domCanvas.toDataURL("image/png");
		const a = document.createElement("a");
		a.href = data;
		a.download = `${adapter.profile}-${Date.now()}.png`;
		a.click();
	});

	if (adapter.profile !== "map") {
		adapter.tools.register("camera-top", () => {
			if (!camera) return;
			camera.position.set(0, 60, 0.01);
			camera.setTarget?.(Vector3.Zero());
		});
	}

	for (const [name, offset] of [
		["front-view", [0, 10, 35]],
		["side-view", [35, 10, 0]],
	]) {
		adapter.tools.register(name, () => {
			const target = (
				adapter.lastSnapshot ?? adapter.exportMap()
			).editor?.objects?.find((o) => o.id === selected) ?? { x: 0, y: 0, z: 0 };
			if (camera) {
				camera.position.set(
					target.x + offset[0],
					target.y + offset[1],
					target.z + offset[2],
				);
				camera.setTarget?.(new Vector3(target.x, target.y, target.z));
			}
			adapter.events.emit("camera-focus", target);
		});
	}

	adapter.tools.register("top", () => {
		if (adapter.profile === "lobby" && originalLobbyCam) {
			originalLobbyCam.metadata = originalLobbyCam.metadata ?? {};
			originalLobbyCam.userData = originalLobbyCam.metadata;
			originalLobbyCam.metadata.editorOverride = true;
		}
		const p = getPosition?.() ?? camera?.position ?? Vector3.Zero();
		if (camera) {
			camera.position.set(p.x, 320, p.z + 0.01);
			camera.setTarget?.(new Vector3(p.x, 0, p.z));
			adapter.events.emit("camera-focus", { x: p.x, y: 0, z: p.z });
		}
	});

	adapter.tools.register("place-here", async () => {
		if (!selected) return;
		const p = getPosition?.() ?? camera?.position ?? Vector3.Zero();
		const d = adapter.exportMap();
		const o = d.editor?.objects?.find((item) => item.id === selected);
		if (!o) return;
		const y = adapter.profile === "map" ? terrainHeight(p.x, p.z) : 0;
		if (o.type === "prop" && onCommitPropTransform) {
			await onCommitPropTransform(o.id, {
				x: p.x,
				y,
				z: p.z,
				pitch: o.pitch ?? 0,
				yaw: o.yaw ?? 0,
				roll: o.roll ?? 0,
				scale: o.scale ?? 1,
			});
			select(selected);
			return;
		}
		Object.assign(o, { x: p.x, y, z: p.z });
		await adapter.loadMap(d, { propagateGroups: true });
		select(selected);
	});

	// ── Pointer & Canvas Interactions ───────────────────────────────────────
	const onMeasureDown = (e) => {
		if (!measuring || e.button !== 0) return;
		e.stopImmediatePropagation();
		const p = raycastGround(e.clientX, e.clientY);
		if (!p) return;
		if (!measureStart) {
			measureStart = p.clone();
			adapter.events.emit("command", "Now click the second point…");
		} else {
			const dist = Vector3.Distance(measureStart, p);
			setRulerLine(measureStart, p);
			adapter.events.emit(
				"command",
				`Measured: ${dist.toFixed(2)} m (Δx ${(p.x - measureStart.x).toFixed(1)} Δz ${(p.z - measureStart.z).toFixed(1)})`,
			);
			measureStart = null;
		}
	};
	domCanvas.addEventListener("pointerdown", onMeasureDown, true);

	let rightDown = null;
	let leftDown = null;
	const onPointerDown = (e) => {
		if (e.button === 2) rightDown = { x: e.clientX, y: e.clientY };
		if (e.button === 0) leftDown = { x: e.clientX, y: e.clientY };
	};
	domCanvas.addEventListener("pointerdown", onPointerDown);

	const onPointerMove = (e) => {
		const p = raycastGround(e.clientX, e.clientY);
		if (p) {
			adapter.cursor = { x: p.x, z: p.z };
			if (ghostRoot.isEnabled()) {
				ghostRoot.position.set(p.x, p.y, p.z);
			}
		}
	};
	domCanvas.addEventListener("pointermove", onPointerMove);

	const onWheel = (e) => {
		if (!placementAsset) return;
		e.preventDefault();
		e.stopImmediatePropagation();
		ghostYaw += e.deltaY > 0 ? Math.PI / 12 : -Math.PI / 12;
		ghostRoot.rotationQuaternion = Quaternion.RotationYawPitchRoll(ghostYaw, 0, 0);
	};
	domCanvas.addEventListener("wheel", onWheel, { passive: false });

	const onClick = (e) => {
		if (!editing || e.button !== 0) return;
		if (performance.now() - lastDragEndTime < 180 || isDragging) return;
		if (
			leftDown &&
			Math.hypot(e.clientX - leftDown.x, e.clientY - leftDown.y) > 6
		) {
			return;
		}
		if (placementAsset) {
			const p = raycastGround(e.clientX, e.clientY);
			if (p) {
				adapter.tools.run(
					"asset-place",
					placementAsset.id,
					p.x,
					p.z,
					ghostYaw,
				);
			}
			return;
		}
		if (canSelect && !canSelect()) return;
		const object = objectAt(e);
		if (object) {
			selectObject(object.id);
		} else {
			selectObject(null);
		}
	};
	domCanvas.addEventListener("click", onClick, false);

	const onContextMenu = (e) => {
		if (!editing || document.pointerLockElement === domCanvas) return;
		e.preventDefault();
		if (placementAsset) {
			adapter.events.emit("placement-mode", null);
			return;
		}
		if (
			rightDown &&
			Math.hypot(e.clientX - rightDown.x, e.clientY - rightDown.y) > 5
		) {
			return;
		}
		const object = objectAt(e);
		if (!object) return;
		selectObject(object.id);
		adapter.events.emit("context", { x: e.clientX, y: e.clientY });
	};
	domCanvas.addEventListener("contextmenu", onContextMenu);

	// Drag-and-drop from Bottom Prop Drawer
	const onDragOver = (e) => {
		e.preventDefault();
		e.dataTransfer.dropEffect = "copy";
		const p = raycastGround(e.clientX, e.clientY);
		if (p && ghostRoot.isEnabled()) {
			ghostRoot.position.set(p.x, p.y, p.z);
		}
	};
	const onDrop = (e) => {
		e.preventDefault();
		const id = e.dataTransfer.getData("application/x-wv-asset");
		if (!id) return;
		const p = raycastGround(e.clientX, e.clientY);
		if (p) adapter.tools.run("asset-place", id, p.x, p.z, ghostYaw);
		adapter.events.emit("asset-ghost", null);
	};
	domCanvas.addEventListener("dragover", onDragOver);
	domCanvas.addEventListener("drop", onDrop);

	// Shift+Alt+Drag marquee multi-select (keeps bare [LALT] free for Snap To Ground)
	const box = document.createElement("div");
	box.style.cssText =
		"position:fixed;border:1px dashed #38bdf8;background:rgba(56,189,248,0.12);pointer-events:none;z-index:72;display:none;";
	document.body.append(box);
	let boxStart = null;

	const onBoxDown = (e) => {
		if (!editing || !e.altKey || !e.shiftKey || e.button !== 0) return;
		e.stopImmediatePropagation();
		boxStart = { x: e.clientX, y: e.clientY };
		box.style.display = "block";
		domCanvas.setPointerCapture(e.pointerId);
	};
	const onBoxMove = (e) => {
		if (!boxStart) return;
		Object.assign(box.style, {
			left: Math.min(e.clientX, boxStart.x) + "px",
			top: Math.min(e.clientY, boxStart.y) + "px",
			width: Math.abs(e.clientX - boxStart.x) + "px",
			height: Math.abs(e.clientY - boxStart.y) + "px",
		});
	};
	const onBoxUp = (e) => {
		if (!boxStart) return;
		const rect = domCanvas.getBoundingClientRect();
		const minX = Math.min(boxStart.x, e.clientX);
		const maxX = Math.max(boxStart.x, e.clientX);
		const minY = Math.min(boxStart.y, e.clientY);
		const maxY = Math.max(boxStart.y, e.clientY);
		const ids = [];
		const vp = new Viewport(0, 0, rect.width, rect.height);
		const transformMat = scene.getTransformMatrix();
		for (const o of adapter.lastSnapshot?.editor?.objects ?? []) {
			const proj = Vector3.Project(
				new Vector3(o.x, o.y, o.z),
				Matrix.Identity(),
				transformMat,
				vp,
			);
			const sx = rect.left + proj.x;
			const sy = rect.top + proj.y;
			if (
				proj.z >= 0 &&
				proj.z <= 1 &&
				sx >= minX &&
				sx <= maxX &&
				sy >= minY &&
				sy <= maxY
			) {
				ids.push(o.id);
			}
		}
		adapter.events.emit("selection-set", ids);
		boxStart = null;
		box.style.display = "none";
	};
	domCanvas.addEventListener("pointerdown", onBoxDown, true);
	domCanvas.addEventListener("pointermove", onBoxMove);
	domCanvas.addEventListener("pointerup", onBoxUp);

	// ── Event Subscriptions (Zero Polling for Markers) ──────────────────────
	adapter.events.on("select", select);
	adapter.events.on("change", () => {
		markers.update();
		if (selected && !isDragging) select(selected);
	});
	markers.update();

	adapter.events.on("camera", (next) => {
		camera = next;
		if (scene.activeCamera !== next) {
			scene.activeCamera = next;
		}
	});

	adapter.events.on("state", (state) => {
		editing = state === "Editing";
		grid.isVisible = editing && gridVisible;
		applyGizmoConfig();
		if (!editing) {
			gizmoManager.attachToNode(null);
			clearSelectionHighlight();
		} else if (selected) {
			select(selected);
		}
		onMode?.(state);
	});

	// Storm animation via Babylon before-render observable
	const renderObserver = scene.onBeforeRenderObservable.add(() => {
		if (stormPreview.isVisible) {
			const phase = editorStorm(((performance.now() - stormStart) / 1000) * 5);
			if (phase) {
				stormPreview.position.set(phase.x, 1, phase.z);
				const r = Math.max(0.1, phase.radius);
				stormPreview.scaling.set(r, 1, r);
			}
		}
	});

	emitGizmoState();

	return {
		select,
		setGizmoMode,
		getGizmoState: () => ({
			mode: gizmoMode,
			space: gizmoSpace,
			snap: snapEnabled,
			grid: gridVisible,
		}),
		get isDragging() {
			return isDragging;
		},
		get placementActive() {
			return Boolean(placementAsset);
		},
		dispose() {
			scene.onBeforeRenderObservable.remove(renderObserver);
			domCanvas.removeEventListener("pointerdown", onMeasureDown, true);
			domCanvas.removeEventListener("pointerdown", onPointerDown);
			domCanvas.removeEventListener("pointermove", onPointerMove);
			domCanvas.removeEventListener("wheel", onWheel);
			domCanvas.removeEventListener("click", onClick, false);
			domCanvas.removeEventListener("contextmenu", onContextMenu);
			domCanvas.removeEventListener("dragover", onDragOver);
			domCanvas.removeEventListener("drop", onDrop);
			domCanvas.removeEventListener("pointerdown", onBoxDown, true);
			domCanvas.removeEventListener("pointermove", onBoxMove);
			domCanvas.removeEventListener("pointerup", onBoxUp);
			clearSelectionHighlight();
			highlightLayer?.dispose();
			highlightMaskMat.dispose();
			fallbackBoxMat.dispose();
			highlightRoot.dispose();
			clearGhostModel();
			for (const p of ghostContainerCache.values()) {
				p.then((c) => c.dispose()).catch(() => {});
			}
			ghostContainerCache.clear();
			ghostBox.dispose();
			ghostBoxMat.dispose();
			ghostMat.dispose();
			ghostRoot.dispose();
			lobbyOrbitCam?.dispose();
			stormPreview.dispose();
			stormMat.dispose();
			setRulerLine(null, null);
			markers.dispose();
			gizmoManager.dispose();
			grid.dispose();
			dummy.dispose();
			box.remove();
			void babylonEngine;
		},
	};
}
