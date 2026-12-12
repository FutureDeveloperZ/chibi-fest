import {floorLight} from "./bunker-light"
import * as T from "three";
import { rules, type Match } from "../simulation/types";
import { blue, red, type Palette } from "./palette";

/** Bake linework and occlusion once. Canvas units are world-space metres. */
export function deck(s: Match, p: Palette) {
  const city = s.mode === "royale";
  const bunker = s.mode === "zombies";
  const width = city ? 100 : s.width,
    depth = city ? 100 : s.depth;
  const canvas = document.createElement("canvas");
  canvas.width = city ? 1024 : Math.min(2048, Math.round(width * 32));
  canvas.height = Math.round((canvas.width * depth) / width);
  const c = canvas.getContext("2d", { alpha: false })!;
  c.translate(canvas.width / 2, canvas.height / 2);
  c.scale(canvas.width / width, canvas.height / depth);

  function label(
    name: string,
    x: number,
    z: number,
    size: number,
    color: string,
    max: number,
  ) {
    c.save();
    c.translate(x, z);
    c.scale(0.01, 0.01);
    c.font = "italic 900 " + size * 100 + "px Kanit, Arial, sans-serif";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillStyle = color;
    c.fillText(name.toUpperCase(), 0, 0, max * 100);
    c.restore();
  }

  function ring(
    x: number,
    z: number,
    r: number,
    stroke: number,
    color: string,
    segments = 0,
  ) {
    c.save();
    c.strokeStyle = color;
    c.lineWidth = stroke;
    if (segments)
      c.setLineDash([(r * Math.PI) / segments, (r * Math.PI) / segments]);
    c.beginPath();
    c.arc(x, z, r, 0, Math.PI * 2);
    c.stroke();
    c.restore();
  }

  function arrows(x: number, z: number, direction: number, color: string) {
    c.save();
    c.translate(x, z);
    c.scale(direction, 1);
    c.fillStyle = color;
    for (let i = 0; i < 3; i++) {
      c.globalAlpha = 0.88 - i * 0.2;
      c.beginPath();
      c.moveTo(-0.55, -0.75);
      c.lineTo(-0.2, -0.75);
      c.lineTo(0.33, 0);
      c.lineTo(-0.2, 0.75);
      c.lineTo(-0.55, 0.75);
      c.lineTo(-0.04, 0);
      c.fill();
      c.translate(-0.68, 0);
    }
    c.restore();
  }

  const radius = Math.max(width, depth) / 2;
  const glow = c.createRadialGradient(0, 0, 1, 0, 0, radius);
  glow.addColorStop(0, p.base);
  glow.addColorStop(1, p.deck);
  c.fillStyle = glow;
  c.fillRect(-width / 2, -depth / 2, width, depth);
  let seed = 4222;
  const rand = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  for (let i = -width / 2; i < width / 2; i += 2) {
    for (let j = -depth / 2; j < depth / 2; j += 2) {
      c.fillStyle = rand() > 0.47 ? "#ffffff07" : "#0707220a";
      c.fillRect(i, j, 2, 2);
      c.strokeStyle = s.map === 1 && !bunker ? p.light + "30" : "#12152e44";
      c.lineWidth = 0.028;
      c.strokeRect(i, j, 2, 2);
      c.fillStyle = "#ffffff2a";
      c.fillRect(i + 0.095, j + 0.095, 0.07, 0.07);
      if (rand() < 0.33) {
        c.fillStyle = "#11194122";
        for (let k = 0; k < 6; k++)
          c.fillRect(i + 0.12 + k * 0.085, j + 1.69, 0.045, 0.17);
      }
    }
  }

  if (city) {
    for (let i = -50; i <= 50; i += 50) {
      c.fillStyle = "#35405d";
      c.fillRect(i - 5, -50, 10, 100);
      c.fillRect(-50, i - 3, 100, 6);
    }
    for (let i = -50; i <= 50; i += 50) {
      c.fillStyle = "#ddc084";
      for (let k = -50; k < 50; k += 5) {
        if (k % 50 === 0 || k % 50 === -5 || k % 50 === 45) continue;
        c.fillRect(i, k, 0.18, 2);
        c.fillRect(k, i, 2, 0.18);
      }
      c.fillStyle = "#cad5e886";
      for (let j = -50; j <= 50; j += 50) {
        for (let k = -4; k < 4; k++) {
          c.fillRect(i + k, j + 4.5, 0.57, 1.7);
          c.fillRect(i + k, j - 6.2, 0.57, 1.7);
        }
        for (let k = -2; k < 2; k++) {
          c.fillRect(i + 5.7, j + k, 1.79, 0.57);
          c.fillRect(i - 7.49, j + k, 1.79, 0.57);
        }
      }
    }
  } else {
    const name = rules[s.mode].maps[s.map];
    if (bunker) {
      for (let n = 0; n < 3; n++) {
        const center = (n - 1) * 12;
        c.fillStyle = "#17192255";
        c.fillRect(center - 5.5, -10, 11, 20);
        const spot = c.createRadialGradient(center, -1, 0, center, -1, 8.8);
        spot.addColorStop(0, p.light + "36");
        spot.addColorStop(1, p.light + "00");
        c.fillStyle = spot;
        c.fillRect(center - 5.5, -10, 11, 20);
        label("0" + (n + 1), center, 2.9, 4, "#e0dcca45", 5);
        label(
          ["ACCESS", "SERVICE", "SUPPLY"][n],
          center,
          -2.85,
          0.73,
          p.paint + "b5",
          5,
        );
        for (let k = 0; k < 2; k++) {
          c.fillStyle = p.trim + "ae";
          const x = center + (k ? 4.4 : -4.4);
          c.fillRect(x - 0.27, -9, 0.54, 18);
          c.fillStyle = p.edge + "aa";
          for (let j = -9; j <= 9; j += 0.25)
            c.fillRect(x - 0.22, j, 0.44, 0.088);
        }
      }
      for (let k = 0; k < 36; k++) {
        c.save();
        c.translate((rand() - 0.5) * width, (rand() - 0.5) * depth);
        c.rotate(rand() * Math.PI * 2);
        c.fillStyle = (s.map === 1 ? "#7ba331" : "#211c26") + "43";
        for (let i = 0; i < 19; i++) {
          c.beginPath();
          c.ellipse(
            rand() * 1.6,
            rand() * 0.7,
            rand() * 0.46,
            rand() * 0.28,
            0,
            0,
            2 * Math.PI,
          );
          c.fill();
        }
        c.restore();
      }
      c.fillStyle="#000b235b"
      c.fillRect(-width/2,-depth/2,width,depth)
      for(const x of [-12,0,12])for(let z=-10;z<=10;z+=5)floorLight(c,x,z,4.79,s.map===2?"#ffb67f":"#83c4ea")
      for (const gate of s.stations)
        if (gate.kind === "door") {
          c.save();
          for(const offset of [-2,2])floorLight(c,gate.x,gate.z+offset,4.39,"#ff5237")
          c.translate(gate.x, gate.z);
          for (let i = -3; i <= 3; i++) {
            c.save();
            c.translate(0, i * 0.44);
            c.rotate(-0.32);
            c.fillStyle = p.paint + "b8";
            c.fillRect(-1.38, -0.06, 2.76, 0.15);
            c.restore();
          }
          c.restore();
        }
    } else {
      if (s.map === 2) {
        for (let radius = 6.3; radius < 30; radius += 5.4) {
          ring(0, 0, radius, 0.62, p.light + "19");
          ring(0, 0, radius + 0.46, 0.048, p.paint + "50");
          ring(0, 0, radius - 0.54, 0.24, p.light + "40", 72);
        }
      } else if (s.map === 1) {
        for (const side of [-1, 1]) {
          c.strokeStyle = p.light + "4c";
          c.lineWidth = 0.087;
          for (const b of [-1, 1])
            for (let i = 0; i < 4; i++) {
              const x = (5 + i * 0.41) * side,
                z = (8 + i * 0.51) * b;
              c.beginPath();
              c.moveTo(x, b * 21);
              c.lineTo(x, z);
              c.lineTo(x + side * 3, z - b * 3);
              c.lineTo(x + side * 9, z - b * 3);
              c.stroke();
              ring(x + side * 9, z - b * 3, 0.13, 0.12, p.light + "8f");
            }
        }
      } else {
        for (const side of [-1, 1]) {
          c.fillStyle = p.trim + "83";
          c.fillRect(side * 12.5, -22, 0.46, 44);
          c.fillStyle = p.edge + "69";
          for (let i = -22; i < 22; i += 0.49)
            c.fillRect(side * 12.5, i, 0.46, 0.076);
          for (const b of [-1, 1]) {
            c.save();
            c.translate(side * 20, b * 4);
            c.rotate(-0.42);
            c.fillStyle = p.paint + "9c";
            for (let i = -3; i <= 3; i++)
              c.fillRect(i * 0.45, -0.56, 0.225, 1.12);
            c.restore();
          }
        }
      }
      for (const side of [-1, 1]) {
        const tint = side === 1 ? red : blue;
        const x = 27 * side;
        c.fillStyle = tint + "25";
        c.fillRect(x - 4, -10, 8, 20);
        c.strokeStyle = tint + "b5";
        c.lineWidth = 0.1;
        c.strokeRect(x - 4, -10, 8, 20);
        c.fillStyle = tint + "8d";
        for (let j = -9; j <= 9; j++) c.fillRect(x - side * 3.6, j, 0.19, 0.53);
        for (const z of [-7, 0, 7]) {
          ring(x, z, 1.37, 0.08, tint + "aa");
          ring(x, z, 1.18, 0.18, tint + "50", 24);
          arrows(side * 19, z, -side, tint);
        }
        label(side === 1 ? "02" : "01", x, 3.45, 4.22, tint + "88", 5);
        label(side === 1 ? "BRAVO" : "ALPHA", x, -3.5, 1.52, tint, 6);
        for (const z of [-11, 11]) {
          c.fillStyle = tint + "1b";
          c.fillRect(2 * side, z - 1.35, side * 18, 2.7);
          for (let i = 2; i < 22; i += 2) {
            c.fillStyle = p.paint + "a0";
            c.fillRect(side * i, z, side * 1.32, 0.084);
          }
        }
        for (const z of [-6.8, 6.8]) arrows(6 * side, z, -side, tint);
      }
    }
    if (s.mode !== "strike" && !bunker) {
      const accent = bunker ? p.light : p.paint;
      ring(0, 0, 4.18, 0.09, accent + "bc");
      ring(0, 0, 4.42, 0.22, accent + "8c", 68);
      ring(0, 0, 2.34, 0.086, "#ffffff82");
      ring(0, 0, 1.99, 0.55, p.light + "23");
      c.save();
      c.rotate(Math.PI / 4);
      c.fillStyle = accent + "33";
      c.fillRect(-0.91, -0.91, 1.82, 1.82);
      c.strokeStyle = accent + "8c";
      c.lineWidth = 0.13;
      c.strokeRect(-0.91, -0.91, 1.82, 1.82);
      c.restore();
    }
    label(name, 0, bunker ? -8 : -5.58, 1.08, "#e3f5ffae", 9);
    if (!bunker) label("CHIBI   /   FEST", 0, 5.59, 0.75, p.paint + "aa", 7);
    for (const side of [-1, 1]) {
      c.fillStyle = p.paint + "c5";
      c.fillRect(-width / 2, 0.5 * side * (depth - 0.9), width, 0.095);
      c.fillRect(0.5 * side * (width - 0.9), -depth / 2, 0.095, depth);
    }
    for (const cover of s.cover) {
      if (
        s.stations.some(
          (g) => g.kind === "door" && g.x === cover.x && g.z === cover.z,
        )
      )
        continue;
      const x = cover.x - cover.w / 2,
        z = cover.z - cover.d / 2;
      c.fillStyle = "#06092452";
      c.beginPath();
      c.moveTo(x - 0.56, z - 0.71);
      c.lineTo(x + cover.w - 0.56, z - 0.71);
      c.lineTo(x + cover.w, z);
      c.lineTo(x + cover.w, z + cover.d);
      c.lineTo(x, z + cover.d);
      c.lineTo(x - 0.56, z + cover.d - 0.71);
      c.fill();
      for (let k = 1; k < 6; k++) {
        const border = k * 0.065;
        c.fillStyle = "#080f2924";
        c.fillRect(
          x - border,
          z - border,
          cover.w + border * 2,
          cover.d + border * 2,
        );
      }
    }
  }
  c.fillStyle = "#f7fdff11";
  for (let k = 0; k < 48000; k++)
    c.fillRect((rand() - 0.5) * width, (rand() - 0.5) * depth, 0.046, 0.046);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 4;
  if (city) {
    texture.wrapS = texture.wrapT = T.RepeatWrapping;
    texture.repeat.set(s.width / width, s.depth / depth);
    texture.offset.set(0.5 - texture.repeat.x / 2, 0.5 - texture.repeat.y / 2);
  }
  const mesh = new T.Mesh(
    new T.PlaneGeometry(s.width, s.depth).rotateX(-Math.PI / 2),
    new T.MeshLambertMaterial({ map: texture }),
  );
  mesh.receiveShadow = true;
  return mesh;
}
