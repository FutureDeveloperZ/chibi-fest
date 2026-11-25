export const settings = {
	sensitivity: Number(localStorage.getItem("wv-sensitivity")) || 1,
	sound: localStorage.getItem("wv-sound") !== "off",
};

export function saveSettings() {
	localStorage.setItem("wv-sensitivity", String(settings.sensitivity));
	localStorage.setItem("wv-sound", settings.sound ? "on" : "off");
}
