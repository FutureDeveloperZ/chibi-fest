export function parseEditorText(profile, text) {
	return new Promise((resolve, reject) => {
		const worker = new Worker(
			new URL("./validation-worker.js", import.meta.url),
			{ type: "module" },
		);
		const timer = setTimeout(() => {
			worker.terminate();
			reject(Error("Import timed out"));
		}, 15000);
		const finish = () => {
			clearTimeout(timer);
			worker.terminate();
		};
		worker.onmessage = (e) => {
			finish();
			e.data.error ? reject(Error(e.data.error)) : resolve(e.data.value);
		};
		worker.onerror = (e) => {
			finish();
			reject(Error(e.message || "Import worker failed"));
		};
		worker.postMessage({ profile, text });
	});
}
export async function parseEditorFile(profile, file) {
	if (!file || file.size > 4e6) throw Error("Import exceeds 4 MB");
	return parseEditorText(profile, await file.text());
}
