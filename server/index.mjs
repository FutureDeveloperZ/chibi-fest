import { loadAppliedLobby, serveLobbyEditor } from "./lobby-editor.mjs";
import { getMapEdits } from "../shared/map-edit-state.js";
import { loadAppliedMap, serveMapEditor } from "./map-editor.mjs";
import { applyWorldEdits } from "../shared/world.js";
import { serveEnvironment } from "./environment.mjs";
import { createServer } from "node:http";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { resolve, extname, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { WebSocket, WebSocketServer } from "ws";
import { catalog } from "./catalog.mjs";
import { closeInventory } from "./inventory.mjs";
import { checkModelStorage, serveAsset } from "./assets.mjs";
import {
	clientId,
	practiceEnabled,
	failure,
	exchangeCode,
	discordSession,
	practiceSession,
	issueSession,
} from "./auth.mjs";
import {
	createRoom,
	join,
	disconnect,
	command,
	tick,
	snapshot,
	rebuildNavigation,
} from "./match.mjs";

const sessions = new Map();
const rooms = new Map();
const botModels = [
	"c010_00",
	"c011_00",
	"c012_00",
	"c013_00",
	"c020_00",
].filter((id) => catalog.some((v) => v.id === id));
const dist = fileURLToPath(new URL("../dist/", import.meta.url));
const mime = {
	".html": "text/html; charset=utf-8",
	".js": "application/javascript",
	".css": "text/css",
	".json": "application/json",
	".png": "image/png",
	".webp": "image/webp",
	".jpg": "image/jpeg",
	".jpeg": "image/jpeg",
	".svg": "image/svg+xml",
	".ico": "image/x-icon",
	".woff2": "font/woff2",
	".ttf": "font/ttf",
	".wasm": "application/wasm",
};

function json(res, status, body) {
	res.writeHead(status, {
		"Content-Type": "application/json",
		"Cache-Control": "no-store",
		"X-Content-Type-Options": "nosniff",
	});
	res.end(JSON.stringify(body));
}

async function readJSON(req) {
	if (!req.headers["content-type"]?.startsWith("application/json"))
		throw failure(415, "Expected JSON.");
	let body = "";
	for await (const chunk of req) {
		body += chunk;
		if (Buffer.byteLength(body) > 8192)
			throw failure(413, "Request too large.");
	}
	try {
		const obj = JSON.parse(body);
		if (obj && typeof obj === "object" && !Array.isArray(obj)) return obj;
	} catch {
		/* Malformed request. */
	}
	throw failure(400, "Invalid request.");
}

async function handle(req, res) {
	const path = new URL(req.url, "http://localhost").pathname;
	if (await serveLobbyEditor(req, res, path)) return;
	if (path === "/api/model-catalog" && req.method === "GET")
		return json(res, 200, catalog);
	if (
		await serveMapEditor(req, res, path, (edits) => {
			const previous = getMapEdits();
			applyWorldEdits(edits);
			if (rebuildNavigation() < 500) {
				applyWorldEdits(previous);
				rebuildNavigation();
				throw Error(
					"The playable map needs more walkable land before applying.",
				);
			}
			rooms.clear();
			for (const socket of sockets.clients)
				socket.close(1012, "Local map changed. Reconnect to the lobby.");
		})
	)
		return;
	if (path === "/api/config" && req.method === "GET")
		return json(res, 200, { clientId, practiceEnabled });
	if (
		req.method === "POST" &&
		(path === "/api/token" || path === "/api/session")
	) {
		const body = await readJSON(req);
		if (path === "/api/token")
			return json(res, 200, { access_token: await exchangeCode(body.code) });
		if (sessions.size >= 4096)
			throw failure(503, "The lobby server is full. Try again later.");
		const session =
			body.mode === "practice"
				? practiceSession(body.roomId)
				: await discordSession(body.access_token, body.instanceId);
		return json(res, 200, issueSession(sessions, session));
	}
	if (req.method !== "GET" && req.method !== "HEAD")
		throw failure(405, "Method unavailable.");
	if (await serveAsset(path, res, req.method)) return;
	if (await serveEnvironment(path, res, req.method)) return;
	let filename;
	try {
		filename = resolve(
			dist,
			"." +
				decodeURIComponent(
					path === "/" ||
						path === "/dev" ||
						path === "/dev/lobby" ||
						path === "/dev/playtest" ||
						path === "/gamemodes/zombies" ||
						path === "/gamemodes/zombies/"
						? "/index.html"
						: path,
				),
		);
	} catch {
		throw failure(400, "Invalid path.");
	}
	if (!filename.startsWith(resolve(dist) + sep))
		throw failure(404, "File unavailable.");
	const info = await stat(filename).catch(() => null);
	if (!info?.isFile()) throw failure(404, "File unavailable.");
	res.writeHead(200, {
		"Content-Type": mime[extname(filename)] || "application/octet-stream",
		"Content-Length": info.size,
		"X-Content-Type-Options": "nosniff",
	});
	if (req.method === "HEAD") res.end();
	else
		createReadStream(filename)
			.on("error", () => res.destroy())
			.pipe(res);
}

await loadAppliedLobby();
applyWorldEdits(await loadAppliedMap());
rebuildNavigation();

const http = createServer((req, res) => {
	handle(req, res).catch((error) => {
		if (res.headersSent) return res.destroy();
		json(res, error.statusCode || 503, {
			error: error.statusCode
				? error.message
				: "The game service is unavailable.",
		});
	});
});
const sockets = new WebSocketServer({
	server: http,
	path: "/socket",
	maxPayload: 2048,
	perMessageDeflate: false,
});

function send(ws, message) {
	if (ws.readyState === WebSocket.OPEN && ws.bufferedAmount < 128 * 1024)
		ws.send(message);
}
function publish(room) {
	for (const [id, ws] of room.peers)
		send(ws, JSON.stringify({ type: "state", state: snapshot(room.game, id) }));
}

sockets.on("connection", (ws) => {
	let session,
		room,
		used = 0,
		next = 0;
	const deadline = setTimeout(() => ws.close(4001, "Session required"), 5000);
	ws.isActive = true;
	ws.on("pong", () => {
		ws.isActive = true;
	});
	ws.on("error", () => ws.terminate());
	ws.on("message", (buf, binary) => {
		if (binary) return ws.close(1003);
		if (Date.now() >= next) {
			used = 0;
			next = Date.now() + 1000;
		}
		if (++used > 100) return ws.close(1008, "Message rate exceeded");
		let msg;
		try {
			msg = JSON.parse(buf);
		} catch {
			return ws.close(1007);
		}
		if (!msg || typeof msg !== "object") return ws.close(1007);
		if (!session) {
			const ticket = msg.type === "join" ? sessions.get(msg.token) : undefined;
			if (!ticket || ticket.expires <= Date.now())
				return ws.close(4001, "Session expired");
			const target = rooms.get(ticket.room) ?? {
				game: createRoom(),
				peers: new Map(),
				emptyAt: Date.now(),
			};
			try {
				join(target.game, ticket);
			} catch (e) {
				return ws.close(4003, e.message);
			}
			session = ticket;
			room = target;
			rooms.set(ticket.room, room);
			const previous = room.peers.get(ticket.id);
			room.peers.set(ticket.id, ws);
			previous?.close(4002, "Session opened in another window");
			clearTimeout(deadline);
			publish(room);
			return;
		}
		if (room.peers.get(session.id) !== ws) return;
		try {
			if (msg.type === "ready") throw Error("Battle Royale is in development.");
			command(room.game, session, msg, botModels);
			if (["select", "ready", "mode", "replay", "drop"].includes(msg.type))
				publish(room);
		} catch (e) {
			send(ws, JSON.stringify({ type: "error", error: e.message }));
		}
	});
	ws.on("close", () => {
		clearTimeout(deadline);
		if (!session || room.peers.get(session.id) !== ws) return;
		room.peers.delete(session.id);
		disconnect(room.game, session.id);
		if (!room.peers.size) room.emptyAt = Date.now();
		publish(room);
	});
});

let frames = 0,
	lastLoop = performance.now(),
	accumulated = 0;
const loop = setInterval(() => {
	const clock = performance.now();
	accumulated = Math.min(250, accumulated + Math.max(0, clock - lastLoop));
	lastLoop = clock;
	const steps = Math.floor(accumulated / 50);
	accumulated -= steps * 50;
	const previousFrames = frames;
	frames += steps;
	const publishFrame =
		Math.floor(previousFrames / 2) !== Math.floor(frames / 2);
	const now = Date.now();
	for (const [id, room] of rooms) {
		if (!room.peers.size) {
			if (now - room.emptyAt > 30_000) rooms.delete(id);
			continue;
		}
		const before = room.game.phase,
			count = room.game.players.size;
		for (let step = 0; step < steps; step++) tick(room.game);
		if (
			(publishFrame && ["battle", "carrier"].includes(room.game.phase)) ||
			room.game.phase !== before ||
			count !== room.game.players.size
		)
			publish(room);
	}
	if (Math.floor(previousFrames / 400) !== Math.floor(frames / 400)) {
		for (const ws of sockets.clients) {
			if (!ws.isActive) ws.terminate();
			else {
				ws.isActive = false;
				ws.ping();
			}
		}
		for (const [token, session] of sessions)
			if (session.expires <= now) sessions.delete(token);
	}
}, 50);

const port = Number(process.env.PORT || 3101);
const host =
	process.env.HOST ||
	(process.env.NODE_ENV === "production" ? "0.0.0.0" : "127.0.0.1");
http.listen(port, host, () => {
	console.info("Battle Royale server listening on port", http.address().port);
	void checkModelStorage();
});
async function shutdown() {
	clearInterval(loop);
	for (const ws of sockets.clients) ws.terminate();
	sockets.close();
	http.close();
	await closeInventory();
}
process.once("SIGINT", shutdown);
process.once("SIGTERM", shutdown);
