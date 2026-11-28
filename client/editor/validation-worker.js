import { validateMapEdits } from "../../shared/map-edit-validation.js";
import { validateLobbyLayout } from "../../shared/lobby-layout.js";
self.onmessage = (event) => {
	try {
		const { profile, text } = event.data;
		if (typeof text !== "string" || text.length > 4e6)
			throw Error("Import exceeds 4 MB");
		const value = JSON.parse(text);
		self.postMessage({
			value:
				profile === "map"
					? validateMapEdits(value)
					: validateLobbyLayout(value),
		});
	} catch (error) {
		self.postMessage({ error: error.message });
	}
};
