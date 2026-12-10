import {
	ArcRotateCamera,
	Color3,
	Color4,
	DirectionalLight,
	HemisphericLight,
	SceneLoader,
	Vector3,
} from "@babylonjs/core";
import "@babylonjs/loaders/glTF/index.js";
import { CITY_ASSETS } from "../../shared/city-assets.js";
import { terrainHeight } from "../../shared/world.js";
import { createBabylonEngine } from "../babylon-engine.js";

function categoryIcon(cat) {
	const lc = cat.toLowerCase();
	if (lc.includes("build") || lc.includes("struct") || lc.includes("tower"))
		return "🏢";
	if (lc.includes("tree") || lc.includes("plant") || lc.includes("foliage") || lc.includes("nature"))
		return "🌲";
	if (lc.includes("rock") || lc.includes("crystal") || lc.includes("stone"))
		return "🪨";
	if (lc.includes("vehicle") || lc.includes("car") || lc.includes("ship") || lc.includes("container"))
		return "🚚";
	if (lc.includes("wall") || lc.includes("fence") || lc.includes("barrier") || lc.includes("cover"))
		return "🧱";
	if (lc.includes("light") || lc.includes("lamp") || lc.includes("sign") || lc.includes("street"))
		return "🚦";
	if (lc.includes("ruin") || lc.includes("debris") || lc.includes("rubble"))
		return "🏚";
	return "📦";
}

