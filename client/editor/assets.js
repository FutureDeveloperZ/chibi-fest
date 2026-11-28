import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { CITY_ASSETS } from "../../shared/city-assets.js";
export function mountAssetBrowser(shell, adapter, report) {
	const panel = document.createElement("details");
	panel.className = "editor-assets";
	panel.innerHTML =
		'<summary>Asset browser</summary><input placeholder="Search assets" aria-label="Search asset browser"><select aria-label="Asset category"><option value="">All categories</option><option value="favorites">Favorites</option><option value="recent">Recent</option></select><div class="editor-asset-grid"></div>';
	shell.append(panel);
	const input = panel.querySelector("input"),
		select = panel.querySelector("select"),
		grid = panel.querySelector("div"),
		loader = new GLTFLoader();
	let favorites = [],
		recent = [];
	try {
		favorites = JSON.parse(localStorage.getItem("wv-editor-favorites") ?? "[]");
		recent = JSON.parse(localStorage.getItem("wv-editor-recent") ?? "[]");
	} catch {}
	for (const category of [...new Set(CITY_ASSETS.map((a) => a.category))])
		select.add(new Option(category, category));
	const thumbnails = new Map();
	let renderer = null,
		queue = Promise.resolve();
	async function thumbnail(asset, img) {
		if (thumbnails.has(asset.id)) {
			img.src = thumbnails.get(asset.id);
			return;
		}
		queue = queue.then(async () => {
			try {
				renderer ??= new THREE.WebGLRenderer({ alpha: true, antialias: true });
				renderer.setSize(128, 128, false);
				const gltf = await loader.loadAsync(
						`/environment/${asset.id}.glb?v=${asset.packSha256?.slice(0, 12) ?? asset.sha256.slice(0, 12)}`,
					),
					scene = new THREE.Scene();
				scene.add(gltf.scene, new THREE.HemisphereLight(0xffffff, 0x455064, 3));
				const light = new THREE.DirectionalLight(0xffffff, 3);
				light.position.set(5, 10, 7);
				scene.add(light);
				gltf.scene.traverse((o) => {
					for (const m of [].concat(o.material ?? [])) m.vertexColors = false;
				});
				const bounds = new THREE.Box3().setFromObject(gltf.scene),
					center = bounds.getCenter(new THREE.Vector3()),
					size = bounds.getSize(new THREE.Vector3()),
					span = Math.max(size.x, size.y, size.z);
				const camera = new THREE.PerspectiveCamera(35, 1, 0.01, span * 20);
				camera.position
					.copy(center)
					.add(
						new THREE.Vector3(1, 0.7, 1).normalize().multiplyScalar(span * 2.2),
					);
				camera.lookAt(center);
				renderer.render(scene, camera);
				const url = renderer.domElement.toDataURL();
				thumbnails.set(asset.id, url);
				img.src = url;
				gltf.scene.traverse((o) => {
					o.geometry?.dispose();
					for (const m of [].concat(o.material ?? [])) {
						for (const value of Object.values(m))
							if (value?.isTexture) value.dispose();
						m.dispose();
					}
				});
			} catch {
				img.alt = "Preview unavailable";
			}
		});
	}
	async function place(asset, x = 0, z = 0) {
		try {
			const d = adapter.exportMap();
			d.editor.objects.push({
				id: crypto.randomUUID(),
				name: asset.id,
				type: "prop",
				layer: "default",
				tags: [],
				x,
				y: 0,
				z,
				scale: 1,
				yaw: 0,
				properties: { assetId: asset.id },
			});
			await adapter.loadMap(d);
			recent = [asset.id, ...recent.filter((id) => id !== asset.id)].slice(
				0,
				30,
			);
			localStorage.setItem("wv-editor-recent", JSON.stringify(recent));
			report("Placed " + asset.id);
		} catch (e) {
			report(e.message);
		}
	}
	adapter.tools.register("asset-place", (id, x, z) => {
		const asset = CITY_ASSETS.find((a) => a.id === id);
		if (asset) return place(asset, x, z);
	});
	const observer = new IntersectionObserver(
		(entries) => {
			for (const entry of entries)
				if (entry.isIntersecting) {
					const img = entry.target,
						asset = CITY_ASSETS.find((a) => a.id === img.dataset.asset);
					observer.unobserve(img);
					void thumbnail(asset, img);
				}
		},
		{ root: panel, rootMargin: "50px" },
	);
	function refresh() {
		observer.disconnect();
		grid.replaceChildren();
		const list = CITY_ASSETS.filter(
			(a) =>
				(!select.value ||
					select.value === a.category ||
					(select.value === "favorites" && favorites.includes(a.id)) ||
					(select.value === "recent" && recent.includes(a.id))) &&
				a.id.toLowerCase().includes(input.value.toLowerCase()),
		);
		for (const asset of list) {
			const card = document.createElement("div");
			card.className = "editor-asset-card";
			card.draggable = true;
			card.title = asset.id;
			const img = document.createElement("img");
			img.width = 128;
			img.height = 128;
			img.alt = asset.id;
			img.dataset.asset = asset.id;
			const name = document.createElement("span");
			name.textContent = asset.id.replace(/^f[cae]bg_/, "");
			const add = document.createElement("button");
			add.textContent = "Place";
			add.onclick = () => place(asset);
			const star = document.createElement("button");
			star.textContent = favorites.includes(asset.id) ? "★" : "☆";
			star.title = "Toggle favorite";
			star.onclick = () => {
				favorites = favorites.includes(asset.id)
					? favorites.filter((id) => id !== asset.id)
					: [...favorites, asset.id];
				localStorage.setItem("wv-editor-favorites", JSON.stringify(favorites));
				refresh();
			};
			card.ondragstart = (e) => {
				e.dataTransfer.setData("application/x-wv-asset", asset.id);
				adapter.events.emit("asset-ghost", asset);
			};
			card.ondragend = () => adapter.events.emit("asset-ghost", null);
			card.append(img, name, add, star);
			grid.append(card);
			observer.observe(img);
		}
	}
	input.oninput = refresh;
	select.onchange = refresh;
	panel.ontoggle = () => {
		if (panel.open) refresh();
	};
	window.addEventListener(
		"pagehide",
		() => {
			observer.disconnect();
			renderer?.dispose();
		},
		{ once: true },
	);
}
