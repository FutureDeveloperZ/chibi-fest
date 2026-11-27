export const settings = {
	sensitivity: Number(localStorage.getItem("wv-sensitivity")) || 1,
	reducedMotion:
		localStorage.getItem("wv-reduced-motion") === "on" ||
		(localStorage.getItem("wv-reduced-motion") === null &&
			matchMedia("(prefers-reduced-motion: reduce)").matches),
	sound: localStorage.getItem("wv-sound") !== "off",
};

export function saveSettings() {
	localStorage.setItem(
		"wv-reduced-motion",
		settings.reducedMotion ? "on" : "off",
	);
	localStorage.setItem("wv-sensitivity", String(settings.sensitivity));
	localStorage.setItem("wv-sound", settings.sound ? "on" : "off");
}
