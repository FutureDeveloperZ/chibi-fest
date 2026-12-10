import { settings } from "./settings.js";

export function createBattleAudio() {
	let context, master, noise, carrierNode;

	function unlock() {
		const Audio = window.AudioContext || window.webkitAudioContext;
		if (!Audio) return;
		if (!context) {
			context = new Audio();
			const compressor = context.createDynamicsCompressor();
			compressor.threshold.value = -14;
			compressor.knee.value = 18;
			compressor.ratio.value = 6;
			compressor.attack.value = 0.003;
			compressor.release.value = 0.14;

			master = context.createGain();
			master.gain.value = 0.88;
			compressor.connect(master).connect(context.destination);
			master = compressor;

			const length = context.sampleRate * 2;
			noise = context.createBuffer(1, length, context.sampleRate);
			const samples = noise.getChannelData(0);
			let last = 0;
			for (let i = 0; i < length; i++) {
				const white = Math.random() * 2 - 1;
				last = (last + 0.04 * white) / 1.04;
				samples[i] = white * 0.72 + last * 0.9;
			}
		}
		if (context.state === "suspended") void context.resume().catch(() => {});
	}

	function ready() {
		return Boolean(settings.sound && context?.state === "running" && master);
	}

	function tone({
		type = "sine",
		startFreq,
		endFreq = startFreq,
		duration,
		volume = 0.2,
		delay = 0,
		attack = 0.003,
		filterFreq = 0,
	}) {
		if (!ready()) return;
		const t = context.currentTime + delay;
		const osc = context.createOscillator();
		const gain = context.createGain();
		osc.type = type;
		osc.frequency.setValueAtTime(Math.max(20, startFreq), t);
		if (endFreq !== startFreq) {
			osc.frequency.exponentialRampToValueAtTime(
				Math.max(20, endFreq),
				t + duration,
			);
		}
		gain.gain.setValueAtTime(0.0001, t);
		gain.gain.linearRampToValueAtTime(Math.max(0.0002, volume), t + attack);
		gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);

		if (filterFreq > 0) {
			const filter = context.createBiquadFilter();
			filter.type = "lowpass";
			filter.frequency.setValueAtTime(filterFreq, t);
			osc.connect(filter).connect(gain).connect(master);
		} else {
			osc.connect(gain).connect(master);
		}
		osc.start(t);
		osc.stop(t + duration + 0.02);
	}

	function noiseBurst({
		duration,
		frequency,
		endFrequency = frequency,
		volume = 0.2,
		type = "bandpass",
		q = 1,
		delay = 0,
		attack = 0.002,
	}) {
		if (!ready()) return;
		const t = context.currentTime + delay;
		const source = context.createBufferSource();
		const filter = context.createBiquadFilter();
		const gain = context.createGain();
		source.buffer = noise;
		filter.type = type;
		filter.Q.value = q;
		filter.frequency.setValueAtTime(Math.max(40, frequency), t);
		if (endFrequency !== frequency) {
			filter.frequency.exponentialRampToValueAtTime(
				Math.max(40, endFrequency),
				t + duration,
			);
		}
		gain.gain.setValueAtTime(0.0001, t);
		gain.gain.linearRampToValueAtTime(Math.max(0.0002, volume), t + attack);
		gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
		source.connect(filter).connect(gain).connect(master);
		source.start(t, Math.random() * 1.2, duration + 0.02);
	}

	const WEAPON_PROFILES = {
		AR: {
			punch: [175, 48, 0.095, 0.34, "triangle"],
			crack: [2600, 720, 0.11, 0.24, "bandpass", 0.9],
			tail: [950, 260, 0.17, 0.11, "lowpass", 0.7],
			bolt: [2100, 1400, 0.028, 0.06],
		},
		SMG: {
			punch: [230, 74, 0.055, 0.24, "triangle"],
			crack: [3400, 1100, 0.068, 0.2, "bandpass", 1.1],
			tail: [1500, 480, 0.095, 0.08, "lowpass", 0.7],
			bolt: [2800, 1900, 0.02, 0.055],
		},
		SG: {
			punch: [125, 30, 0.18, 0.52, "sine"],
			crack: [1650, 320, 0.21, 0.38, "lowpass", 0.8],
			tail: [680, 160, 0.32, 0.2, "lowpass", 0.6],
			bolt: [1200, 620, 0.05, 0.09],
		},
		MG: {
			punch: [155, 42, 0.11, 0.38, "sawtooth"],
			crack: [2100, 560, 0.13, 0.27, "bandpass", 0.85],
			tail: [820, 220, 0.2, 0.13, "lowpass", 0.7],
			bolt: [1750, 1100, 0.032, 0.07],
		},
		SR: {
			punch: [145, 34, 0.22, 0.48, "triangle"],
			crack: [3800, 480, 0.24, 0.34, "bandpass", 0.75],
			tail: [1200, 200, 0.42, 0.18, "lowpass", 0.6],
			bolt: [2600, 1500, 0.05, 0.08],
		},
		RL: {
			punch: [95, 28, 0.34, 0.52, "sawtooth"],
			crack: [620, 150, 0.38, 0.36, "lowpass", 1.2],
			tail: [420, 110, 0.5, 0.24, "bandpass", 0.8],
			bolt: [520, 240, 0.09, 0.12],
		},
	};

	return {
		unlock,

		shot(weaponClass, distance = 0, upgraded = false) {
			if (!ready()) return;
			const atten = 1 / (1 + distance * 0.065);
			if (atten < 0.04) return;
			const p = WEAPON_PROFILES[weaponClass] ?? WEAPON_PROFILES.AR;
			const jitter = 0.94 + Math.random() * 0.12;

			// Low-end kinetic body punch
			tone({
				type: p.punch[4],
				startFreq: p.punch[0] * jitter,
				endFreq: p.punch[1],
				duration: p.punch[2],
				volume: p.punch[3] * atten,
				filterFreq: 520,
			});
			// High-velocity muzzle crack
			noiseBurst({
				frequency: p.crack[0] * jitter,
				endFrequency: p.crack[1],
				duration: p.crack[2],
				volume: p.crack[3] * atten,
				type: p.crack[4],
				q: p.crack[5],
			});
			// Ambient tail
			noiseBurst({
				frequency: p.tail[0],
				endFrequency: p.tail[1],
				duration: p.tail[2],
				volume: p.tail[3] * atten,
				type: p.tail[4],
				q: p.tail[5],
				delay: 0.014,
			});
			// Crisp mechanical bolt transient (for close shots)
			if (atten > 0.35) {
				tone({
					type: "square",
					startFreq: p.bolt[0] * jitter,
					endFreq: p.bolt[1],
					duration: p.bolt[2],
					volume: p.bolt[3] * atten,
					delay: 0.008,
					filterFreq: 3200,
				});
			}
			// Pack-a-Punch harmonic plasma sheen
			if (upgraded) {
				tone({
					type: "sawtooth",
					startFreq: 1320 * jitter,
					endFreq: 420,
					duration: 0.14,
					volume: 0.11 * atten,
					filterFreq: 2800,
				});
				tone({
					type: "sine",
					startFreq: 1980 * jitter,
					endFreq: 880,
					duration: 0.11,
					volume: 0.08 * atten,
				});
			}
		},

		hit(killed = false) {
			if (!ready()) return;
			// Crisp tactile hitmarker tick
			tone({
				type: "triangle",
				startFreq: killed ? 1680 : 1420,
				endFreq: killed ? 980 : 880,
				duration: 0.042,
				volume: 0.16,
			});
			if (killed) {
				// Satisfying elimination confirmation chime + sub thump
				tone({
					type: "sine",
					startFreq: 140,
					endFreq: 56,
					duration: 0.12,
					volume: 0.22,
				});
				tone({
					type: "sine",
					startFreq: 1046,
					endFreq: 1318,
					duration: 0.09,
					volume: 0.13,
					delay: 0.03,
				});
			}
		},

		hurt() {
			if (!ready()) return;
			tone({
				type: "sine",
				startFreq: 130,
				endFreq: 38,
				duration: 0.22,
				volume: 0.36,
			});
			noiseBurst({
				frequency: 420,
				endFrequency: 140,
				duration: 0.14,
				volume: 0.18,
				type: "lowpass",
			});
		},

		reload(done = false) {
			if (!ready()) return;
			if (!done) {
				// Magazine eject click
				tone({
					type: "square",
					startFreq: 960,
					endFreq: 520,
					duration: 0.032,
					volume: 0.09,
					filterFreq: 2200,
				});
				noiseBurst({
					frequency: 1800,
					endFrequency: 900,
					duration: 0.05,
					volume: 0.08,
					type: "bandpass",
					delay: 0.02,
				});
			} else {
				// Magazine lock + bolt rack
				tone({
					type: "triangle",
					startFreq: 680,
					endFreq: 1120,
					duration: 0.04,
					volume: 0.11,
				});
				tone({
					type: "square",
					startFreq: 1480,
					endFreq: 980,
					duration: 0.036,
					volume: 0.09,
					delay: 0.075,
					filterFreq: 2600,
				});
			}
		},

		equip() {
			if (!ready()) return;
			noiseBurst({
				frequency: 1600,
				endFrequency: 2600,
				duration: 0.065,
				volume: 0.08,
				type: "bandpass",
				q: 1.8,
			});
			tone({
				type: "triangle",
				startFreq: 540,
				endFreq: 860,
				duration: 0.055,
				volume: 0.1,
				delay: 0.035,
			});
		},

		step(sprinting = false) {
			if (!ready()) return;
			const jitter = 0.88 + Math.random() * 0.24;
			const vol = sprinting ? 0.13 : 0.085;
			tone({
				type: "sine",
				startFreq: 92 * jitter,
				endFreq: 42,
				duration: 0.06,
				volume: vol,
			});
			noiseBurst({
				frequency: (sprinting ? 440 : 320) * jitter,
				endFrequency: 160,
				duration: 0.075,
				volume: vol * 0.72,
				type: "bandpass",
				q: 1.4,
			});
		},

		barricade(repair = false) {
			if (!ready()) return;
			if (repair) {
				// Crisp plank slam + nail/bolt lock
				tone({
					type: "triangle",
					startFreq: 260,
					endFreq: 145,
					duration: 0.075,
					volume: 0.18,
				});
				tone({
					type: "triangle",
					startFreq: 540,
					endFreq: 760,
					duration: 0.06,
					volume: 0.11,
					delay: 0.055,
				});
			} else {
				// Heavy splintering board tear
				tone({
					type: "sawtooth",
					startFreq: 140,
					endFreq: 52,
					duration: 0.18,
					volume: 0.22,
					filterFreq: 380,
				});
				noiseBurst({
					frequency: 620,
					endFrequency: 210,
					duration: 0.17,
					volume: 0.18,
					type: "bandpass",
					q: 1.1,
				});
			}
		},

		confirm() {
			if (!ready()) return;
			tone({
				type: "sine",
				startFreq: 740,
				endFreq: 740,
				duration: 0.065,
				volume: 0.11,
			});
			tone({
				type: "sine",
				startFreq: 1108,
				endFreq: 1108,
				duration: 0.12,
				volume: 0.12,
				delay: 0.055,
			});
		},

		door() {
			if (!ready()) return;
			// Pneumatic bulkhead hiss + heavy latch
			noiseBurst({
				frequency: 2400,
				endFrequency: 580,
				duration: 0.34,
				volume: 0.16,
				type: "bandpass",
				q: 1.5,
			});
			tone({
				type: "sawtooth",
				startFreq: 120,
				endFreq: 55,
				duration: 0.26,
				volume: 0.22,
				delay: 0.04,
				filterFreq: 320,
			});
			tone({
				type: "sine",
				startFreq: 660,
				endFreq: 880,
				duration: 0.12,
				volume: 0.1,
				delay: 0.12,
			});
		},

		upgrade() {
			if (!ready()) return;
			// Pack-a-Punch futuristic harmonic chord
			const notes = [523.25, 659.25, 783.99, 1046.5];
			notes.forEach((freq, i) => {
				tone({
					type: "triangle",
					startFreq: freq,
					endFreq: freq * 1.01,
					duration: 0.38,
					volume: 0.1,
					delay: i * 0.045,
					attack: 0.015,
				});
			});
		},

		boost() {
			if (!ready()) return;
			const notes = [659.25, 880, 1174.66, 1567.98];
			notes.forEach((freq, i) => {
				tone({
					type: "sine",
					startFreq: freq,
					endFreq: freq,
					duration: 0.18,
					volume: 0.11,
					delay: i * 0.05,
				});
			});
		},

		round() {
			if (!ready()) return;
			// Cinematic low survival horn swell
			tone({
				type: "sawtooth",
				startFreq: 110,
				endFreq: 103.8,
				duration: 0.85,
				volume: 0.16,
				attack: 0.12,
				filterFreq: 420,
			});
			tone({
				type: "triangle",
				startFreq: 164.8,
				endFreq: 155.5,
				duration: 0.78,
				volume: 0.1,
				delay: 0.08,
				attack: 0.1,
				filterFreq: 680,
			});
		},

		defeat() {
			if (!ready()) return;
			const notes = [293.66, 261.63, 220, 174.61];
			notes.forEach((freq, i) => {
				tone({
					type: "triangle",
					startFreq: freq,
					endFreq: freq * 0.96,
					duration: 0.42,
					volume: 0.13,
					delay: i * 0.14,
					attack: 0.02,
					filterFreq: 900,
				});
			});
		},

		uiClick() {
			if (!ready()) return;
			tone({
				type: "sine",
				startFreq: 1180,
				endFreq: 840,
				duration: 0.032,
				volume: 0.065,
			});
		},

		uiSwitch() {
			if (!ready()) return;
			tone({
				type: "triangle",
				startFreq: 620,
				endFreq: 930,
				duration: 0.05,
				volume: 0.08,
			});
		},

		uiDeploy() {
			if (!ready()) return;
			tone({
				type: "triangle",
				startFreq: 440,
				endFreq: 660,
				duration: 0.09,
				volume: 0.11,
			});
			tone({
				type: "sine",
				startFreq: 880,
				endFreq: 1174.66,
				duration: 0.16,
				volume: 0.11,
				delay: 0.055,
			});
		},

		carrier(active) {
			active = Boolean(active && settings.sound);
			if (context?.state !== "running") return;
			if (active && !carrierNode) {
				const t = context.currentTime;
				const osc1 = context.createOscillator();
				const osc2 = context.createOscillator();
				const filter = context.createBiquadFilter();
				const gain = context.createGain();
				osc1.type = "sawtooth";
				osc1.frequency.value = 46;
				osc2.type = "triangle";
				osc2.frequency.value = 92.5;
				filter.type = "lowpass";
				filter.frequency.value = 135;
				gain.gain.setValueAtTime(0.001, t);
				gain.gain.linearRampToValueAtTime(0.048, t + 0.6);
				osc1.connect(filter);
				osc2.connect(filter);
				filter.connect(gain).connect(master);
				osc1.start(t);
				osc2.start(t);
				carrierNode = { osc1, osc2, gain };
			} else if (!active && carrierNode) {
				const { osc1, osc2, gain } = carrierNode;
				carrierNode = null;
				const t = context.currentTime;
				try {
					gain.gain.cancelScheduledValues(t);
					gain.gain.setValueAtTime(Math.max(0.001, gain.gain.value), t);
					gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
					osc1.stop(t + 0.28);
					osc2.stop(t + 0.28);
				} catch {}
			}
		},
	};
}

export const battleAudio = createBattleAudio();
