import * as THREE from "three";
export function createEditorMarkers(scene, read) {
	const group = new THREE.Group();
	group.name = "Editor gameplay objects";
	scene.add(group);
	let previous = "";
	let nextUpdate = 0;
	function clear() {
		for (const child of [...group.children]) {
			child.geometry?.dispose();
			child.material?.map?.dispose();
			child.material?.dispose();
			group.remove(child);
		}
	}
	function update() {
		if (performance.now() < nextUpdate) return;
		nextUpdate = performance.now() + 400;
		const doc = read()?.editor;
		const key = JSON.stringify(doc);
		if (key === previous) return;
		previous = key;
		clear();
		for (const o of doc?.objects ?? []) {
			if (
				doc.layers.some((l) => l.id === o.layer && !l.visible) ||
				o.type === "group" ||
				o.type === "prop"
			)
				continue;
			const color =
				doc.layers.find((l) => l.id === o.layer)?.color ?? "#70c7ff";
			if (o.type === "drop-route") {
				const route = new THREE.Line(
					new THREE.BufferGeometry().setFromPoints([
						new THREE.Vector3(o.x, o.y + 2, o.z),
						new THREE.Vector3(
							Number(o.properties.endX) || 0,
							o.y + 2,
							Number(o.properties.endZ) || 0,
						),
					]),
					new THREE.LineBasicMaterial({ color, depthTest: false }),
				);
				route.userData.editorObject = o.id;
				group.add(route);
			}
			const radius = [
				"storm",
				"poi",
				"protection",
				"kill-volume",
				"no-build",
			].includes(o.type)
				? Math.max(1, Number(o.properties.radius) || 10)
				: 1;
			const mesh = new THREE.Mesh(
				new THREE.TorusGeometry(radius, 0.12, 4, 48),
				new THREE.MeshBasicMaterial({
					color,
					depthTest: false,
					transparent: true,
					opacity: 0.8,
				}),
			);
			mesh.rotation.x = Math.PI / 2;
			mesh.position.set(o.x, o.y + 0.3, o.z);
			mesh.userData.editorObject = o.id;
			group.add(mesh);
			const canvas = document.createElement("canvas");
			canvas.width = 512;
			canvas.height = 64;
			const ctx = canvas.getContext("2d");
			ctx.fillStyle = "#101722cc";
			ctx.fillRect(0, 0, 512, 64);
			ctx.fillStyle = color;
			ctx.font = "28px sans-serif";
			ctx.fillText(o.name, 12, 42);
			const sprite = new THREE.Sprite(
				new THREE.SpriteMaterial({
					map: new THREE.CanvasTexture(canvas),
					depthTest: false,
				}),
			);
			sprite.position.set(o.x, o.y + 3, o.z);
			sprite.scale.set(12, 1.5, 1);
			group.add(sprite);
		}
	}
	return {
		update,
		dispose() {
			clear();
			scene.remove(group);
		},
	};
}
