import { defineConfig } from "vite";

const backend = "http://127.0.0.1:" + (process.env.PORT || 3101);
export default defineConfig({
	server: {
		host: "127.0.0.1",
		fs: {
			deny: [
				".env",
				".env.*",
				"**/server/**",
				"**/tools/**",
				"**/data/**",
				"**/.git/**",
			],
		},
		proxy: {
			"/api": backend,
			"/socket": { target: backend, ws: true },
			"/models": backend,
			"/environment": backend,
		},
	},
	build: {
		rollupOptions: {
			output: {
				manualChunks: {
					babylon: ["@babylonjs/core", "@babylonjs/loaders"],
					discord: ["@discord/embedded-app-sdk"],
				},
			},
		},
	},
});
