import { doorBox } from "./bunker.js";
export function createRadar(canvas, map) {
	const ctx = canvas.getContext("2d"),
		scale = 5.5;
	return (state) => {
		const p = state.player;
		ctx.clearRect(0, 0, 160, 160);
		ctx.save();
		ctx.translate(80, 80);
		ctx.beginPath();
		ctx.arc(0, 0, 76, 0, Math.PI * 2);
		ctx.clip();
		ctx.fillStyle = "#14201eee";
		ctx.fillRect(-80, -80, 160, 160);
		ctx.rotate(p.yaw);
		ctx.scale(-scale, -scale);
		ctx.translate(-p.x, -p.z);
		for (const part of [
			...map.walls,
			...map.doors.filter((d) => !state.opened.has(d.id)).map(doorBox),
		]) {
			if (part.bottom > p.y + 1.55 || part.top < p.y + 0.25) continue;
			ctx.fillStyle = part.doorId ? "#efb566" : "#819792";
			ctx.fillRect(part.x - part.width / 2, part.z - part.depth / 2, part.width, part.depth);
		}
		ctx.fillStyle = "#fb695c";
		for (const enemy of state.enemies) {
			if (Math.abs(p.y - enemy.y) > 2) continue;
			ctx.beginPath();
			ctx.arc(enemy.x, enemy.z, 0.38, 0, Math.PI * 2);
			ctx.fill();
		}
		ctx.restore();
		ctx.fillStyle = "#e0f9dc";
		ctx.beginPath();
		ctx.moveTo(80, 73);
		ctx.lineTo(85, 86);
		ctx.lineTo(80, 83);
		ctx.lineTo(75, 86);
		ctx.fill();
	};
}
