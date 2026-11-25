import * as THREE from "three";

export function createRockets(scene) {
	const models = new Map(),
		blasts = new Map();
	const up = new THREE.Vector3(0, 1, 0),
		velocity = new THREE.Vector3();
	const bodyGeometry = new THREE.CylinderGeometry(0.09, 0.12, 0.49, 8);
	const noseGeometry = new THREE.ConeGeometry(0.09, 0.18, 8);
	const flameGeometry = new THREE.ConeGeometry(0.105, 0.46, 8);
	const blastGeometry = new THREE.IcosahedronGeometry(1, 1);
	const casing = new THREE.MeshStandardMaterial({
		color: 0x676f69,
		metalness: 0.55,
		roughness: 0.43,
	});
	const jet = new THREE.MeshBasicMaterial({ color: 0xffa33d });
	function update(state) {
		const active = new Set();
		for (const rocket of state.rockets ?? []) {
			active.add(rocket.id);
			let model = models.get(rocket.id);
			if (!model) {
				const group = new THREE.Group();
				const nose = new THREE.Mesh(noseGeometry, casing);
				nose.position.y = 0.325;
				const exhaust = new THREE.Mesh(flameGeometry, jet);
				exhaust.position.y = -0.46;
				exhaust.rotation.x = Math.PI;
				group.add(new THREE.Mesh(bodyGeometry, casing), nose, exhaust);
				group.position.set(rocket.x, rocket.y, rocket.z);
				scene.add(group);
				model = { group, target: new THREE.Vector3() };
				models.set(rocket.id, model);
			}
			model.target.set(rocket.x, rocket.y, rocket.z);
			model.group.quaternion.setFromUnitVectors(
				up,
				velocity.set(rocket.vx, rocket.vy, rocket.vz).normalize(),
			);
		}
		for (const [id, model] of models) {
			if (active.has(id)) continue;
			model.group.removeFromParent();
			models.delete(id);
		}
		for (const impact of state.impacts ?? []) {
			if (blasts.has(impact.id)) continue;
			const mesh = new THREE.Mesh(
				blastGeometry,
				new THREE.MeshBasicMaterial({
					color: 0xff9842,
					transparent: true,
					depthWrite: false,
					blending: THREE.AdditiveBlending,
				}),
			);
			mesh.position.set(impact.x, impact.y + 0.08, impact.z);
			mesh.scale.setScalar(0.35);
			scene.add(mesh);
			blasts.set(impact.id, { mesh, age: 0 });
		}
		if (state.phase === "lobby") {
			for (const { mesh } of blasts.values()) {
				mesh.removeFromParent();
				mesh.material.dispose();
			}
			blasts.clear();
		}
	}
	function draw(dt) {
		for (const { group, target } of models.values())
			group.position.lerp(target, 1 - Math.exp(-dt * 32));
		for (const [id, blast] of blasts) {
			blast.age += dt;
			blast.mesh.scale.setScalar(0.35 + blast.age * 9);
			blast.mesh.material.opacity = Math.max(0, 1 - blast.age / 0.38);
			if (blast.age < 0.38) continue;
			blast.mesh.removeFromParent();
			blast.mesh.material.dispose();
			blasts.delete(id);
		}
	}
	return { update, draw };
}
