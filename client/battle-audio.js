import { settings } from "./settings.js";
export function createBattleAudio() {
	let context, noise, carrier;
	function unlock() {
		const Audio = window.AudioContext;
		if (!Audio) return;
		if (!context) {
			context = new Audio();
			noise = context.createBuffer(1, context.sampleRate, context.sampleRate);
			const samples = noise.getChannelData(0);
			for (let i = 0; i < samples.length; i++)
				samples[i] = Math.random() * 2 - 1;
		}
		if (context.state === "suspended") void context.resume().catch(() => {});
	}

	function burst(duration, frequency, volume, type) {
		if (!settings.sound) return;
		if (context?.state !== "running") return;
		const t = context.currentTime;
		const source = context.createBufferSource();
		const filter = context.createBiquadFilter();
		const gain = context.createGain();
		source.buffer = noise;
		filter.type = type;
		filter.frequency.value = frequency;
		gain.gain.setValueAtTime(volume, t);
		gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
		source.connect(filter).connect(gain).connect(context.destination);
		source.start(t, Math.random() * 0.65, duration);
	}

	return {
		unlock,
		shot(weaponClass, distance) {
			const [duration, frequency, volume] = {
				SG: [0.23, 900, 0.36],
				SMG: [0.08, 2200, 0.19],
				AR: [0.13, 1650, 0.24],
				MG: [0.15, 1300, 0.27],
				SR: [0.25, 1150, 0.32],
				RL: [0.32, 450, 0.42],
			}[weaponClass] ?? [0.13, 1500, 0.22];
			burst(duration, frequency, volume / (1 + distance * 0.08), "lowpass");
		},
		step() {
			burst(0.13, 270 + Math.random() * 150, 0.13, "bandpass");
		},
		carrier(active) {
			active = active && settings.sound;
			if (context?.state !== "running") return;
			if (active && !carrier) {
				const source = context.createOscillator();
				const filter = context.createBiquadFilter();
				const gain = context.createGain();
				source.type = "sawtooth";
				source.frequency.value = 43;
				filter.frequency.value = 115;
				gain.gain.value = 0.055;
				source.connect(filter).connect(gain).connect(context.destination);
				source.start();
				carrier = source;
			} else if (!active && carrier) {
				carrier.stop();
				carrier = null;
			}
		},
	};
}

export const battleAudio = createBattleAudio();
