import {
	Color3,
	Matrix,
	MeshBuilder,
	Quaternion,
	StandardMaterial,
	Vector3,
} from "@babylonjs/core";
import { CITY_ASSETS } from "../shared/city-assets.js";
import {
	emptyMapEdits,
	getMapEdits,
	setMapEdits,
} from "../shared/map-edit-state.js";
import { validateMapEdits } from "../shared/map-edit-validation.js";
import {
	chunkKeyAt,
	getMapRoads,
	MAP_ROADS,
	REGIONS,
	regionAt,
} from "../shared/region-map.js";
import {
	applyWorldEdits,
	BASE_OBSTACLES,
	OBSTACLES,
	SCENERY_HALF,
	terrainHeight,
	updateSingleObstacle,
} from "../shared/world.js";
import { EditorAdapter } from "./editor/core.js";
import { installPlaytest } from "./editor/playtest.js";
import { mountEditorShell } from "./editor/shell.js";
import { attachEditorViewport } from "./editor/viewport.js";

const paintTextures = ["grass", "sand", "rock", "snow"];
const terrainTools = [
	"raise",
	"lower",
	"flatten",
	"smooth",
	"noise",
	"erase-terrain",
];
const chunkTools = ["remove-chunk", "restore-chunk"];

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const clone = (value) => structuredClone(value);

const _pos = new Vector3();
const _quat = new Quaternion();
const _scale = new Vector3();
const _mat = new Matrix();

function propAssetDiff(prevEdits, nextEdits) {
	const changed = new Set();
	const prevProps = prevEdits.props ?? {};
	const nextProps = nextEdits.props ?? {};
	const baseById = new Map(BASE_OBSTACLES.map((o) => [o.id, o]));
	const prevAdded = new Map((prevEdits.added ?? []).map((o) => [o.id, o]));
	const nextAdded = new Map((nextEdits.added ?? []).map((o) => [o.id, o]));

	for (const [id, item] of prevAdded) {
		const next = nextAdded.get(id);
		if (!next || JSON.stringify(item) !== JSON.stringify(next)) {
			changed.add(item.assetId);
			if (next) changed.add(next.assetId);
		}
	}
	for (const [id, item] of nextAdded) {
		if (!prevAdded.has(id)) changed.add(item.assetId);
	}
	const propIds = new Set([...Object.keys(prevProps), ...Object.keys(nextProps)]);
	for (const id of propIds) {
		if (JSON.stringify(prevProps[id]) !== JSON.stringify(nextProps[id])) {
			const assetId =
				baseById.get(id)?.assetId ??
				nextAdded.get(id)?.assetId ??
				prevAdded.get(id)?.assetId;
			if (assetId) changed.add(assetId);
		}
	}
	const prevVis = JSON.stringify(
		(prevEdits.editor?.layers ?? []).map((l) => [l.id, l.visible]),
	);
	const nextVis = JSON.stringify(
		(nextEdits.editor?.layers ?? []).map((l) => [l.id, l.visible]),
	);
	if (prevVis !== nextVis) return null;
	return changed;
}

