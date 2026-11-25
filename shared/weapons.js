import { GUN_MODELS } from "./gun-models.js";

export const PICKUP_RADIUS = 3;

const profiles = {
	AR: {
		label: "rifle",
		magazine: 24,
		reloadTime: 1.6,
		damage: 22,
		range: 85,
		interval: 0.135,
		spread: 0.009,
	},
	SG: {
		label: "shotgun",
		magazine: 7,
		reloadTime: 1.9,
		damage: 9,
		pellets: 8,
		spread: 0.085,
		range: 33,
		interval: 0.52,
	},
	RL: {
		label: "launcher",
		magazine: 5,
		reloadTime: 2.2,
		damage: 54,
		range: 66,
		interval: 0.73,
	},
	MG: {
		label: "machine gun",
		magazine: 45,
		reloadTime: 2.5,
		damage: 15,
		range: 70,
		interval: 0.08,
		spread: 0.034,
	},
	SMG: {
		label: "submachine gun",
		magazine: 30,
		reloadTime: 1.4,
		damage: 15,
		range: 42,
		interval: 0.105,
		spread: 0.022,
	},
	SR: {
		label: "sniper rifle",
		magazine: 6,
		reloadTime: 1.9,
		damage: 55,
		range: 123,
		interval: 0.8,
		spread: 0.003,
	},
};

const excludedLootModels = new Set([
	"c221_00", // Rapunzel
	"c232_00", // Noah
	"c811_00", // A2
	"c811_02", // A2 - YoRHa Uniform Prototype
	"c226_00", // Rapunzel: Pure Grace
	"c182_00", // Guillotine: Winter Slayer
]);

export const WEAPONS = Object.fromEntries(
	GUN_MODELS.filter(({ sourceId }) => !excludedLootModels.has(sourceId)).map(
		({ sourceId, name, weaponClass }) => {
			const profile = profiles[weaponClass];
			return [
				sourceId,
				{
					...profile,
					weaponClass,
					sourceId,
					name: name + " · " + profile.label,
				},
			];
		},
	),
);
