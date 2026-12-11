import * as T from "three";
import { rules, type Match } from "../simulation/types";
import { type Palette, blue, red } from "./palette";

/** One field-length LED ribbon. Backing art and lettering are drawn at load time. */
export function banners(s: Match, p: Palette) {
  const canvas = document.createElement("canvas");
  canvas.width = 2048;
  canvas.height = 80;
  const c = canvas.getContext("2d")!;
  const zombie = s.mode === "zombies";
  const names = zombie
    ? ["01 // ACCESS", rules[s.mode].maps[s.map], "03 // SUPPLY"]
    : s.map === 2
      ? ["ELYSION", "MISSILIS", "TETRA LINE", "PILGRIM", "MUSTANG"]
      : [
          "ELYSION",
          "CHIBI FEST",
          rules[s.mode].maps[s.map],
          "CHIBI FEST",
          "MISSILIS",
        ];
  const span = canvas.width / names.length;
  c.fillStyle = p.trim;
  c.fillRect(0, 0, canvas.width, canvas.height);
  names.forEach((text, i) => {
    const accent = zombie ? p.light : i < 2 ? blue : i === 2 ? p.paint : red;
    c.save();
    c.translate(span * (i + 0.5), 40);
    c.fillStyle = accent;
    c.fillRect(-span * 0.5 + 4, -38, span - 8, 4);
    c.fillRect(-span * 0.5 + 4, 34, span - 8, 4);
    c.font = "italic 900 47px Kanit, sans-serif";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText(text.toUpperCase(), 0, 2, span * 0.69);
    c.transform(1, 0, -0.32, 1, 0, 0);
    for (const sign of [-1, 1]) {
      for (let k = 0; k < 3; k++) {
        c.globalAlpha = 1 - k * 0.24;
        c.fillRect(sign * (span * 0.41 + k * 12) - 4, -24, 8, 48);
      }
    }
    c.restore();
  });
  c.fillStyle = "#14133f35";
  for (let y = 0; y < 80; y += 3) c.fillRect(0, y, 2048, 1);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  const mesh = new T.Mesh(
    new T.PlaneGeometry(s.width, 2.18),
    new T.MeshBasicMaterial({ map, toneMapped: false }),
  );
  mesh.rotation.x = -0.46;
  mesh.position.set(0, 1.89, -s.depth / 2 - 1.8);
  return mesh;
}