export function mountAssetBrowser(container, adapter, report) {
	const drawer = document.createElement("section");
	drawer.className = "ed-prop-drawer";
	drawer.innerHTML = `
		<div class="ed-prop-swap-banner" hidden>
			<span data-swap-label>Select a replacement model…</span>
			<button type="button" data-cancel-swap>Cancel</button>
		</div>
		<div class="ed-prop-bar">
			<div class="ed-prop-search">
				<span class="ed-prop-search-ico">⌕</span>
				<input type="search" placeholder="Search props, buildings, cover…" aria-label="Search prop drawer">
			</div>
			<div class="ed-prop-cats" role="tablist"></div>
			<span class="ed-prop-count"></span>
			<button type="button" class="ed-prop-collapse" data-collapse title="Collapse / expand prop drawer">▾</button>
		</div>
		<div class="ed-prop-grid-wrap">
			<div class="ed-prop-grid"></div>
		</div>
	`;
	container.append(drawer);

	const swapBanner = drawer.querySelector(".ed-prop-swap-banner");
	const swapLabel = drawer.querySelector("[data-swap-label]");
	const cancelSwapBtn = drawer.querySelector("[data-cancel-swap]");
	const catsEl = drawer.querySelector(".ed-prop-cats");
	const searchInput = drawer.querySelector(".ed-prop-search input");
	const countEl = drawer.querySelector(".ed-prop-count");
	const collapseBtn = drawer.querySelector("[data-collapse]");
	const grid = drawer.querySelector(".ed-prop-grid");

	let activeCategory = "";
	let activePlacement = null;
	let swapTarget = null; // { id, name } when in "Change Object" swap mode
	let collapsed = false;
	let favorites = [];
	let recent = [];
	try {
		favorites = JSON.parse(localStorage.getItem("wv-editor-favorites") ?? "[]");
		recent = JSON.parse(localStorage.getItem("wv-editor-recent") ?? "[]");
	} catch {}

	const categories = [
		{ id: "", label: "All", icon: "⊞" },
		{ id: "favorites", label: "Favorites", icon: "★" },
		{ id: "recent", label: "Recent", icon: "◷" },
		...[...new Set(CITY_ASSETS.map((a) => a.category))].map((c) => ({
			id: c,
			label: c,
			icon: categoryIcon(c),
		})),
	];

	function setCollapsed(next) {
		collapsed = next;
		drawer.classList.toggle("collapsed", collapsed);
		collapseBtn.textContent = collapsed ? "▴" : "▾";
		adapter.events.emit("prop-drawer-state", { collapsed });
	}

	collapseBtn.onclick = () => setCollapsed(!collapsed);

	adapter.events.on("toggle-prop-drawer", (forceOpen) => {
		if (typeof forceOpen === "boolean") setCollapsed(!forceOpen);
		else setCollapsed(!collapsed);
	});

	function setSwapMode(target) {
		swapTarget = target ?? null;
		swapBanner.hidden = !swapTarget;
		drawer.classList.toggle("swap-mode", Boolean(swapTarget));
		if (swapTarget) {
			swapLabel.textContent = `Swapping "${swapTarget.name}" — click any prop below to replace`;
			setCollapsed(false);
			adapter.events.emit("placement-mode", null);
		}
	}

	cancelSwapBtn.onclick = () => setSwapMode(null);
	adapter.events.on("change-object-mode", (target) => setSwapMode(target));

	function renderCategories() {
		catsEl.replaceChildren();
		for (const cat of categories) {
			const b = document.createElement("button");
			b.type = "button";
			b.role = "tab";
			b.className = cat.id === activeCategory ? "active" : "";
			b.title = cat.label;
			b.innerHTML = `<span class="cat-ico">${cat.icon}</span><span class="cat-txt">${cat.label}</span>`;
			b.onclick = () => {
				activeCategory = cat.id;
				renderCategories();
				refresh();
			};
			catsEl.append(b);
		}
	}

	// ── Single Offscreen Babylon Thumbnail Renderer ─────────────────────────
	const thumbnails = new Map();
	let thumbEngine = null;
	let thumbScene = null;
	let thumbCamera = null;
	let thumbCanvas = null;
	let thumbQueue = Promise.resolve();
	let disposed = false;

	function ensureThumbEngine() {
		if (thumbEngine) return;
		thumbCanvas = document.createElement("canvas");
		thumbCanvas.width = 128;
		thumbCanvas.height = 128;
		const created = createBabylonEngine(thumbCanvas, {
			alpha: true,
			antialias: true,
			preserveDrawingBuffer: true,
		});
		thumbEngine = created.engine;
		thumbScene = created.scene;
		thumbScene.clearColor = new Color4(0, 0, 0, 0);

		const hemi = new HemisphericLight("thumbHemi", new Vector3(0, 1, 0), thumbScene);
		hemi.intensity = 1.65;
		hemi.diffuse = Color3.FromHexString("#e8f4ff");
		hemi.groundColor = Color3.FromHexString("#384354");

		const dir = new DirectionalLight("thumbDir", new Vector3(-0.6, -1, -0.7), thumbScene);
		dir.intensity = 2.0;
		dir.diffuse = Color3.FromHexString("#fff5e6");

		thumbCamera = new ArcRotateCamera(
			"thumbCam",
			Math.PI / 4,
			Math.PI / 3,
			5,
			Vector3.Zero(),
			thumbScene,
		);
		thumbCamera.fov = (35 * Math.PI) / 180;
		thumbCamera.minZ = 0.02;
		thumbCamera.maxZ = 500;
		thumbScene.activeCamera = thumbCamera;
	}

	function renderThumbnail(asset, img) {
		if (thumbnails.has(asset.id)) {
			img.src = thumbnails.get(asset.id);
			return;
		}
		thumbQueue = thumbQueue.then(async () => {
			if (disposed || thumbnails.has(asset.id)) {
				if (thumbnails.has(asset.id)) img.src = thumbnails.get(asset.id);
				return;
			}
			let container = null;
			try {
				ensureThumbEngine();
				const url = `/environment/${asset.id}.glb?v=${asset.packSha256?.slice(0, 12) ?? asset.sha256.slice(0, 12)}`;
				container = await SceneLoader.LoadAssetContainerAsync(
					"",
					url,
					thumbScene,
					undefined,
					".glb",
				);
				if (disposed) {
					container.dispose();
					return;
				}
				container.addAllToScene();

				let minX = Infinity;
				let minY = Infinity;
				let minZ = Infinity;
				let maxX = -Infinity;
				let maxY = -Infinity;
				let maxZ = -Infinity;

				for (const m of container.meshes) {
					m.useVertexColors = false;
					m.computeWorldMatrix(true);
					if (m.getTotalVertices() === 0) continue;
					m.refreshBoundingInfo();
					const bb = m.getBoundingInfo().boundingBox;
					minX = Math.min(minX, bb.minimumWorld.x);
					minY = Math.min(minY, bb.minimumWorld.y);
					minZ = Math.min(minZ, bb.minimumWorld.z);
					maxX = Math.max(maxX, bb.maximumWorld.x);
					maxY = Math.max(maxY, bb.maximumWorld.y);
					maxZ = Math.max(maxZ, bb.maximumWorld.z);
				}

				if (!Number.isFinite(minX)) {
					minX = -0.5;
					minY = 0;
					minZ = -0.5;
					maxX = 0.5;
					maxY = 1;
					maxZ = 0.5;
				}
				const cx = (minX + maxX) * 0.5;
				const cy = (minY + maxY) * 0.5;
				const cz = (minZ + maxZ) * 0.5;
				const span = Math.max(maxX - minX, maxY - minY, maxZ - minZ, 0.25);

				thumbCamera.target.set(cx, cy, cz);
				thumbCamera.alpha = Math.PI / 4;
				thumbCamera.beta = Math.PI / 3;
				thumbCamera.radius = span * 2.15;
				thumbCamera.minZ = Math.max(0.01, span * 0.02);
				thumbCamera.maxZ = Math.max(100, span * 25);

				thumbScene.render();
				const dataUrl = thumbCanvas.toDataURL("image/png");
				thumbnails.set(asset.id, dataUrl);
				img.src = dataUrl;
			} catch {
				img.alt = "No preview";
			} finally {
				if (container) {
					container.removeAllFromScene();
					container.dispose();
				}
			}
		});
	}

	function recordRecent(assetId) {
		recent = [assetId, ...recent.filter((id) => id !== assetId)].slice(0, 30);
		try {
			localStorage.setItem("wv-editor-recent", JSON.stringify(recent));
		} catch {}
	}

	async function place(asset, x = 0, z = 0, yaw = 0) {
		try {
			const d = adapter.exportMap();
			const y = adapter.profile === "map" ? terrainHeight(x, z) : 0;
			const newId =
				adapter.profile === "map"
					? `custom:${crypto.randomUUID()}`
					: crypto.randomUUID();
			const defaultScale =
				adapter.profile === "lobby"
					? Math.min(1, 6 / asset.size.y, 8 / Math.max(asset.size.x, asset.size.z))
					: 1;
			d.editor.objects.push({
				id: newId,
				name: asset.id,
				type: "prop",
				layer: "default",
				tags: [],
				x,
				y,
				z,
				scale: defaultScale,
				pitch: 0,
				yaw,
				roll: 0,
				properties: { assetId: asset.id },
			});
			await adapter.loadMap(d, { editObjects: true });
			recordRecent(asset.id);
			adapter.events.emit("select", newId);
			adapter.events.emit("selection-set", [newId]);
			report(`Placed ${asset.id}`);
		} catch (e) {
			report(e.message);
		}
	}

	async function swapSelectedTo(asset) {
		try {
			if (adapter.tools.tools.has("swap-prop-asset")) {
				await adapter.tools.run("swap-prop-asset", asset.id);
			} else if (swapTarget?.id) {
				// Lobby fallback: swap assetId in document directly
				const d = adapter.exportMap();
				const o = d.editor?.objects?.find((item) => item.id === swapTarget.id);
				if (o) {
					o.name = asset.id;
					o.properties = { ...o.properties, assetId: asset.id };
					await adapter.loadMap(d);
				}
			}
			recordRecent(asset.id);
			setSwapMode(null);
			report(`Swapped model to ${asset.id}`);
		} catch (e) {
			report(e.message);
		}
	}

	adapter.tools.register("asset-place", (id, x = 0, z = 0, yaw = 0) => {
		const asset = CITY_ASSETS.find((a) => a.id === id);
		if (asset) return place(asset, x, z, yaw);
	});

	adapter.events.on("placement-mode", (asset) => {
		activePlacement = asset;
		for (const card of grid.querySelectorAll(".ed-prop-card")) {
			card.classList.toggle("active", Boolean(asset) && card.dataset.id === asset.id);
		}
	});

	const observer = new IntersectionObserver(
		(entries) => {
			for (const entry of entries) {
				if (entry.isIntersecting) {
					const img = entry.target;
					const asset = CITY_ASSETS.find((a) => a.id === img.dataset.asset);
					observer.unobserve(img);
					if (asset) renderThumbnail(asset, img);
				}
			}
		},
		{ root: grid, rootMargin: "80px" },
	);

	function refresh() {
		observer.disconnect();
		grid.replaceChildren();
		const q = searchInput.value.trim().toLowerCase();
		const list = CITY_ASSETS.filter(
			(a) =>
				(!q ||
					a.id.toLowerCase().includes(q) ||
					a.category.toLowerCase().includes(q)) &&
				(!activeCategory ||
					(activeCategory === "favorites"
						? favorites.includes(a.id)
						: activeCategory === "recent"
							? recent.includes(a.id)
							: a.category === activeCategory)),
		);
		countEl.textContent = `${list.length}`;

		for (const asset of list) {
			const card = document.createElement("div");
			card.className =
				"ed-prop-card" +
				(activePlacement?.id === asset.id ? " active" : "");
			card.dataset.id = asset.id;
			card.draggable = true;
			const isFav = favorites.includes(asset.id);
			card.innerHTML = `
				<div class="ed-prop-thumb">
					<img alt="${asset.id}" data-asset="${asset.id}" loading="lazy">
					<button type="button" class="ed-prop-fav ${isFav ? "is-fav" : ""}" aria-label="Favorite ${asset.id}" title="Favorite">${isFav ? "★" : "☆"}</button>
				</div>
				<div class="ed-prop-name" title="${asset.id}">${asset.id}</div>
				<div class="ed-prop-dims">${asset.size.x.toFixed(1)}×${asset.size.y.toFixed(1)}×${asset.size.z.toFixed(1)}m</div>
			`;

			card.onclick = (e) => {
				if (e.target.closest(".ed-prop-fav")) return;
				adapter.events.emit("asset-selected", asset);
				if (swapTarget) {
					void swapSelectedTo(asset);
					return;
				}
				const next = activePlacement?.id === asset.id ? null : asset;
				adapter.events.emit("placement-mode", next);
			};

			card.ondragstart = (e) => {
				e.dataTransfer.setData("application/x-wv-asset", asset.id);
				adapter.events.emit("asset-ghost", asset);
			};
			card.ondragend = () => adapter.events.emit("asset-ghost", null);

			card.querySelector(".ed-prop-fav").onclick = (e) => {
				e.stopPropagation();
				favorites = favorites.includes(asset.id)
					? favorites.filter((id) => id !== asset.id)
					: [asset.id, ...favorites];
				try {
					localStorage.setItem("wv-editor-favorites", JSON.stringify(favorites));
				} catch {}
				refresh();
			};

			grid.append(card);
			observer.observe(card.querySelector("img"));
		}
	}

	searchInput.oninput = refresh;
	renderCategories();
	refresh();

	return () => {
		disposed = true;
		observer.disconnect();
		thumbScene?.dispose();
		thumbEngine?.dispose();
	};
}
