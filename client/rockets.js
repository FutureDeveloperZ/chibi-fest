import {
	Color3,
	Constants,
	MeshBuilder,
	PBRMaterial,
	Quaternion,
	StandardMaterial,
	TransformNode,
	Vector3,
} from "@babylonjs/core";

export function createRockets(scene) {
	const models = new Map();
	const blasts = new Map();
	const up = new Vector3(0, 1, 0);
	const velocity = new Vector3();

	const casing = new PBRMaterial("rocketCasing", scene);
	casing.albedoColor = Color3.FromHexString("#676f69");
	casing.metallic = 0.55;
	casing.roughness = 0.43;

	const jet = new StandardMaterial("rocketJet", scene);
	jet.emissiveColor = Color3.FromHexString("#ffa33d");
	jet.disableLighting = true;

	const bodyTemplate = MeshBuilder.CreateCylinder(
		"rocketBodyTemplate",
		{
			diameterTop: 0.18,
			diameterBottom: 0.24,
			height: 0.49,
			tessellation: 8,
		},
		scene,
	);
	bodyTemplate.material = casing;
	bodyTemplate.setEnabled(false);

	const noseTemplate = MeshBuilder.CreateCylinder(
		"rocketNoseTemplate",
		{
			diameterTop: 0,
			diameterBottom: 0.18,
			height: 0.18,
			tessellation: 8,
		},
		scene,
	);
	noseTemplate.material = casing;
	noseTemplate.setEnabled(false);

	const flameTemplate = MeshBuilder.CreateCylinder(
		"rocketFlameTemplate",
		{
			diameterTop: 0,
			diameterBottom: 0.21,
			height: 0.46,
			tessellation: 8,
		},
		scene,
	);
	flameTemplate.material = jet;
	flameTemplate.setEnabled(false);

	const blastTemplate = MeshBuilder.CreateIcoSphere(
		"rocketBlastTemplate",
		{ radius: 1, subdivisions: 2 },
		scene,
	);
	blastTemplate.setEnabled(false);

	function update(state) {
		const active = new Set();
		for (const rocket of state.rockets ?? []) {
			active.add(rocket.id);
			let model = models.get(rocket.id);
			if (!model) {
				const group = new TransformNode(`rocket_${rocket.id}`, scene);
				group.rotationQuaternion = new Quaternion();

				const body = bodyTemplate.createInstance(`rocketBody_${rocket.id}`);
				body.parent = group;

				const nose = noseTemplate.createInstance(`rocketNose_${rocket.id}`);
				nose.position.y = 0.325;
				nose.parent = group;

				const exhaust = flameTemplate.createInstance(
					`rocketFlame_${rocket.id}`,
				);
				exhaust.position.y = -0.46;
				exhaust.rotation.x = Math.PI;
				exhaust.parent = group;

				group.position.set(rocket.x, rocket.y, rocket.z);
				model = { group, target: new Vector3() };
				models.set(rocket.id, model);
			}
			model.target.set(rocket.x, rocket.y, rocket.z);
			velocity.set(rocket.vx, rocket.vy, rocket.vz);
			if (velocity.lengthSquared() > 1e-8) {
				velocity.normalize();
				Quaternion.FromUnitVectorsToRef(
					up,
					velocity,
					model.group.rotationQuaternion,
				);
			}
		}

		for (const [id, model] of models) {
			if (active.has(id)) continue;
			model.group.dispose();
			models.delete(id);
		}

		for (const impact of state.impacts ?? []) {
			if (blasts.has(impact.id)) continue;
			const mat = new StandardMaterial(`rocketBlastMat_${impact.id}`, scene);
			mat.emissiveColor = Color3.FromHexString("#ff9842");
			mat.disableLighting = true;
			mat.alpha = 1;
			mat.alphaMode = Constants.ALPHA_ADD;
			mat.disableDepthWrite = true;

			const mesh = blastTemplate.clone(`rocketBlast_${impact.id}`);
			mesh.setEnabled(true);
			mesh.material = mat;
			mesh.position.set(impact.x, impact.y + 0.08, impact.z);
			mesh.scaling.setAll(0.35);
			blasts.set(impact.id, { mesh, mat, age: 0 });
		}

		if (state.phase === "lobby") {
			for (const { mesh, mat } of blasts.values()) {
				mesh.dispose();
				mat.dispose();
			}
			blasts.clear();
		}
	}

	function draw(dt) {
		const blend = 1 - Math.exp(-dt * 32);
		for (const { group, target } of models.values()) {
			Vector3.LerpToRef(group.position, target, blend, group.position);
		}
		for (const [id, blast] of blasts) {
			blast.age += dt;
			blast.mesh.scaling.setAll(0.35 + blast.age * 9);
			blast.mat.alpha = Math.max(0, 1 - blast.age / 0.38);
			if (blast.age < 0.38) continue;
			blast.mesh.dispose();
			blast.mat.dispose();
			blasts.delete(id);
		}
	}

	function dispose() {
		for (const { group } of models.values()) group.dispose();
		models.clear();
		for (const { mesh, mat } of blasts.values()) {
			mesh.dispose();
			mat.dispose();
		}
		blasts.clear();
		bodyTemplate.dispose();
		noseTemplate.dispose();
		flameTemplate.dispose();
		blastTemplate.dispose();
		casing.dispose();
		jet.dispose();
	}

	return { update, draw, dispose };
}