export function createMapEditor({
	root,
	canvas,
	engine,
	renderer,
	camera,
	scene,
	getWorld,
	rebuild,
	jumpRegion,
	toggleMinimap,
	toggleStats,
	toggleFreecam,
	refreshCollisionLines,
	requestShadowUpdate,
	onSelect,
	onBusy,
	onPlaytest,
}) {
	let adapter = null;
	let viewport = null;
	let edits = clone(getMapEdits());
	let tool = "select";
	let assetId = CITY_ASSETS[0].id;
	let selectedIds = new Set();
	let selected = null;
	let brush = false;
	let lastBrush = null;
	let strokeBefore = null;
	let strokeBounds = null;
	let points = [];
	let hoverDrawPoint = null;
	let busy = false;
	let autosaveTimer = null;

	const undo = [];
	const redo = [];
	const makeId = (prefix) => `${prefix}:${crypto.randomUUID()}`;

	// ── Babylon 3D Tool Previews (Brush Ring, Chunk Wireframe, Road/Polygon) ─
	const ringMat = new StandardMaterial("editorBrushRingMat", scene);
	ringMat.emissiveColor = Color3.FromHexString("#ffb830");
	ringMat.disableLighting = true;
	ringMat.alpha = 0.85;
	ringMat.backFaceCulling = false;

	const ring = MeshBuilder.CreateTorus(
		"editorBrushRing",
		{ diameter: 2, thickness: 0.08, tessellation: 64 },
		scene,
	);
	ring.material = ringMat;
	ring.isPickable = false;
	ring.isVisible = false;
	ring.renderingGroupId = 1;

	const chunkHighlight = MeshBuilder.CreateLines(
		"editorChunkHighlight",
		{
			points: [
				new Vector3(-0.5, 0, -0.5),
				new Vector3(0.5, 0, -0.5),
				new Vector3(0.5, 0, 0.5),
				new Vector3(-0.5, 0, 0.5),
				new Vector3(-0.5, 0, -0.5),
			],
		},
		scene,
	);
	chunkHighlight.color = Color3.FromHexString("#ff5a5f");
	chunkHighlight.isPickable = false;
	chunkHighlight.isVisible = false;
	chunkHighlight.renderingGroupId = 1;

	const drawDotMat = new StandardMaterial("editorDrawDotMat", scene);
	drawDotMat.emissiveColor = Color3.FromHexString("#ffb830");
	drawDotMat.disableLighting = true;

	let drawingLine = null;
	let drawingDotMeshes = [];

	function clearDrawingVisuals() {
		if (drawingLine && !drawingLine.isDisposed()) drawingLine.dispose();
		drawingLine = null;
		for (const dot of drawingDotMeshes) {
			if (!dot.isDisposed()) dot.dispose();
		}
		drawingDotMeshes = [];
	}

	// ── Contextual Drawer Panes (Terrain / Paint / Map Parts) ───────────────
	const terrainPane = document.createElement("div");
	terrainPane.className = "ed-map-pane";
	terrainPane.innerHTML = `
		<div class="tool-subhead">Sculpt Brush</div>
		<div class="tool-btn-grid">
			<button type="button" data-tool="raise" class="active">Raise</button>
			<button type="button" data-tool="lower">Lower</button>
			<button type="button" data-tool="flatten">Flatten</button>
			<button type="button" data-tool="smooth">Smooth</button>
			<button type="button" data-tool="noise">Noise</button>
			<button type="button" data-tool="erase-terrain">Erase Terrain</button>
		</div>
		<label>Radius <input data-radius type="number" min="2" max="120" value="24"></label>
		<label>Strength <input data-strength type="number" min="0.1" max="8" step="0.1" value="2"></label>
		<label>Flatten Y <input data-level type="number" min="-1" max="45" step="0.5" value="0"></label>
		<div class="tool-row" style="margin-top:8px">
			<button type="button" data-clear-terrain>Clear Terrain Edits</button>
		</div>
	`;

	const paintPane = document.createElement("div");
	paintPane.className = "ed-map-pane";
	paintPane.innerHTML = `
		<div class="tool-subhead">Surface Material</div>
		<div class="tool-btn-grid">
			<button type="button" data-tool="grass" class="active">Grass</button>
			<button type="button" data-tool="sand">Sand</button>
			<button type="button" data-tool="rock">Rock</button>
			<button type="button" data-tool="snow">Snow</button>
			<button type="button" data-tool="erase-paint">Erase Paint</button>
		</div>
		<label>Brush Radius <input data-paint-radius type="number" min="2" max="120" value="24"></label>
		<div class="tool-row" style="margin-top:8px">
			<button type="button" data-clear-paint>Clear All Paint</button>
		</div>
	`;

	const partsPane = document.createElement("div");
	partsPane.className = "ed-map-pane";
	partsPane.innerHTML = `
		<div class="tool-subhead">Terrain Chunks (9×9 Grid)</div>
		<div class="tool-btn-grid">
			<button type="button" data-tool="remove-chunk">✂ Remove Chunk</button>
			<button type="button" data-tool="restore-chunk">✚ Restore Chunk</button>
		</div>
		<div class="tool-row">
			<button type="button" data-restore-all-chunks>Restore All Chunks</button>
			<span class="tool-badge" data-chunk-count>0 removed</span>
		</div>

		<div class="tool-subhead">Land & Water Polygons</div>
		<div class="tool-btn-grid">
			<button type="button" data-tool="land">+ Add Land</button>
			<button type="button" data-tool="water">~ Cut Water</button>
			<button type="button" data-finish>✓ Finish (Enter)</button>
			<button type="button" data-cancel-drawing>✕ Cancel (Esc)</button>
		</div>
		<div class="tool-row">
			<select data-water-list aria-label="Water or land area"></select>
			<button type="button" data-remove-water>Remove</button>
		</div>

		<div class="tool-subhead">Roads & Streets</div>
		<div class="tool-btn-grid">
			<button type="button" data-tool="road">+ Draw Road</button>
			<button type="button" data-tool="remove-road">✂ Remove Road</button>
			<button type="button" data-finish-road>✓ Finish Road</button>
			<button type="button" data-cancel-road>✕ Cancel</button>
		</div>
		<label>Road Width <input data-road-width type="number" min="3" max="40" value="11"></label>
		<div class="tool-row">
			<select data-road-list aria-label="Road to remove"></select>
			<button type="button" data-remove-road>Remove</button>
		</div>
		<div class="tool-row">
			<button type="button" data-remove-all-roads>Clear All Roads</button>
			<button type="button" data-restore-base-roads>Restore Roads</button>
		</div>

		<div class="tool-subhead">Sectors / Regions</div>
		<div class="region-manager" data-regions></div>

		<div class="tool-subhead">Prop Scatter & Row</div>
		<div class="tool-btn-grid">
			<button type="button" data-tool="scatter">Scatter Brush</button>
			<button type="button" data-row>Create Prop Row</button>
		</div>
		<label>Row Count <input data-row-count type="number" min="1" max="30" value="5"></label>
		<label>Spacing (m) <input data-row-spacing type="number" min="1" max="100" value="8"></label>
		<label>Angle (°) <input data-row-direction type="number" value="0"></label>

		<div class="tool-subhead">Map Size Presets</div>
		<div class="tool-btn-grid">
			<button type="button" data-preset="150">Small 150m</button>
			<button type="button" data-preset="300">Med 300m</button>
			<button type="button" data-preset="450">Large 450m</button>
			<button type="button" data-preset="600">Huge 600m</button>
		</div>
		<div class="tool-row">
			<button type="button" data-clear-map>🗑 Clear Entire Map</button>
			<button type="button" data-restore-default>↺ Default Map</button>
		</div>
	`;

	const allPanes = [terrainPane, paintPane, partsPane];
	const q = (selector) => {
		for (const p of allPanes) {
			const el = p.querySelector(selector);
			if (el) return el;
		}
		return null;
	};
	const qAll = (selector) => allPanes.flatMap((p) => [...p.querySelectorAll(selector)]);

	function notify(text) {
		adapter?.events.emit("command", text);
	}

	function remember(previous = edits) {
		undo.push(clone(previous));
		redo.length = 0;
	}

	function scheduleAutosave() {
		clearTimeout(autosaveTimer);
		autosaveTimer = setTimeout(() => {
			try {
				localStorage.setItem("wv-map-draft", JSON.stringify(edits));
			} catch {
				notify(
					"Draft is too large for browser storage. Use Save Draft or Export JSON.",
				);
			}
		}, 350);
	}

	function refreshLists() {
		const roads = q("[data-road-list]");
		roads.replaceChildren(new Option("Choose road…", ""));
		for (const r of getMapRoads()) roads.add(new Option(r.id, r.id));

		const water = q("[data-water-list]");
		water.replaceChildren(new Option("Choose area…", ""));
		for (const [i, a] of edits.water.entries())
			water.add(new Option(`${a.water ? "Water" : "Land"} ${i + 1}`, a.id));

		const removedCount = edits.removedChunks?.length ?? 0;
		q("[data-chunk-count]").textContent = `${removedCount} removed`;

		const regionsEl = q("[data-regions]");
		regionsEl.replaceChildren();
		for (const r of REGIONS) {
			const row = document.createElement("div");
			row.className = "region-row";
			row.innerHTML = `<span class="region-dot" style="background:${r.color}"></span><span class="region-name">${r.name}</span><button type="button" data-r-jump="${r.id}" title="Jump camera">Go</button><button type="button" data-r-clear="${r.id}" title="Remove props in region">Remove</button><button type="button" data-r-restore="${r.id}" title="Restore region">Restore</button>`;
			regionsEl.append(row);
		}
	}

	/**
	 * Zero-reload incremental map synchronizer.
	 */
	async function applyIncremental(prevEdits, hint = null) {
		busy = true;
		onBusy?.(true);
		const world = getWorld();
		const manager = world?.metadata?.cityAssetManager;
		try {
			if (hint?.kind === "replace" || !world || !manager) {
				applyWorldEdits(edits);
				await rebuild();
				scheduleAutosave();
			} else if (hint?.kind === "prop-transform" && hint.id) {
				const updated = updateSingleObstacle(edits, hint.id);
				if (updated) {
					const ok = manager.updatePropTransform(updated);
					if (!ok) await manager.syncAssetTypes([updated.assetId]);
				}
				requestShadowUpdate?.();
				refreshCollisionLines?.();
				scheduleAutosave();
			} else if (hint?.kind === "props") {
				applyWorldEdits(edits);
				if (hint.assetIds?.length) await manager.syncAssetTypes(hint.assetIds);
				else await manager.syncAll();
				requestShadowUpdate?.();
				refreshCollisionLines?.();
				scheduleAutosave();
			} else if (hint?.kind === "paint") {
				setMapEdits(edits);
				world.metadata.refreshSurface({ rebuildBase: false });
				scheduleAutosave();
			} else if (hint?.kind === "terrain") {
				applyWorldEdits(edits);
				world.metadata.updateTerrainChunks(hint.bounds ?? null);
				if (hint.bounds) {
					const { x, z, radius } = hint.bounds;
					const shifted = OBSTACLES.filter(
						(o) => Math.hypot(o.x - x, o.z - z) <= radius + 12,
					);
					for (const o of shifted) manager.updatePropTransform(o);
				} else {
					await manager.syncAll();
				}
				requestShadowUpdate?.();
				refreshCollisionLines?.();
				scheduleAutosave();
			} else if (hint?.kind === "chunks") {
				setMapEdits(edits);
				world.metadata.syncRemovedChunks();
				world.metadata.refreshSurface({ rebuildBase: true });
				scheduleAutosave();
			} else if (hint?.kind === "roads") {
				applyWorldEdits(edits);
				world.metadata.updateTerrainChunks(null);
				world.metadata.refreshSurface({ rebuildBase: false });
				scheduleAutosave();
			} else if (hint?.kind === "water") {
				applyWorldEdits(edits);
				world.metadata.updateTerrainChunks(null);
				world.metadata.refreshSurface({ rebuildBase: true });
				scheduleAutosave();
			} else if (hint?.kind === "environment") {
				setMapEdits(edits);
				world.metadata.updateEnvironment();
				scheduleAutosave();
			} else {
				const prev = prevEdits ?? emptyMapEdits();
				const sizeChanged =
					(prev.editor?.environment?.mapHalfSize ?? 360) !==
					(edits.editor?.environment?.mapHalfSize ?? 360);
				const envChanged =
					JSON.stringify(prev.editor?.environment) !==
					JSON.stringify(edits.editor?.environment);
				const terrainChanged =
					JSON.stringify(prev.terrain) !== JSON.stringify(edits.terrain);
				const paintChanged =
					JSON.stringify(prev.paint) !== JSON.stringify(edits.paint);
				const roadsChanged =
					JSON.stringify(prev.roads) !== JSON.stringify(edits.roads) ||
					JSON.stringify(prev.removedRoads) !==
						JSON.stringify(edits.removedRoads);
				const waterChanged =
					JSON.stringify(prev.water) !== JSON.stringify(edits.water);
				const chunksChanged =
					JSON.stringify(prev.removedChunks ?? []) !==
					JSON.stringify(edits.removedChunks ?? []);
				const changedAssets = propAssetDiff(prev, edits);
				const propsChanged = changedAssets === null || changedAssets.size > 0;

				if (
					sizeChanged ||
					terrainChanged ||
					roadsChanged ||
					waterChanged ||
					propsChanged
				) {
					applyWorldEdits(edits);
				} else {
					setMapEdits(edits);
				}

				if (sizeChanged || terrainChanged || roadsChanged || waterChanged) {
					world.metadata.updateTerrainChunks(null);
				} else if (chunksChanged) {
					world.metadata.syncRemovedChunks();
				}

				if (sizeChanged || waterChanged || chunksChanged) {
					world.metadata.refreshSurface({ rebuildBase: true });
				} else if (paintChanged || roadsChanged) {
					world.metadata.refreshSurface({ rebuildBase: false });
				}

				if (envChanged) {
					world.metadata.updateEnvironment();
				}

				if (propsChanged || sizeChanged) {
					if (changedAssets === null || sizeChanged) {
						await manager.syncAll();
					} else {
						await manager.syncAssetTypes(changedAssets);
					}
					requestShadowUpdate?.();
					refreshCollisionLines?.();
				} else if (terrainChanged) {
					requestShadowUpdate?.();
					refreshCollisionLines?.();
				}
				scheduleAutosave();
			}

			selected = OBSTACLES.find((o) => selectedIds.has(o.id)) ?? null;
			onSelect?.(selected);
			refreshLists();
			adapter?.observe("Map edit");
		} finally {
			busy = false;
			onBusy?.(false);
		}
	}

	async function change(fn, message, hint = null) {
		if (busy) return;
		const before = clone(edits);
		remember(before);
		fn();
		await applyIncremental(before, hint);
		if (message) notify(message);
	}

	function select(o, additive = false) {
		if (adapter && adapter.state !== "Editing") return;
		if (!additive) selectedIds.clear();
		if (o) selectedIds.add(o.id);
		selected = o ?? null;
		const record = edits.editor.objects.find((item) => item.id === selected?.id);
		if (
			record &&
			edits.editor.layers.some((l) => l.id === record.layer && l.locked)
		) {
			selected = null;
			selectedIds.clear();
		}
		onSelect?.(selected);
	}

	// ── Live Thin-Instance Drag & O(1) Commit Callbacks for Viewport Gizmo ──
	let dragBefore = null;
	let dragEntries = [];

	function handlePropDragStart(targetId) {
		dragBefore = clone(edits);
		dragEntries = [];
		const obs = OBSTACLES.find((o) => o.id === targetId);
		if (!obs) return;
		const group = getWorld()?.metadata?.cityAssetManager?.groupsByAsset?.get(
			obs.assetId,
		);
		if (!group) return;
		for (const mesh of group.getChildMeshes(true)) {
			const placements = mesh.metadata?.placements;
			if (!placements) continue;
			const idx = placements.findIndex((p) => p.id === targetId);
			if (idx >= 0) {
				dragEntries.push({
					mesh,
					idx,
					sourceMat:
						mesh.metadata.sourceMatrixWorld ?? Matrix.IdentityReadOnly,
				});
			}
		}
	}

	function handlePropDragLive(_targetId, t) {
		if (!dragEntries.length) return;
		_pos.set(t.x, t.y, t.z);
		Quaternion.RotationYawPitchRollToRef(t.yaw, t.pitch, t.roll, _quat);
		_scale.set(t.scale, t.scale, t.scale);
		Matrix.ComposeToRef(_scale, _quat, _pos, _mat);
		for (const { mesh, idx, sourceMat } of dragEntries) {
			if (mesh.isDisposed()) continue;
			mesh.thinInstanceSetMatrixAt(idx, sourceMat.multiply(_mat), true);
			mesh.thinInstanceRefreshBoundingInfo(true);
		}
	}

	async function commitPropTransform(targetId, t) {
		const prev = dragBefore ?? clone(edits);
		dragBefore = null;
		dragEntries = [];
		remember(prev);
		edits.props[targetId] = {
			...edits.props[targetId],
			x: clamp(t.x, -1200, 1200),
			y: clamp(t.y, -1200, 1200),
			z: clamp(t.z, -1200, 1200),
			scale: clamp(t.scale, 0.05, 12),
			pitch: t.pitch,
			yaw: t.yaw,
			roll: t.roll,
		};
		await applyIncremental(prev, { kind: "prop-transform", id: targetId });
	}

	// ── Swap Selected Prop's Model In-Place ("Change Object") ───────────────
	async function swapSelectedAsset(newAssetId) {
		if (!selected) return;
		const asset = CITY_ASSETS.find((a) => a.id === newAssetId);
		if (!asset) return;
		const oldObs = { ...selected };
		const oldAssetId = oldObs.assetId;
		if (oldAssetId === newAssetId) return;

		let nextSelectedId = oldObs.id;
		await change(
			() => {
				if (oldObs.id.startsWith("custom:")) {
					const entry = edits.added.find((a) => a.id === oldObs.id);
					if (entry) entry.assetId = newAssetId;
					const obj = edits.editor.objects.find((o) => o.id === oldObs.id);
					if (obj) {
						obj.name = newAssetId;
						obj.properties = { ...obj.properties, assetId: newAssetId };
					}
				} else {
					edits.props[oldObs.id] = {
						...edits.props[oldObs.id],
						removed: true,
					};
					nextSelectedId = makeId("custom");
					edits.added.push({
						id: nextSelectedId,
						assetId: newAssetId,
						x: oldObs.x,
						y: oldObs.assetY,
						z: oldObs.z,
						scale: oldObs.assetScale,
						pitch: oldObs.assetPitch ?? 0,
						yaw: oldObs.assetYaw ?? 0,
						roll: oldObs.assetRoll ?? 0,
						blocking: oldObs.blocking !== false,
					});
					edits.editor.objects = edits.editor.objects.filter(
						(o) => o.id !== oldObs.id,
					);
				}
				selectedIds = new Set([nextSelectedId]);
			},
			`Swapped model to ${newAssetId}`,
			{ kind: "props", assetIds: [oldAssetId, newAssetId] },
		);

		adapter.events.emit("select", nextSelectedId);
		adapter.events.emit("selection-set", [nextSelectedId]);
	}

	async function removeSelected() {
		if (!selectedIds.size) return;
		const affectedAssets = OBSTACLES.filter((o) => selectedIds.has(o.id)).map(
			(o) => o.assetId,
		);
		await change(
			() => {
				for (const targetId of selectedIds) {
					if (targetId.startsWith("custom:")) {
						edits.added = edits.added.filter((a) => a.id !== targetId);
						delete edits.props[targetId];
					} else {
						edits.props[targetId] = {
							...edits.props[targetId],
							removed: true,
						};
					}
				}
				selectedIds.clear();
				selected = null;
			},
			"Selected prop removed.",
			{ kind: "props", assetIds: affectedAssets },
		);
	}

	async function copies(count, spacing, direction) {
		if (!selected) return;
		const source = { ...selected };
		let lastId = null;
		await change(
			() => {
				for (let i = 1; i <= count; i++) {
					lastId = makeId("custom");
					edits.added.push({
						id: lastId,
						assetId: source.assetId,
						x: source.x + Math.cos(direction) * spacing * i,
						y: source.assetY,
						z: source.z + Math.sin(direction) * spacing * i,
						scale: source.assetScale,
						pitch: source.assetPitch ?? 0,
						yaw: source.assetYaw ?? 0,
						roll: source.assetRoll ?? 0,
						blocking: source.blocking,
					});
				}
				if (lastId) selectedIds = new Set([lastId]);
			},
			`${count} prop${count === 1 ? "" : "s"} cloned.`,
			{ kind: "props", assetIds: [source.assetId] },
		);
		if (lastId) {
			adapter.events.emit("select", lastId);
			adapter.events.emit("selection-set", [lastId]);
		}
	}

	async function addAt(model, x, z, yaw = 0) {
		if (!model) return;
		const a = CITY_ASSETS.find((item) => item.id === model);
		if (!a) return;
		const scale = Math.min(2, 25 / Math.max(a.size.x, a.size.z), 35 / a.size.y);
		const y = terrainHeight(x, z);
		const added = {
			id: makeId("custom"),
			assetId: model,
			x,
			y,
			z,
			scale,
			pitch: 0,
			yaw,
			roll: 0,
			blocking: !/grass|leaf|flower/.test(model),
		};
		await change(
			() => {
				edits.added.push(added);
				selectedIds = new Set([added.id]);
			},
			`Placed ${model}`,
			{ kind: "props", assetIds: [model] },
		);
		adapter.events.emit("select", added.id);
		adapter.events.emit("selection-set", [added.id]);
	}

	function setTool(value) {
		if (brush) void finishStroke();
		if (document.activeElement instanceof HTMLButtonElement)
			document.activeElement.blur();
		tool = value;
		ring.isVisible = false;
		chunkHighlight.isVisible = false;
		points = [];
		hoverDrawPoint = null;
		updateDrawing();
		for (const b of qAll("[data-tool]")) {
			b.classList.toggle("active", b.dataset.tool === tool);
		}
		if (tool !== "select") {
			adapter?.events.emit("select", null);
			adapter?.events.emit("selection-set", []);
		}
		const hints = {
			select: "Props Mode: Click a prop to edit, or pick one from the bottom drawer.",
			"remove-chunk": "Click any 9×9 terrain chunk to remove it.",
			"restore-chunk": "Click a removed chunk slot to restore it.",
			"remove-road": "Click any street to remove it.",
			road: "Click ground points to draw a road. Enter / Double-Click to finish.",
			water: "Click 3+ points to carve a water polygon. Enter to finish.",
			land: "Click 3+ points to add land. Enter to finish.",
			scatter: "Click ground to scatter the active prop.",
		};
		if (hints[tool]) notify(hints[tool]);
		else if (paintTextures.includes(tool) || tool === "erase-paint")
			notify(`Paint (${tool}): Drag on terrain.`);
		else if (terrainTools.includes(tool))
			notify(`Terrain (${tool}): Drag on terrain to sculpt.`);
	}

	for (const b of qAll("[data-tool]")) {
		b.onclick = () => setTool(b.dataset.tool);
	}

	q("[data-radius]").oninput = (e) => {
		q("[data-paint-radius]").value = e.target.value;
	};
	q("[data-paint-radius]").oninput = (e) => {
		q("[data-radius]").value = e.target.value;
	};
	q("[data-row]").onclick = () =>
		copies(
			clamp(Number(q("[data-row-count]").value) || 5, 1, 30),
			Math.max(1, Number(q("[data-row-spacing]").value) || 8),
			((Number(q("[data-row-direction]").value) || 0) * Math.PI) / 180,
		);

	// ── Ground Raycast (Babylon RHS) ────────────────────────────────────────
	function groundPoint(event, allowPlaneFallback = false) {
		const rect = canvas.getBoundingClientRect();
		const px =
			document.pointerLockElement === canvas
				? rect.width / 2
				: event.clientX - rect.left;
		const py =
			document.pointerLockElement === canvas
				? rect.height / 2
				: event.clientY - rect.top;
		const ray = scene.createPickingRay(px, py, Matrix.Identity(), camera);
		const dir = ray.direction;
		const origin = ray.origin;
		if (Math.abs(dir.y) < 0.015) return null;
		let distance = -origin.y / dir.y;
		const p = new Vector3();
		if (!allowPlaneFallback) {
			for (let i = 0; i < 6; i++) {
				p.set(
					origin.x + dir.x * distance,
					origin.y + dir.y * distance,
					origin.z + dir.z * distance,
				);
				distance = (terrainHeight(p.x, p.z) - origin.y) / dir.y;
			}
		}
		if (distance < 0 || distance > 2400) return null;
		p.set(
			origin.x + dir.x * distance,
			origin.y + dir.y * distance,
			origin.z + dir.z * distance,
		);
		if (Math.max(Math.abs(p.x), Math.abs(p.z)) > 1150) return null;
		p.y = allowPlaneFallback ? 0 : terrainHeight(p.x, p.z);
		return p;
	}

	function expandStrokeBounds(x, z, radius) {
		if (!strokeBounds) {
			strokeBounds = {
				minX: x - radius,
				maxX: x + radius,
				minZ: z - radius,
				maxZ: z + radius,
			};
		} else {
			strokeBounds.minX = Math.min(strokeBounds.minX, x - radius);
			strokeBounds.maxX = Math.max(strokeBounds.maxX, x + radius);
			strokeBounds.minZ = Math.min(strokeBounds.minZ, z - radius);
			strokeBounds.maxZ = Math.max(strokeBounds.maxZ, z + radius);
		}
	}

	function strokeAt(x, z, radius) {
		const strength = Number(q("[data-strength]").value);
		if (!Number.isFinite(strength)) return;
		let level = Number(q("[data-level]").value);
		if (tool === "smooth") {
			level =
				(terrainHeight(x - radius * 0.6, z) +
					terrainHeight(x + radius * 0.6, z) +
					terrainHeight(x, z - radius * 0.6) +
					terrainHeight(x, z + radius * 0.6)) /
				4;
		}
		if (edits.terrain.length >= 2000) return;
		edits.terrain.push({
			x,
			z,
			radius,
			strength:
				tool === "lower"
					? -strength
					: tool === "smooth"
						? 0.35
						: tool === "flatten"
							? 1
							: strength,
			mode:
				tool === "noise"
					? "noise"
					: ["flatten", "smooth"].includes(tool)
						? "flatten"
						: "raise",
			level: clamp(level, -1, 45),
		});
		expandStrokeBounds(x, z, radius);
		getWorld()?.metadata?.updateTerrainChunks?.({ x, z, radius });
	}

	function brushAt(x, z) {
		const radius = clamp(Number(q("[data-radius]").value) || 24, 2, 120);
		if (paintTextures.includes(tool)) {
			if (edits.paint.length < 3000) {
				edits.paint.push({ x, z, radius, texture: tool });
				getWorld()?.metadata?.stampPaintLive?.(x, z, radius, tool);
			}
			return;
		}
		if (tool === "erase-terrain" || tool === "erase-paint") {
			const stamps = tool === "erase-terrain" ? edits.terrain : edits.paint;
			let affectedRadius = 0;
			for (let i = stamps.length - 1; i >= 0; i--) {
				const stamp = stamps[i];
				const distance = Math.hypot(x - stamp.x, z - stamp.z);
				if (distance > radius + stamp.radius) continue;
				stamps.splice(i, 1);
				affectedRadius = Math.max(affectedRadius, distance + stamp.radius);
			}
			if (affectedRadius) {
				if (tool === "erase-terrain") {
					expandStrokeBounds(x, z, affectedRadius);
					getWorld()?.metadata?.updateTerrainChunks?.({
						x,
						z,
						radius: affectedRadius,
					});
				} else {
					getWorld()?.metadata?.refreshSurface?.({ rebuildBase: false });
				}
			}
			return;
		}
		strokeAt(x, z, radius);
	}

	function roadAt(point) {
		let picked;
		let closest = Infinity;
		for (const road of getMapRoads()) {
			for (let i = 1; i < road.points.length; i++) {
				const [ax, az] = road.points[i - 1];
				const [bx, bz] = road.points[i];
				const dx = bx - ax;
				const dz = bz - az;
				const t = clamp(
					((point.x - ax) * dx + (point.z - az) * dz) / (dx * dx + dz * dz || 1),
					0,
					1,
				);
				const distance = Math.hypot(
					point.x - ax - t * dx,
					point.z - az - t * dz,
				);
				if (distance <= road.width / 2 + 2.5 && distance < closest) {
					picked = road.id;
					closest = distance;
				}
			}
		}
		return picked;
	}

	function toggleChunkAt(point, remove) {
		const key = chunkKeyAt(point.x, point.z);
		if (!key) return notify("Point is outside the 9×9 terrain chunk grid.");
		edits.removedChunks ??= [];
		const exists = edits.removedChunks.includes(key);
		if (remove && exists) return notify(`Chunk ${key} is already removed.`);
		if (!remove && !exists) return notify(`Chunk ${key} is already present.`);
		void change(
			() => {
				if (remove) edits.removedChunks.push(key);
				else edits.removedChunks = edits.removedChunks.filter((k) => k !== key);
			},
			remove ? `Removed chunk ${key}.` : `Restored chunk ${key}.`,
			{ kind: "chunks" },
		);
	}

	// ── Canvas Pointer Handlers for Sculpt / Paint / Parts ──────────────────
	canvas.addEventListener(
		"pointerdown",
		(event) => {
			if (
				!adapter ||
				adapter.state !== "Editing" ||
				event.button !== 0 ||
				tool === "select" ||
				busy
			)
				return;
			event.preventDefault();
			event.stopImmediatePropagation();
			canvas.focus();
			const isChunkTool = chunkTools.includes(tool);
			const point = groundPoint(event, isChunkTool);
			if (!point || brush) return;
			if (isChunkTool) {
				toggleChunkAt(point, tool === "remove-chunk");
				return;
			}
			if (tool === "remove-road") {
				const road = roadAt(point);
				if (road) void removeRoad(road);
				else notify("Click closer to the road you want to remove.");
				return;
			}
			if (tool === "scatter") {
				const radius = clamp(Number(q("[data-radius]").value) || 24, 2, 120);
				const count = clamp(
					Math.round((Number(q("[data-strength]").value) || 2) * 5),
					1,
					100,
				);
				void change(
					() => {
						for (let i = 0; i < count; i++) {
							const angle = Math.random() * Math.PI * 2;
							const r = Math.sqrt(Math.random()) * radius;
							const px = point.x + Math.cos(angle) * r;
							const pz = point.z + Math.sin(angle) * r;
							edits.added.push({
								id: makeId("custom"),
								assetId,
								x: px,
								y: terrainHeight(px, pz),
								z: pz,
								scale: 0.6 + Math.random() * 0.8,
								pitch: 0,
								yaw: Math.random() * Math.PI * 2,
								roll: 0,
								blocking: !/grass|leaf|flower/.test(assetId),
							});
						}
					},
					"Scatter placed.",
					{ kind: "props", assetIds: [assetId] },
				);
				return;
			}
			if (["road", "water", "land"].includes(tool)) {
				const last = points.at(-1);
				if (!last || Math.hypot(point.x - last[0], point.z - last[1]) >= 1.5) {
					points.push([point.x, point.z]);
					updateDrawing();
				}
				return;
			}
			strokeBefore = clone(edits);
			strokeBounds = null;
			setMapEdits(edits);
			brush = true;
			lastBrush = { x: point.x, z: point.z };
			canvas.setPointerCapture(event.pointerId);
			brushAt(point.x, point.z);
		},
		true,
	);

	canvas.addEventListener(
		"click",
		(event) => {
			if (adapter?.state === "Editing" && tool !== "select") {
				event.stopImmediatePropagation();
			}
		},
		true,
	);

	canvas.addEventListener("dblclick", (event) => {
		if (!adapter || adapter.state !== "Editing" || busy) return;
		if (["road", "water", "land"].includes(tool)) {
			event.preventDefault();
			event.stopImmediatePropagation();
			void finishDrawing();
		}
	});

	canvas.addEventListener("pointermove", (event) => {
		if (!adapter || adapter.state !== "Editing" || busy) return;
		if (["road", "water", "land"].includes(tool)) {
			const p = groundPoint(event, true);
			hoverDrawPoint = p ? [p.x, p.z] : null;
			updateDrawing();
			return;
		}
		if (chunkTools.includes(tool)) {
			const p = groundPoint(event, true);
			const key = p ? chunkKeyAt(p.x, p.z) : null;
			if (!key) {
				chunkHighlight.isVisible = false;
				return;
			}
			const [ix, iz] = key.split(",").map(Number);
			const width = (SCENERY_HALF * 2) / 9;
			const cx = -SCENERY_HALF + (ix + 0.5) * width;
			const cz = -SCENERY_HALF + (iz + 0.5) * width;
			chunkHighlight.isVisible = true;
			chunkHighlight.position.set(cx, 1.5, cz);
			chunkHighlight.scaling.set(width, 1, width);
			chunkHighlight.color = Color3.FromHexString(
				tool === "remove-chunk" ? "#ff5a5f" : "#22c55e",
			);
			return;
		}
		if (
			!(
				terrainTools.includes(tool) ||
				paintTextures.includes(tool) ||
				tool === "erase-paint" ||
				tool === "scatter"
			)
		)
			return;
		const p = groundPoint(event);
		ring.isVisible = Boolean(p);
		if (!p) return;
		const radius = clamp(Number(q("[data-radius]").value) || 24, 2, 120);
		ring.position.set(p.x, p.y + 0.35, p.z);
		ring.scaling.set(radius, 1, radius);
		if (
			brush &&
			Math.hypot(p.x - lastBrush.x, p.z - lastBrush.z) >
				Math.max(2, radius * 0.25)
		) {
			brushAt(p.x, p.z);
			lastBrush = { x: p.x, z: p.z };
		}
	});

	async function finishStroke() {
		if (!brush) return;
		brush = false;
		const paintOnly = paintTextures.includes(tool) || tool === "erase-paint";
		const field = paintOnly ? "paint" : "terrain";
		const before = strokeBefore;
		const bounds = strokeBounds
			? {
					x: (strokeBounds.minX + strokeBounds.maxX) / 2,
					z: (strokeBounds.minZ + strokeBounds.maxZ) / 2,
					radius:
						Math.max(
							strokeBounds.maxX - strokeBounds.minX,
							strokeBounds.maxZ - strokeBounds.minZ,
						) / 2,
				}
			: null;
		strokeBefore = null;
		strokeBounds = null;
		if (!before || before[field].length === edits[field].length) return;
		remember(before);
		await applyIncremental(
			before,
			paintOnly ? { kind: "paint" } : { kind: "terrain", bounds },
		);
		notify(paintOnly ? "Paint stroke saved." : "Terrain stroke saved.");
	}
	window.addEventListener("pointerup", finishStroke);
	canvas.addEventListener("pointercancel", finishStroke);

	function updateDrawing() {
		clearDrawingVisuals();
		const previewPts = [...points];
		if (hoverDrawPoint && points.length > 0) {
			previewPts.push(hoverDrawPoint);
			if ((tool === "water" || tool === "land") && points.length >= 2) {
				previewPts.push(points[0]);
			}
		}
		if (previewPts.length >= 2) {
			const verts = previewPts.map(
				([x, z]) => new Vector3(x, terrainHeight(x, z) + 0.75, z),
			);
			drawingLine = MeshBuilder.CreateLines(
				"editorDrawingLine",
				{ points: verts },
				scene,
			);
			drawingLine.color = Color3.FromHexString("#ffb830");
			drawingLine.isPickable = false;
			drawingLine.renderingGroupId = 1;
		}
		for (let i = 0; i < points.length; i++) {
			const [x, z] = points[i];
			const dot = MeshBuilder.CreateSphere(
				`editorDrawDot_${i}`,
				{ diameter: 1.6, segments: 8 },
				scene,
			);
			dot.material = drawDotMat;
			dot.position.set(x, terrainHeight(x, z) + 0.85, z);
			dot.isPickable = false;
			dot.renderingGroupId = 1;
			drawingDotMeshes.push(dot);
		}
		if (["road", "water", "land"].includes(tool)) {
			const label = { road: "Road", water: "Water Area", land: "Land Area" }[tool];
			const min = tool === "road" ? 2 : 3;
			adapter?.events.emit(
				"drawing-hud",
				`Drawing ${label}: ${points.length} pt${points.length === 1 ? "" : "s"}${points.length >= min ? " · Enter or Double-Click to finish" : ` (click at least ${min} points)`} · Esc to cancel`,
			);
		} else {
			adapter?.events.emit("drawing-hud", null);
		}
	}

	async function drawRoad(pts, width) {
		await change(
			() => edits.roads.push({ id: makeId("road"), points: pts, width }),
			"Road added.",
			{ kind: "roads" },
		);
	}
	async function drawWater(pts, water) {
		await change(
			() => edits.water.push({ id: makeId("area"), points: pts, water }),
			water ? "Water area carved." : "Land area added.",
			{ kind: "water" },
		);
	}
	async function finishDrawing() {
		const min = tool === "road" ? 2 : 3;
		if (points.length < min) return notify(`Add at least ${min} points.`);
		const copy = clone(points);
		points = [];
		hoverDrawPoint = null;
		updateDrawing();
		if (tool === "road") {
			await drawRoad(
				copy,
				clamp(Number(q("[data-road-width]").value) || 11, 3, 40),
			);
		} else {
			await drawWater(copy, tool === "water");
		}
	}

	q("[data-finish]").onclick = finishDrawing;
	q("[data-finish-road]").onclick = finishDrawing;
	const cancelDrawing = () => {
		points = [];
		hoverDrawPoint = null;
		updateDrawing();
	};
	q("[data-cancel-drawing]").onclick = cancelDrawing;
	q("[data-cancel-road]").onclick = cancelDrawing;

	function removeRoad(value) {
		return change(
			() => {
				if (value.startsWith("base-road-")) {
					if (!edits.removedRoads.includes(value))
						edits.removedRoads.push(value);
				} else {
					edits.roads = edits.roads.filter((r) => r.id !== value);
				}
			},
			"Road removed.",
			{ kind: "roads" },
		);
	}

	q("[data-remove-road]").onclick = () => {
		const value = q("[data-road-list]").value;
		if (value) void removeRoad(value);
	};
	q("[data-remove-all-roads]").onclick = () => {
		void change(
			() => {
				edits.roads = [];
				edits.removedRoads = MAP_ROADS.map((_, i) => `base-road-${i}`);
			},
			"All roads removed.",
			{ kind: "roads" },
		);
	};
	q("[data-restore-base-roads]").onclick = () => {
		void change(
			() => {
				edits.removedRoads = [];
			},
			"Base roads restored.",
			{ kind: "roads" },
		);
	};
	q("[data-clear-terrain]").onclick = () => {
		if (edits.terrain.length)
			void change(
				() => {
					edits.terrain = [];
				},
				"Terrain edits cleared.",
				{ kind: "terrain", bounds: null },
			);
	};
	q("[data-clear-paint]").onclick = () => {
		if (edits.paint.length)
			void change(
				() => {
					edits.paint = [];
				},
				"Paint cleared.",
				{ kind: "paint" },
			);
	};
	q("[data-remove-water]").onclick = () => {
		const value = q("[data-water-list]").value;
		if (value)
			void change(
				() => {
					edits.water = edits.water.filter((a) => a.id !== value);
				},
				"Area removed.",
				{ kind: "water" },
			);
	};
	q("[data-restore-all-chunks]").onclick = () => {
		if (!edits.removedChunks?.length) return notify("No chunks removed.");
		void change(
			() => {
				edits.removedChunks = [];
			},
			"All terrain chunks restored.",
			{ kind: "chunks" },
		);
	};

	q("[data-regions]").onclick = (e) => {
		const jumpId = e.target.closest("[data-r-jump]")?.dataset.rJump;
		if (jumpId) {
			jumpRegion?.(jumpId);
			return;
		}
		const clearId = e.target.closest("[data-r-clear]")?.dataset.rClear;
		if (clearId) {
			const affected = new Set();
			void change(
				() => {
					for (const o of BASE_OBSTACLES) {
						if (regionAt(o.x, o.z).id === clearId) {
							edits.props[o.id] = { ...edits.props[o.id], removed: true };
							affected.add(o.assetId);
						}
					}
					edits.added = edits.added.filter((o) => {
						if (regionAt(o.x, o.z).id === clearId) {
							affected.add(o.assetId);
							return false;
						}
						return true;
					});
				},
				`Cleared props in ${clearId} region.`,
				{ kind: "props", assetIds: [...affected] },
			);
			return;
		}
		const restoreId = e.target.closest("[data-r-restore]")?.dataset.rRestore;
		if (restoreId) {
			const affected = new Set();
			void change(
				() => {
					for (const o of BASE_OBSTACLES) {
						if (
							regionAt(o.x, o.z).id === restoreId &&
							edits.props[o.id]?.removed
						) {
							delete edits.props[o.id].removed;
							affected.add(o.assetId);
						}
					}
				},
				`Restored props in ${restoreId} region.`,
				{ kind: "props", assetIds: [...affected] },
			);
		}
	};

	// Strictly validated map size presets
	async function resetMap(halfSize) {
		const d = adapter.exportMap();
		d.added = [];
		d.props = {};
		for (const o of BASE_OBSTACLES) d.props[o.id] = { removed: true };
		d.terrain = [];
		d.paint = [];
		d.roads = [];
		d.removedChunks = [];
		d.removedRoads = halfSize ? [] : MAP_ROADS.map((_, i) => `base-road-${i}`);
		d.water = [];
		if (halfSize) {
			d.editor.environment.mapHalfSize = halfSize;
			if (halfSize === 150) {
				d.terrain.push({
					x: 0,
					z: 0,
					radius: 65,
					strength: 6,
					mode: "raise",
					level: 0,
				});
			} else if (halfSize === 300) {
				d.terrain.push(
					{ x: -90, z: -60, radius: 95, strength: 8, mode: "raise", level: 0 },
					{ x: 100, z: 80, radius: 85, strength: 7, mode: "raise", level: 0 },
				);
			} else if (halfSize === 450) {
				d.terrain.push(
					{ x: -160, z: -120, radius: 115, strength: 10, mode: "raise", level: 0 },
					{ x: 150, z: 140, radius: 115, strength: 11, mode: "raise", level: 0 },
					{ x: 0, z: 0, radius: 100, strength: -5, mode: "raise", level: 0 },
				);
			} else if (halfSize === 600) {
				d.terrain.push(
					{ x: -240, z: -200, radius: 120, strength: 11, mode: "raise", level: 0 },
					{ x: 220, z: -180, radius: 120, strength: 10, mode: "raise", level: 0 },
					{ x: -180, z: 220, radius: 120, strength: 12, mode: "raise", level: 0 },
					{ x: 200, z: 200, radius: 120, strength: -6, mode: "raise", level: 0 },
				);
			}
		}
		d.editor.objects = [];
		await adapter.loadMap(d);
		notify(
			halfSize ? `Created ${halfSize}m map template.` : "Cleared entire map.",
		);
	}

	async function restoreDefaultMap() {
		await adapter.loadMap(emptyMapEdits());
		notify("Restored default Surface 01 map.");
	}

	for (const btn of qAll("[data-preset]")) {
		btn.onclick = () => void resetMap(Number(btn.dataset.preset));
	}
	q("[data-clear-map]").onclick = () => void resetMap(null);
	q("[data-restore-default]").onclick = () => void restoreDefaultMap();

	async function history(from, to) {
		if (adapter) return from === undo ? adapter.undo() : adapter.redo();
		if (!from.length || busy) return;
		const before = clone(edits);
		to.push(before);
		edits = from.pop();
		selectedIds.clear();
		await applyIncremental(before);
		notify("Draft history restored.");
	}

	async function request(path, options) {
		const response = await fetch(path, options);
		const value = await response.json();
		if (!response.ok) throw Error(value.error ?? "Map request failed");
		return value;
	}
	async function saveDraft() {
		const valid = validateMapEdits(edits);
		try {
			localStorage.setItem("wv-map-draft", JSON.stringify(valid));
		} catch {}
		try {
			await request("/api/map-draft", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify(valid),
			});
			notify("Draft saved to browser & server.");
		} catch {
			notify("Draft saved in browser.");
		}
		return valid;
	}
	async function loadDraft() {
		let saved = null;
		try {
			saved = await request("/api/map-draft");
		} catch {}
		const value =
			saved ?? JSON.parse(localStorage.getItem("wv-map-draft") ?? "null");
		if (!value) return notify("No saved draft yet.");
		await adapter.loadMap(value);
		notify("Saved draft loaded.");
	}
	async function applyLocal() {
		await saveDraft();
		await request("/api/map-apply", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: "{}",
		});
		notify("Applied to local game (matches reset).");
	}

	function editorDocument() {
		const value = clone(edits);
		value.editor.objects = value.editor.objects.filter(
			(o) => o.type !== "prop" || !value.props[o.id]?.removed,
		);
		const known = new Set(value.editor.objects.map((o) => o.id));
		const byId = new Map(OBSTACLES.map((o) => [o.id, o]));
		for (const record of value.editor.objects) {
			const live = byId.get(record.id);
			if (record.type === "prop" && live) {
				Object.assign(record, {
					x: live.x,
					y: live.assetY,
					z: live.z,
					scale: live.assetScale,
					pitch: live.assetPitch ?? 0,
					yaw: live.assetYaw,
					roll: live.assetRoll ?? 0,
				});
			}
		}
		for (const o of OBSTACLES) {
			if (!known.has(o.id)) {
				value.editor.objects.push({
					id: o.id,
					name: o.assetId,
					type: "prop",
					layer: "default",
					tags: [],
					x: o.x,
					y: o.assetY,
					z: o.z,
					scale: o.assetScale,
					pitch: o.assetPitch ?? 0,
					yaw: o.assetYaw,
					roll: o.assetRoll ?? 0,
					properties: { assetId: o.assetId },
				});
			}
		}
		return value;
	}

	adapter = new EditorAdapter({
		profile: "map",
		read: editorDocument,
		validate: validateMapEdits,
		write: async (value, { editObjects = false } = {}) => {
			const prev = clone(edits);
			remember(prev);
			if (!editObjects) {
				// Saved layouts store placements in props and added. The object list
				// can contain only gameplay metadata.
				edits = value;
				await applyIncremental(prev, { kind: "replace" });
				return;
			}
			const previous = editorDocument();
			const retained = new Set(value.editor.objects.map((o) => o.id));
			const knownProps = new Set([
				...previous.editor.objects
					.filter((o) => o.type === "prop")
					.map((o) => o.id),
				...value.added.map((p) => p.id),
			]);
			for (const o of previous.editor.objects) {
				if (o.type === "prop" && !retained.has(o.id)) {
					value.added = value.added.filter((p) => p.id !== o.id);
					value.props[o.id] = { ...value.props[o.id], removed: true };
				}
			}
			for (const o of value.editor.objects) {
				if (o.type === "prop" && !knownProps.has(o.id)) {
					const nextId = o.id?.startsWith("custom:") ? o.id : makeId("custom");
					o.id = nextId;
					value.added.push({
						id: nextId,
						assetId: o.properties.assetId,
						x: o.x,
						y: o.y,
						z: o.z,
						scale: o.scale,
						pitch: o.pitch ?? 0,
						yaw: o.yaw,
						roll: o.roll ?? 0,
						blocking: !/grass|leaf|flower/.test(o.properties.assetId),
					});
				}
			}
			const prevById = new Map(previous.editor.objects.map((o) => [o.id, o]));
			for (const o of value.editor.objects) {
				if (o.type !== "prop") continue;
				const before = prevById.get(o.id);
				if (
					!before ||
					before.x !== o.x ||
					before.y !== o.y ||
					before.z !== o.z ||
					before.scale !== o.scale ||
					(before.pitch ?? 0) !== (o.pitch ?? 0) ||
					before.yaw !== o.yaw ||
					(before.roll ?? 0) !== (o.roll ?? 0)
				) {
					value.props[o.id] = {
						...value.props[o.id],
						x: o.x,
						y: o.y,
						z: o.z,
						scale: o.scale,
						pitch: o.pitch ?? 0,
						yaw: o.yaw,
						roll: o.roll ?? 0,
					};
				}
			}
			edits = value;
			await applyIncremental(prev);
		},
		undo: () => history(undo, redo),
		redo: () => history(redo, undo),
	});

	adapter.events.on("camera", (next) => {
		camera = next;
	});

	viewport = attachEditorViewport(adapter, {
		engine,
		scene,
		camera,
		canvas,
		renderer,
		getWorld,
		canSelect: () => tool === "select",
		onBusy,
		onSelectProp: (targetId) => {
			if (targetId !== (selected?.id ?? null)) {
				select(OBSTACLES.find((o) => o.id === targetId) ?? null);
			}
		},
		onPropDragStart: handlePropDragStart,
		onPropDragLive: handlePropDragLive,
		onCommitPropTransform: commitPropTransform,
		onMode: onPlaytest,
	});

	installPlaytest(
		adapter,
		() => adapter.cursor ?? { x: camera.position.x, z: camera.position.z },
	);

	// Register map-specific fast tools BEFORE mounting shell so objects/shell see them
	adapter.tools.register("commit-prop-transform", commitPropTransform);
	adapter.tools.register("swap-prop-asset", swapSelectedAsset);
	adapter.tools.register("clone-prop-selected", () => copies(1, 2.5, 0));
	adapter.tools.register("delete-map-selection", removeSelected);
	adapter.tools.register("get-prop-blocking", (targetId) => {
		const o = OBSTACLES.find((item) => item.id === targetId);
		return o ? o.blocking !== false : true;
	});
	adapter.tools.register("set-prop-blocking", async (targetId, blocking) => {
		await change(
			() => {
				edits.props[targetId] = {
					...edits.props[targetId],
					blocking: Boolean(blocking),
				};
			},
			blocking ? "Collision enabled." : "Collision disabled.",
			{ kind: "prop-transform", id: targetId },
		);
	});
	adapter.tools.register("save-draft", saveDraft);
	adapter.tools.register("load-draft", loadDraft);
	adapter.tools.register("apply-live", applyLocal);
	adapter.tools.register("new-map-small", () => resetMap(150));
	adapter.tools.register("new-map-medium", () => resetMap(300));
	adapter.tools.register("new-map-large", () => resetMap(450));
	adapter.tools.register("new-map-massive", () => resetMap(600));
	adapter.tools.register("clear-map", () => resetMap(null));
	adapter.tools.register("restore-default-map", restoreDefaultMap);
	if (toggleMinimap) adapter.tools.register("toggle-minimap", toggleMinimap);
	if (toggleStats) adapter.tools.register("toggle-stats", toggleStats);
	if (toggleFreecam) adapter.tools.register("toggle-freecam", toggleFreecam);

	const { sideDrawerPanes } = mountEditorShell(root, adapter);
	sideDrawerPanes.terrain.append(terrainPane);
	sideDrawerPanes.paint.append(paintPane);
	sideDrawerPanes.parts.append(partsPane);
	refreshLists();

	adapter.events.on("editor-mode", (mode) => {
		const map = {
			terrain: "raise",
			paint: "grass",
			parts: "remove-chunk",
			select: "select",
		};
		setTool(map[mode] ?? "select");
	});

	adapter.events.on("asset-selected", (asset) => {
		if (asset) assetId = asset.id;
	});

	adapter.events.on("selection-set", (ids) => {
		selectedIds = new Set((ids ?? []).filter(Boolean));
		selected = OBSTACLES.find((o) => selectedIds.has(o.id)) ?? null;
		onSelect?.(selected);
	});

	adapter.events.on("done-editing", () => {
		if (["road", "water", "land"].includes(tool) && points.length >= (tool === "road" ? 2 : 3)) {
			void finishDrawing();
		} else if (["road", "water", "land"].includes(tool) && points.length > 0) {
			cancelDrawing();
		}
	});

	window.addEventListener("keydown", (event) => {
		if (!adapter || adapter.state !== "Editing") return;
		if (
			event.target instanceof HTMLInputElement ||
			event.target instanceof HTMLTextAreaElement ||
			event.target instanceof HTMLSelectElement ||
			root.querySelector("dialog[open]")
		)
			return;
		if (event.code === "Escape" && tool !== "select") {
			points = [];
			hoverDrawPoint = null;
			updateDrawing();
			setTool("select");
		}
	});

	window.editorAdapter = adapter;

	return {
		adapter,
		select(o, additive) {
			select(o, additive);
			adapter.events.emit("select", selected?.id ?? null);
			adapter.events.emit("selection-set", [...selectedIds]);
		},
		setTool,
		addAt,
		removeSelected,
		saveDraft,
		loadDraft,
		applyLocal,
		drawRoad,
		drawWater,
		undo: () => history(undo, redo),
		redo: () => history(redo, undo),
		get edits() {
			return clone(edits);
		},
		get busy() {
			return busy;
		},
		get gizmoActive() {
			return Boolean(viewport?.isDragging);
		},
		sculptAt: async (x, z, strength = 2, radius = 24) => {
			await change(
				() =>
					edits.terrain.push({
						x,
						z,
						strength,
						radius,
						mode: "raise",
						level: 0,
					}),
				"Terrain updated.",
				{ kind: "terrain", bounds: { x, z, radius } },
			);
		},
		moveSelected: async (values) => {
			if (!selected) return;
			const targetId = selected.id;
			await change(
				() => {
					edits.props[targetId] = { ...edits.props[targetId], ...values };
				},
				"Prop moved.",
				{ kind: "prop-transform", id: targetId },
			);
		},
		reset: restoreDefaultMap,
	};
}
