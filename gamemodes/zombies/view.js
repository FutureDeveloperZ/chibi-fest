import { createPackFinish } from "./pack-finish.js";
import {
	Color3,
	FreeCamera,
	MeshBuilder,
	PointLight,
	StandardMaterial,
	Tools,
	TransformNode,
	Vector3,
} from "@babylonjs/core";
import { battleAudio } from "../../client/battle-audio.js";
import { createBabylonEngine } from "../../client/babylon-engine.js";
import { createGameFeel } from "../../client/game-feel.js";
import { createGunSlot } from "../../client/guns.js";
import { acquireCharacterPack, loadCharacter } from "../../client/models.js";
import { settings } from "../../client/settings.js";
import { createBunkerArt } from "./room-art.js";
import { boosts, eyeLevel, weaponFor } from "./survival.js";

export function createSurvivalView(canvas, notify, map) {
	const { engine, scene } = createBabylonEngine(canvas);
	const camera = new FreeCamera("survivor", Vector3.Zero(), scene);
	camera.minZ = 0.035;
	camera.maxZ = 90;
	camera.fov = Tools.ToRadians(74);
	scene.activeCamera = camera;
	const updateBunker = createBunkerArt(scene, map);
	const feel = createGameFeel();
	const finish = createPackFinish(scene);
	let upgraded = false,
		surfaces = [];
	function applyFinish() {
		for (const [mesh, material] of surfaces)
			if (!mesh.isDisposed()) mesh.material = upgraded ? finish : material;
	}
	const hands = createGunSlot(
		scene,
		camera,
		0.19,
		-0.23,
		-0.47,
		0.73,
		notify,
		(object) => {
			surfaces = object
				.getChildMeshes()
				.filter((mesh) => mesh.material)
				.map((mesh) => [mesh, mesh.material]);
			applyFinish();
			feel.equip();
		},
		true,
	);
	const actors = new Map();
	const drops = new Map();
	const chargeMaterials = new Map();
	const corruption = new StandardMaterial("corruption", scene);
	corruption.diffuseColor = Color3.FromHexString("#73464c");
	corruption.emissiveColor = Color3.FromHexString("#451027");
	const eyeLight = new StandardMaterial("corrupted glow", scene);
	eyeLight.disableLighting = true;
	eyeLight.emissiveColor = Color3.FromHexString("#ff3045");

	const muzzle = new PointLight("muzzle flash", Vector3.Zero(), scene);
	muzzle.diffuse = Color3.FromHexString("#ffc172");
	muzzle.range = 3.2;
	muzzle.setEnabled(false);
	let streak,
		flashLeft = 0,
		stepLeft = 0,
		elapsed = 0,
		eyeY = 1.46;
	// Keep the three source packs warm between waves. Each live enemy owns its rig.
	for (const id of ["c012_00", "c011_00", "c020_00"])
		void acquireCharacterPack(id, scene).catch(() => {
			/* The fallback rigs are rendered on load errors. */
		});

	function actorFor(enemy) {
		const pivot = new TransformNode("corrupted " + enemy.id, scene);
		const fallback = new TransformNode("fallback nikke", scene);
		fallback.parent = pivot;
		const body = MeshBuilder.CreateCapsule(
			"chibi armor",
			{ radius: 0.38, height: 1.4, tessellation: 8 },
			scene,
		);
		body.parent = fallback;
		body.position.y = 0.84;
		body.material = corruption;
		const head = MeshBuilder.CreateSphere(
			"chibi helmet",
			{ diameter: 0.78, segments: 10 },
			scene,
		);
		head.position.y = 1.77;
		head.parent = fallback;
		head.material = corruption;
		const visor = MeshBuilder.CreateBox(
			"corrupted visor",
			{ width: 0.47, height: 0.1, depth: 0.15 },
			scene,
		);
		visor.position.set(0, 1.78, 0.34);
		visor.parent = fallback;
		visor.material = eyeLight;

		const actor = { pivot, fallback, character: null, elapsed: 0, dead: 0 };
		actors.set(enemy.id, actor);
		void loadCharacter(enemy.model, { unarmed: true, scene })
			.then((character) => {
				if (actors.get(enemy.id) !== actor || scene.isDisposed) return character.dispose();
				character.object.parent = pivot;
				character.object.scaling.setAll(0.95);
				for (const mesh of character.object.getChildMeshes()) {
					mesh.overlayColor = Color3.FromHexString("#b6234f");
					mesh.overlayAlpha = 0.25;
					mesh.renderOverlay = true;
				}
				actor.character = character;
				fallback.setEnabled(false);
			})
			.catch(() => {
				/* Keep the visible fallback target. */
			});
		return actor;
	}

	function disposeActor(actor) {
		actor.character?.dispose();
		actor.pivot.dispose();
	}
	function updateActors(state, dt) {
		const live = new Set();
		for (const enemy of state.enemies) {
			live.add(enemy.id);
			const actor = actors.get(enemy.id) ?? actorFor(enemy);
			actor.elapsed += dt;
			const stride = actor.elapsed * (3.4 + enemy.speed * 2.5) + enemy.id;
			const swaying = settings.reducedMotion ? 0 : Math.sin(stride);
			actor.pivot.position.set(
				enemy.x,
				enemy.y + (enemy.moving ? Math.abs(swaying) * 0.055 : 0),
				enemy.z,
			);
			actor.pivot.rotation.set(
				enemy.stage === "barrier" ? swaying * 0.13 : 0,
				enemy.yaw,
				enemy.moving ? swaying * 0.085 : 0,
			);
			actor.character?.play(enemy.moving ? "run" : "idle");
		}
		for (const [id, actor] of actors) {
			if (live.has(id)) continue;
			actor.dead += dt;
			actor.character?.play("death");
			if (!actor.character?.hasAnimation("death"))
				actor.pivot.rotation.x = Math.min(Math.PI * 0.5, actor.dead * 5);
			if (actor.dead > 0.85) {
				disposeActor(actor);
				actors.delete(id);
			}
		}
	}
	function updateDrops(state) {
		const active = new Set();
		for (const drop of state.drops) {
			active.add(drop.id);
			let mesh = drops.get(drop.id);
			if (!mesh) {
				let material = chargeMaterials.get(drop.type);
				if (!material) {
					material = new StandardMaterial(drop.type, scene);
					material.emissiveColor = Color3.FromHexString(boosts[drop.type].color);
					material.disableLighting = true;
					chargeMaterials.set(drop.type, material);
				}
				mesh = MeshBuilder.CreatePolyhedron(
					"power-up " + drop.type,
					{ type: 1, size: 0.29 },
					scene,
				);
				mesh.material = material;
				drops.set(drop.id, mesh);
			}
			mesh.position.set(drop.x, (drop.y ?? 0) + 0.68 + Math.sin(elapsed * 3.7) * 0.14, drop.z);
			mesh.rotation.set(elapsed * 0.55, elapsed * 1.7, Math.PI / 4);
			mesh.setEnabled(drop.life > 4 || Math.sin(elapsed * 17) > -0.1);
		}
		for (const [id, mesh] of drops) {
			if (active.has(id)) continue;
			mesh.dispose();
			drops.delete(id);
		}
	}

	function draw(state, look, dt) {
		const { player } = state;
		elapsed += dt;
		finish.setFloat("time", settings.reducedMotion ? 0 : elapsed);
		if (upgraded !== player.upgraded) {
			upgraded = player.upgraded;
			applyFinish();
		}
		updateBunker(state, dt);
		updateActors(state, dt);
		updateDrops(state);
		const gun = weaponFor(player);
		const scoped = player.scoped;
		const reload = player.reloadLeft
			? Math.sin(Math.PI * (1 - player.reloadLeft / gun.reloadTime))
			: 0;
		const motion = feel.update(dt, {
			moving: player.moving,
			grounded: true,
			scoped,
			reload,
			reduced: settings.reducedMotion,
		});
		eyeY += (eyeLevel(player) - eyeY) * (1 - Math.exp(-dt * 16));
		camera.position.set(player.x + motion.shakeX, eyeY + motion.bob + motion.shakeY, player.z);
		camera.rotation.set(look.pitch, Math.PI + look.yaw, 0);
		const nextFov = Tools.ToRadians(
			scoped ? 29 : 74 + motion.fov + (player.sprinting && !settings.reducedMotion ? 4 : 0),
		);
		camera.fov += (nextFov - camera.fov) * (1 - Math.exp(-dt * 16));
		hands.equip(player.alive ? gun.sourceId : null);
		hands.mount.setEnabled(!scoped);
		hands.mount.position.set(
			0.19 + motion.swayX,
			-0.23 - motion.lower - motion.swayY,
			-0.47 + motion.kick * 0.055,
		);
		hands.mount.rotation.set(motion.kick * 0.055, -motion.swayX * 0.7, motion.reloadRoll);
		flashLeft -= dt;
		if (flashLeft <= 0) {
			muzzle.setEnabled(false);
			streak?.dispose();
			streak = null;
		}
		stepLeft -= dt;
		if (player.moving && stepLeft <= 0 && dt > 0) {
			battleAudio.step(player.sprinting);
			stepLeft = player.sprinting ? 0.23 : player.crouching ? 0.44 : 0.32;
		}
		scene.animationsEnabled = dt > 0;
		scene.render();
	}

	function fire({ from, rays, gun }) {
		feel.shot(gun.weaponClass);
		const upgraded = Boolean(gun.name?.endsWith(" Mk II"));
		battleAudio.shot(gun.weaponClass, 0, upgraded);
		const start = camera.position.add(camera.getDirection(new Vector3(0.19, -0.14, -0.63)));
		start.y = Math.min(start.y, from.y);
		muzzle.position.copyFrom(start);
		muzzle.intensity = settings.reducedMotion ? 0.35 : 1.2;
		muzzle.setEnabled(true);
		streak?.dispose();
		streak = MeshBuilder.CreateLineSystem(
			"shot streak",
			{
				lines: rays.map((ray) => [
					Vector3.Lerp(start, new Vector3(ray.x, ray.y, ray.z), 0.06),
					new Vector3(ray.x, ray.y, ray.z),
				]),
			},
			scene,
		);
		streak.color = Color3.FromHexString(upgraded ? "#ff4778" : "#f5b778");
		streak.alpha = 0.68;
		flashLeft = 0.045;
	}

	return {
		draw,
		fire,
		look: feel.look,
		hurt: () => feel.impact(0.45),
		equip: feel.equip,
		reset() {
			feel.reset();
			eyeY = 1.46;
			for (const actor of actors.values()) disposeActor(actor);
			for (const mesh of drops.values()) mesh.dispose();
			actors.clear();
			drops.clear();
			streak?.dispose();
			streak = null;
			muzzle.setEnabled(false);
		},
		resize: () => engine.resize(),
	};
}
