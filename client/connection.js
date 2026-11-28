async function request(path, payload) {
	const response = await fetch(
		path,
		payload
			? {
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify(payload),
				}
			: {},
	);
	if (!response.headers.get("content-type")?.includes("application/json"))
		throw Error("The game server is unavailable.");
	const data = await response.json();
	if (!response.ok)
		throw Error(data.error || "The game server is unavailable.");
	return data;
}

function uuid() {
	const bytes = crypto.getRandomValues(new Uint8Array(16));
	bytes[6] = (bytes[6] & 15) | 64;
	bytes[8] = (bytes[8] & 63) | 128;
	const hex = Array.from(bytes, (n) => n.toString(16).padStart(2, "0")).join(
		"",
	);
	return [
		hex.slice(0, 8),
		hex.slice(8, 12),
		hex.slice(12, 16),
		hex.slice(16, 20),
		hex.slice(20),
	].join("-");
}

async function identify(onStatus) {
	const url = new URL(location.href);
	const config = await request("/api/config");
	if (
		url.searchParams.has("frame_id") ||
		url.hostname.endsWith(".discordsays.com")
	) {
		if (!config.clientId)
			throw Error("Configure a Discord application ID to open this Activity.");
		onStatus("Connecting to Discord…");
		const { DiscordSDK } = await import("@discord/embedded-app-sdk");
		const sdk = new DiscordSDK(config.clientId);
		await sdk.ready();
		const { code } = await sdk.commands.authorize({
			client_id: config.clientId,
			response_type: "code",
			state: "",
			prompt: "none",
			scope: ["identify"],
		});
		const { access_token } = await request("/api/token", { code });
		if (!(await sdk.commands.authenticate({ access_token })))
			throw Error("Discord sign-in failed.");
		const session = await request("/api/session", {
			mode: "discord",
			access_token,
			instanceId: sdk.instanceId,
		});
		return { sdk, session };
	}
	if (!config.practiceEnabled)
		throw Error("Launch Wings of Victory from the Discord App Launcher.");
	if (!url.searchParams.has("room")) {
		url.searchParams.set("room", uuid());
		history.replaceState(history.state, "", url);
	}
	const roomId = url.searchParams.get("room");
	const session = await request("/api/session", { mode: "practice", roomId });
	return { sdk: null, session };
}

export async function connectGame({
	onState = () => {},
	onStatus = () => {},
	onError = () => {},
} = {}) {
	onStatus("Opening lobby…");
	const { session, sdk } = await identify(onStatus);
	const endpoint = new URL("/socket", location.href);
	endpoint.protocol = location.protocol === "https:" ? "wss:" : "ws:";
	let ws,
		state,
		timer,
		closed = false,
		attempts = 0;
	let resolveFirst, rejectFirst;
	const first = new Promise((resolve, reject) => {
		resolveFirst = resolve;
		rejectFirst = reject;
	});

	function send(type, fields = {}) {
		if (ws?.readyState === WebSocket.OPEN)
			ws.send(JSON.stringify({ ...fields, type }));
	}

	function open() {
		if (closed) return;
		ws = new WebSocket(endpoint);
		const socket = ws;
		const deadline = setTimeout(
			() => socket.close(4000, "Connection timed out"),
			12000,
		);
		socket.onopen = () => send("join", { token: session.token });
		socket.onmessage = (event) => {
			const data = JSON.parse(event.data);
			if (data.type === "state") {
				clearTimeout(deadline);
				state = data.state;
				attempts = 0;
				resolveFirst();
				if (socket.joined !== true) {
					socket.joined = true;
					onStatus(
						session.mode === "discord" ? "Discord connected" : "Practice room",
					);
				}
				onState(state);
			} else if (data.type === "error") onError(data.error);
		};
		socket.onclose = (event) => {
			clearTimeout(deadline);
			if (closed) return;
			if (event.code === 1012 && event.reason.startsWith("Local map changed")) {
				closed = true;
				window.location.reload();
				return;
			}
			if ([4001, 4002, 4003, 1008].includes(event.code) || attempts >= 5) {
				const message =
					event.reason || "Connection lost. Reload the Activity to join again.";
				rejectFirst(Error(message));
				onError(message);
				return;
			}
			onStatus("Reconnecting…");
			timer = setTimeout(open, Math.min(500 * 2 ** attempts++, 5000));
		};
	}
	open();
	await first;
	return {
		id: session.id,
		name: session.name,
		mode: session.mode,
		roster: session.roster,
		get state() {
			return state;
		},
		select(modelId) {
			send("select", { modelId });
		},
		ready() {
			send("ready");
		},
		setMode(mode) {
			send("mode", { mode });
		},
		pickup() {
			send("pickup");
		},
		reload() {
			send("reload");
		},
		drop() {
			send("drop");
		},
		input(input) {
			send("input", input);
		},
		replay() {
			send("replay");
		},
		close() {
			closed = true;
			clearTimeout(timer);
			ws?.close();
		},
		async invite() {
			if (sdk) {
				await sdk.commands.openInviteDialog();
				return;
			}
			const link = location.href;
			if (navigator.clipboard) await navigator.clipboard.writeText(link);
			else window.prompt("Copy this practice room link", link);
			return link;
		},
	};
}
