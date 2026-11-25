import { spawn } from "node:child_process";
import { createServer } from "vite";

const backend = spawn(process.execPath, ["--watch", "server/index.mjs"], {
	stdio: "inherit",
});
let vite;
let stopping = false;
async function stop(code) {
	if (stopping) return;
	stopping = true;
	if (backend.exitCode === null) backend.kill();
	await vite?.close();
	process.exitCode = code;
}
backend.on("exit", (code) => void stop(code ?? 1));
for (const signal of ["SIGINT", "SIGTERM"])
	process.on(signal, () => void stop(0));
try {
	vite = await createServer();
	await vite.listen();
	vite.printUrls();
} catch (error) {
	console.error(error.message);
	await stop(1);
}
