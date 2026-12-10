import {
	Color3,
	DynamicTexture,
	Mesh,
	MeshBuilder,
	StandardMaterial,
	TransformNode,
	Vector3,
} from "@babylonjs/core";

export function createEditorMarkers(scene, read) {
	const group = new TransformNode("Editor gameplay objects", scene);
	const createdMeshes = [];
	const createdMaterials = [];
	const createdTextures = [];
	let previous = "";

	function clear() {
		for (const mesh of createdMeshes) {
			if (!mesh.isDisposed()) mesh.dispose(false, false);
		}
		createdMeshes.length = 0;
		for (const mat of createdMaterials) {
			mat.dispose(false, false);
		}
		createdMaterials.length = 0;
		for (const tex of createdTextures) {
			tex.dispose();
		}
		createdTextures.length = 0;
	}

	function update() {
		if (!scene || scene.isDisposed) return;
		const doc = read()?.editor;
		const markers = (doc?.objects ?? []).filter(
			(o) => o.type !== "prop" && o.type !== "group",
		);
		const key = JSON.stringify({
			layers: (doc?.layers ?? []).map((l) => [l.id, l.visible, l.color]),
			markers,
		});
		if (key === previous) return;
		previous = key;
		clear();

		for (const o of markers) {
			if (doc.layers.some((l) => l.id === o.layer && !l.visible)) continue;
			const hex =
				doc.layers.find((l) => l.id === o.layer)?.color ?? "#38bdf8";
			const color3 = Color3.FromHexString(hex);

			if (o.type === "drop-route") {
				const route = MeshBuilder.CreateLines(
					`markerRoute_${o.id}`,
					{
						points: [
							new Vector3(o.x, o.y + 2, o.z),
							new Vector3(
								Number(o.properties?.endX) || 0,
								o.y + 2,
								Number(o.properties?.endZ) || 0,
							),
						],
					},
					scene,
				);
				route.color = color3;
				route.renderingGroupId = 1;
				route.parent = group;
				route.metadata = { editorObject: o.id };
				route.userData = route.metadata;
				createdMeshes.push(route);
			}

			const radius = [
				"storm",
				"poi",
				"protection",
				"kill-volume",
				"no-build",
			].includes(o.type)
				? Math.max(1, Number(o.properties?.radius) || 10)
				: 1;

			const ringMat = new StandardMaterial(`markerRingMat_${o.id}`, scene);
			ringMat.emissiveColor = color3;
			ringMat.disableLighting = true;
			ringMat.alpha = 0.85;
			ringMat.backFaceCulling = false;
			createdMaterials.push(ringMat);

			// Babylon CreateTorus lies flat in the XZ plane by default.
			const ring = MeshBuilder.CreateTorus(
				`markerRing_${o.id}`,
				{
					diameter: radius * 2,
					thickness: Math.min(0.45, Math.max(0.22, radius * 0.025)),
					tessellation: 48,
				},
				scene,
			);
			ring.material = ringMat;
			ring.position.set(o.x, o.y + 0.35, o.z);
			ring.renderingGroupId = 1;
			ring.parent = group;
			ring.metadata = { editorObject: o.id };
			ring.userData = ring.metadata;
			createdMeshes.push(ring);

			const tex = new DynamicTexture(
				`markerLabelTex_${o.id}`,
				{ width: 512, height: 64 },
				scene,
				false,
			);
			const ctx = tex.getContext();
			ctx.clearRect(0, 0, 512, 64);
			ctx.fillStyle = "rgba(11, 16, 24, 0.86)";
			ctx.fillRect(0, 0, 512, 64);
			ctx.strokeStyle = hex;
			ctx.lineWidth = 3;
			ctx.strokeRect(2, 2, 508, 60);
			ctx.fillStyle = hex;
			ctx.font = "700 28px 'Ark DIN', system-ui, sans-serif";
			ctx.fillText(`${o.name} [${o.type}]`.slice(0, 40), 16, 42, 480);
			tex.hasAlpha = true;
			tex.update(true);
			createdTextures.push(tex);

			const labelMat = new StandardMaterial(`markerLabelMat_${o.id}`, scene);
			labelMat.diffuseTexture = tex;
			labelMat.emissiveTexture = tex;
			labelMat.opacityTexture = tex;
			labelMat.disableLighting = true;
			labelMat.backFaceCulling = false;
			createdMaterials.push(labelMat);

			const label = MeshBuilder.CreatePlane(
				`markerLabel_${o.id}`,
				{ width: 12, height: 1.5 },
				scene,
			);
			label.material = labelMat;
			label.billboardMode = Mesh.BILLBOARDMODE_ALL;
			label.position.set(o.x, o.y + 3.1, o.z);
			label.renderingGroupId = 1;
			label.parent = group;
			label.metadata = { editorObject: o.id };
			label.userData = label.metadata;
			createdMeshes.push(label);
		}
	}

	return {
		update,
		dispose() {
			clear();
			if (!group.isDisposed()) group.dispose();
		},
	};
}
