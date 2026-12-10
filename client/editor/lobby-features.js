import {
	Color3,
	DynamicTexture,
	Mesh,
	MeshBuilder,
	PointLight,
	StandardMaterial,
	TransformNode,
	Vector3,
} from "@babylonjs/core";

export function createLobbyFeatures(scene, camera, canvas) {
	const group = new TransformNode("lobbyFeatures", scene);
	const billboards = [];
	const lights = [];
	let applied = null;
	let dynamicKey = "";
	const sounds = new Map();
	const soundPos = new Vector3();

	const unlock = () => {
		for (const item of sounds.values()) void item.audio.play().catch(() => {});
	};
	window.addEventListener("pointerdown", unlock);

	function clear() {
		for (const entry of billboards) {
			entry.mesh.dispose();
			entry.material.dispose();
			entry.texture.dispose();
		}
		billboards.length = 0;
		for (const light of lights) {
			light.dispose();
		}
		lights.length = 0;
	}

	function update(layout, players = []) {
		const time = performance.now() / 1000;
		for (const entry of billboards) {
			const object = entry.object;
			if (object.properties.animation === "float") {
				entry.mesh.position.y = object.y + 2 + Math.sin(time * 2) * 0.2;
			}
			if (object.properties.animation === "pulse") {
				entry.material.alpha = 0.65 + 0.35 * Math.sin(time * 2);
			}
		}

		for (const item of sounds.values()) {
			soundPos.set(item.object.x, item.object.y, item.object.z);
			item.audio.volume =
				Math.max(0, Math.min(1, Number(item.object.properties.volume) || 0.5)) /
				(1 + Vector3.Distance(camera.position, soundPos) * 0.05);
		}

		const nextDynamicKey =
			players.filter((p) => p.modelId).length +
			":" +
			(players.find((p) => p.local)?.name ?? "Commander");
		if (applied === layout && dynamicKey === nextDynamicKey) return;
		applied = layout;
		dynamicKey = nextDynamicKey;

		for (const [id, item] of sounds) {
			if (
				!layout.editor?.objects.some(
					(o) => o.id === id && o.properties.source === item.source,
				)
			) {
				item.audio.pause();
				sounds.delete(id);
			}
		}

		clear();
		for (const o of layout.editor?.objects ?? []) {
			if (
				o.type === "prop" ||
				o.type === "group" ||
				layout.editor.layers.some((l) => l.id === o.layer && !l.visible)
			)
				continue;

			if (o.type === "sound") {
				const source = String(o.properties.source ?? "");
				if (
					source.startsWith("/") &&
					!source.startsWith("//") &&
					!sounds.has(o.id)
				) {
					const audio = new Audio(source);
					audio.loop = o.properties.loop !== false;
					audio.volume = 0;
					sounds.set(o.id, { audio, source, object: o });
				}
				continue;
			}

			if (o.type === "light") {
				const light = new PointLight(
					`lobbyLight_${o.id}`,
					new Vector3(o.x, o.y, o.z),
					scene,
				);
				const tint = Color3.FromHexString(o.properties.color ?? "#70c7ff");
				light.diffuse = tint;
				light.specular = tint;
				light.intensity = Math.min(100, Number(o.properties.intensity) || 3);
				light.range = Math.min(100, Number(o.properties.range) || 20);
				light.parent = group;
				lights.push(light);
				continue;
			}

			const texture = new DynamicTexture(
				`lobbyFeatureTex_${o.id}`,
				{ width: 512, height: 128 },
				scene,
				true,
			);
			texture.hasAlpha = true;
			const ctx = texture.getContext();
			ctx.clearRect(0, 0, 512, 128);
			ctx.fillStyle = "#101722dd";
			ctx.fillRect(0, 0, 512, 128);
			ctx.strokeStyle = o.properties.color ?? "#70c7ff";
			ctx.lineWidth = 3;
			ctx.strokeRect(2, 2, 508, 124);
			ctx.fillStyle = o.properties.color ?? "#70c7ff";
			ctx.font = `${Math.max(16, Math.min(64, Number(o.properties.fontSize) || 30))}px ${String(o.properties.font ?? "sans-serif").slice(0, 80)}`;
			const text = String(o.properties.text ?? o.name)
				.replaceAll(
					"{online_players}",
					String(players.filter((p) => p.modelId).length),
				)
				.replaceAll(
					"{player_name}",
					players.find((p) => p.local)?.name ?? "Commander",
				)
				.replaceAll("{rank}", "Commander");
			if (o.properties.outline) {
				ctx.strokeStyle = o.properties.outlineColor ?? "#08101a";
				ctx.lineWidth = 4;
				ctx.strokeText(text.slice(0, 80), 16, 74, 480);
			}
			ctx.fillText(text.slice(0, 80), 16, 74, 480);
			texture.update(true);

			const material = new StandardMaterial(`lobbyFeatureMat_${o.id}`, scene);
			material.emissiveTexture = texture;
			material.opacityTexture = texture;
			material.disableLighting = true;
			material.backFaceCulling = false;

			const plane = MeshBuilder.CreatePlane(
				`lobbyFeature_${o.id}`,
				{ width: 1, height: 1 },
				scene,
			);
			plane.billboardMode = Mesh.BILLBOARDMODE_ALL;
			plane.position.set(o.x, o.y + 2, o.z);
			plane.scaling.set(o.scale * 5, o.scale * 1.25, 1);
			plane.material = material;
			plane.isPickable = true;
			plane.parent = group;
			plane.metadata = { lobbyFeature: o };
			plane.userData = plane.metadata;
			billboards.push({ mesh: plane, material, texture, object: o });
		}
	}

	const click = (e) => {
		const rect = canvas.getBoundingClientRect();
		if (!rect.width || !rect.height) return;
		const hit = scene.pick(
			e.clientX - rect.left,
			e.clientY - rect.top,
			(mesh) => Boolean(mesh.metadata?.lobbyFeature),
			false,
			camera,
		);
		const o = hit?.hit ? hit.pickedMesh?.metadata?.lobbyFeature : null;
		if (!o) return;
		const action =
			o.properties.action ??
			{ portal: "maps", queue: "ready", shop: "roster", npc: "roster" }[o.type];
		if (["maps", "roster", "settings", "ready"].includes(action)) {
			canvas.closest(".wv")?.querySelector(`[data-act="${action}"]`)?.click();
		}
	};
	canvas.addEventListener("click", click);

	return {
		update,
		dispose() {
			for (const item of sounds.values()) item.audio.pause();
			sounds.clear();
			window.removeEventListener("pointerdown", unlock);
			clear();
			group.dispose();
			canvas.removeEventListener("click", click);
		},
	};
}
