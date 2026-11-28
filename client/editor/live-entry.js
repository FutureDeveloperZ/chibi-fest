export function installLiveEditor({ pause, profile }) {
	if (!["localhost", "127.0.0.1", "[::1]"].includes(location.hostname)) return;
	let overlay = null;
	function close() {
		overlay?.remove();
		overlay = null;
		pause(false);
	}
	function open() {
		if (overlay) {
			close();
			return;
		}
		pause(true);
		overlay = document.createElement("section");
		overlay.style.cssText =
			"position:fixed;inset:0;z-index:10000;display:grid;grid-template-rows:36px 1fr;background:#101722";
		const bar = document.createElement("header");
		bar.style.cssText =
			"display:flex;gap:8px;align-items:center;padding:4px 12px;color:#dce7f3;font:13px system-ui";
		const title = document.createElement("strong");
		title.textContent = "Live editor · local workspace";
		const button = document.createElement("button");
		button.textContent = "Close editor · F2";
		button.onclick = close;
		bar.append(title, button);
		const frame = document.createElement("iframe");
		frame.title = "Game scene editor";
		frame.src = (profile() === "lobby" ? "/dev/lobby" : "/dev") + "?embedded=1";
		frame.style.cssText = "width:100%;height:100%;border:0";
		overlay.append(bar, frame);
		document.body.append(overlay);
	}
	window.addEventListener("keydown", (e) => {
		if (e.code === "F2") {
			e.preventDefault();
			open();
		}
	});
	window.addEventListener("message", (e) => {
		if (
			e.origin === location.origin &&
			e.source === overlay?.querySelector("iframe")?.contentWindow &&
			e.data?.type === "wv-editor-close"
		)
			close();
	});
	return { open, close };
}
