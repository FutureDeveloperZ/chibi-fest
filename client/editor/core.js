// Shared editor services. Adapters retain the existing map/lobby save formats.
export class EventBus {
	listeners = new Map();
	on(name, fn) {
		const set = this.listeners.get(name) ?? new Set();
		set.add(fn);
		this.listeners.set(name, set);
		return () => set.delete(fn);
	}
	emit(name, value) {
		for (const fn of this.listeners.get(name) ?? []) fn(value);
	}
}
export class ToolRegistry {
	tools = new Map();
	register(name, tool) {
		if (this.tools.has(name)) throw Error(`Tool already registered: ${name}`);
		if (
			typeof tool === "function" &&
			typeof tool.prototype?.execute === "function"
		) {
			const instance = new tool();
			tool = (...args) => instance.execute(...args);
		}
		this.tools.set(name, tool);
		return () => this.tools.delete(name);
	}
	run(name, ...args) {
		const tool = this.tools.get(name);
		if (!tool) throw Error(`Unknown tool: ${name}`);
		return tool(...args);
	}
}
export class EditorAdapter {
	constructor({ profile, read, write, validate, undo, redo }) {
		Object.assign(this, { profile, read, write, validate, undo, redo });
		this.events = new EventBus();
		this.tools = new ToolRegistry();
		this.state = "Editing";
		this.timeline = new CommandHistory(this.events);
		this.lastSnapshot = this.exportMap();
		this.restoring = false;
		const restore = async (value) => {
			this.restoring = true;
			try {
				await this.write(value);
				this.lastSnapshot = this.exportMap();
				this.events.emit("change", this.lastSnapshot);
			} finally {
				this.restoring = false;
			}
		};
		this.restore = restore;
		this.undo = () => this.timeline.undo();
		this.redo = () => this.timeline.redo();
	}
	observe(label = "Edit scene") {
		if (this.restoring) return;
		const next = this.exportMap();
		if (JSON.stringify(next) === JSON.stringify(this.lastSnapshot)) return;
		this.timeline.done.push(
			new SnapshotCommand(label, this.lastSnapshot, next, this.restore),
		);
		this.timeline.future = [];
		this.lastSnapshot = next;
		this.events.emit("history", this.timeline.entries());
		this.events.emit("change", next);
	}
	setState(state) {
		if (!["Closed", "Editing", "Playtest"].includes(state))
			throw Error("Invalid editor state");
		this.state = state;
		this.events.emit("state", state);
	}
	exportMap() {
		return structuredClone(this.read());
	}
	async loadMap(json, { propagateGroups = false, editObjects = propagateGroups } = {}) {
		let value = this.validate(structuredClone(json));
		if (propagateGroups) {
			const before = new Map(
				(this.read().editor?.objects ?? []).map((o) => [o.id, o]),
			);
			const records = new Map(value.editor.objects.map((o) => [o.id, o]));
			const depth = (o) => {
				let n = 0,
					p = o.parent;
				while (p && n < 100) {
					n++;
					p = records.get(p)?.parent;
				}
				return n;
			};
			for (const group of value.editor.objects
				.filter((o) => o.type === "group")
				.sort((a, b) => depth(a) - depth(b))) {
				const old = before.get(group.id);
				if (!old) continue;
				const ratio = group.scale / old.scale,
					angle = group.yaw - old.yaw,
					c = Math.cos(angle),
					s = Math.sin(angle);
				for (const child of value.editor.objects.filter(
					(o) => o.parent === group.id,
				)) {
					const x = (child.x - old.x) * ratio,
						z = (child.z - old.z) * ratio;
					child.x = group.x + x * c + z * s;
					child.z = group.z - x * s + z * c;
					child.y = group.y + (child.y - old.y) * ratio;
					child.yaw += angle;
					child.scale *= ratio;
				}
			}
			value = this.validate(value);
		}
		await this.write(value, { editObjects });
		this.observe("Load / edit document");
		this.events.emit("change", value);
	}
}
export async function readStartupDraft(profile, validate) {
	try {
		const local = localStorage.getItem(`wv-${profile}-draft`);
		if (local) return validate(JSON.parse(local));
	} catch {
		// A corrupt or unavailable browser draft should not block startup.
	}
	try {
		const response = await fetch(`/api/${profile}-draft`, { cache: "no-store" });
		if (response.ok) {
			const draft = await response.json();
			if (draft) return validate(draft);
		}
	} catch {
		// Local draft APIs may be disabled on this host.
	}
	try {
		for (const backup of await backups(profile)) {
			try {
				return validate(backup.data);
			} catch {
				// Try the previous backup.
			}
		}
	} catch {
		// IndexedDB is optional.
	}
	return null;
}

function database() {
	return new Promise((resolve, reject) => {
		const request = indexedDB.open("wv-editor", 1);
		request.onupgradeneeded = () =>
			request.result.createObjectStore("backups", {
				keyPath: "id",
				autoIncrement: true,
			});
		request.onsuccess = () => resolve(request.result);
		request.onerror = () => reject(request.error);
	});
}
export async function saveBackup(profile, data) {
	const db = await database();
	try {
		await new Promise((resolve, reject) => {
			const tx = db.transaction("backups", "readwrite"),
				store = tx.objectStore("backups");
			store.add({ profile, date: Date.now(), data });
			const request = store.getAll();
			request.onsuccess = () => {
				const own = request.result.filter((v) => v.profile === profile);
				for (const old of own.slice(0, -5)) store.delete(old.id);
			};
			tx.oncomplete = resolve;
			tx.onerror = () => reject(tx.error);
		});
	} finally {
		db.close();
	}
}
export async function backups(profile) {
	const db = await database();
	try {
		return await new Promise((resolve, reject) => {
			const r = db.transaction("backups").objectStore("backups").getAll();
			r.onsuccess = () =>
				resolve(r.result.filter((v) => v.profile === profile).reverse());
			r.onerror = () => reject(r.error);
		});
	} finally {
		db.close();
	}
}

export class SnapshotCommand {
	constructor(label, before, after, apply) {
		this.label = label;
		this.before = structuredClone(before);
		this.after = structuredClone(after);
		this.apply = apply;
	}
	execute() {
		return this.apply(structuredClone(this.after));
	}
	undo() {
		return this.apply(structuredClone(this.before));
	}
}
export class CommandHistory {
	constructor(events = new EventBus()) {
		this.events = events;
		this.done = [];
		this.future = [];
		this.busy = false;
	}
	async execute(command) {
		if (this.busy) throw Error("An editor command is still running");
		this.busy = true;
		try {
			await command.execute();
			this.done.push(command);
			this.future = [];
			this.events.emit("history", this.entries());
		} finally {
			this.busy = false;
		}
	}
	async undo() {
		if (this.busy || !this.done.length) return;
		this.busy = true;
		const command = this.done.at(-1);
		try {
			await command.undo();
			this.done.pop();
			this.future.push(command);
			this.events.emit("history", this.entries());
		} finally {
			this.busy = false;
		}
	}
	async redo() {
		if (this.busy || !this.future.length) return;
		this.busy = true;
		const command = this.future.at(-1);
		try {
			await command.execute();
			this.future.pop();
			this.done.push(command);
			this.events.emit("history", this.entries());
		} finally {
			this.busy = false;
		}
	}
	entries() {
		return this.done.map((c) => c.label);
	}
}
