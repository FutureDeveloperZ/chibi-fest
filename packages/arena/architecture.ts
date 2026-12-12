import {addDetail} from "./surfaces"
import * as T from "three";
import type { Cover, Match } from "../simulation/types";
import { type Palette, blue, red } from "./palette";

type Piece = "block" | "chamfer" | "glow" | "disc";
type Batch = { m: T.Matrix4; color: string }[];

function chamfer() {
  const outline = new T.Shape();
  outline.moveTo(-0.5, 0.4);
  outline.lineTo(-0.4, 0.5);
  outline.lineTo(0.4, 0.5);
  outline.lineTo(0.5, 0.4);
  outline.lineTo(0.5, -0.4);
  outline.lineTo(0.4, -0.5);
  outline.lineTo(-0.4, -0.5);
  outline.lineTo(-0.5, -0.4);
  outline.closePath();
  return new T.ExtrudeGeometry(outline, { depth: 1, bevelEnabled: false })
    .translate(0, 0, -0.5)
    .rotateX(-Math.PI / 2);
}

/** Partition city blocks so the frustum can reject entire districts at street level. */
export function architecture(scene: T.Scene, s: Match, p: Palette) {
  const city = s.mode === "royale";
  const storage = new Map<string, { kind: Piece; parts: Batch }>();
  const obj = new T.Object3D();
  function put(
    kind: Piece,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: string,
    yaw = 0,
  ) {
    const id = city
      ? kind + ":" + Math.floor(x / 100) + ":" + Math.floor(z / 100)
      : kind;
    let pool = storage.get(id);
    if (!pool) {
      pool = { kind, parts: [] };
      storage.set(id, pool);
    }
    obj.position.set(x, y, z);
    obj.rotation.y = yaw;
    obj.scale.set(w, h, d);
    obj.updateMatrix();
    pool.parts.push({ m: obj.matrix.clone(), color });
  }
  function crate({ x, z, w, d }: Cover, index: number) {
    if (s.mode === "zombies" && w === 1 && Math.abs(x) === 6) {
      put("block", x, 1.45, z, w, 2.9, d, p.trim);
      for(const offset of [-.5,.5]){
        put("block",x+offset,1.96,z,.025,.93,d,p.casing)
        put("glow",x+offset,2.57,z,.03,.03,d,p.light)
        for(let k=.71;k<d;k+=1.5){
          put("block",x+offset,1.5,z-d*.5+k,.12,3,.085,p.edge)
        }
      }
      put("block", x, 1.42, z, w - 0.08, 0.09, d, p.edge);
      put("block", x, 1.49, z, 0.5, 0.11, d - 0.07, p.casing);
      for (let i = 0.25; i < d; i += 1.5) {
        put("block", x, 0.73, z - d / 2 + i, w + 0.05, 1.47, 0.16, p.casing);
        put("glow", x, 2.92, z - d / 2 + i, 0.32, 0.04, 0.14, p.light);
      }
      return;
    }
    const accent =
      s.mode === "zombies" ? p.light : x === 0 ? p.paint : x < 0 ? blue : red;
    const cargo = w > 3.5 && d > 1.8 && s.map === 0 && s.mode !== "zombies";
    const h = s.mode==="zombies"||s.mode==="strike"?1.66:cargo ? 1.66 : w * d < 3 ? 1.06 : 1.34;
    const casing =
      cargo && x !== 0 ? (x < 0 ? "#277bb4" : "#d64b5f") : p.casing;
    put("chamfer", x, h * 0.5, z, w, h, d, p.trim);
    put("chamfer", x, h * 0.47, z, w + 0.015, h * 0.68, d + 0.015, casing);
    put("chamfer", x, h * 0.835, z, w + 0.024, 0.067, d + 0.024, accent);
    put("chamfer", x, h - 0.025, z, w - 0.09, 0.11, d - 0.09, p.edge);
    put("chamfer", x, h + 0.038, z, w - 0.23, 0.045, d - 0.23, casing);
    for (const a of [-1, 1]) {
      put(
        "block",
        x + a * (w * 0.5 - 0.145),
        h * 0.52,
        z,
        0.152,
        h * 1.04,
        d * 0.77,
        p.trim,
      );
      put(
        "glow",
        x + a * (w * 0.5 - 0.145),
        h * 1.04 + 0.012,
        z,
        0.076,
        0.025,
        d * 0.37,
        accent,
      );
      for (const b of [-1, 1]) {
        put(
          "block",
          x + a * w * 0.3,
          h * 0.49,
          z + b * d * 0.5,
          w * 0.07,
          h * 0.91,
          0.065,
          p.trim,
        );
        put(
          "glow",
          x + a * w * 0.3,
          h * 0.67,
          z + b * (d * 0.5 + 0.039),
          w * 0.037,
          0.15,
          0.029,
          p.paint,
        );
      }
    }
    if (cargo) {
      const n = Math.ceil(w * 2.5);
      for (let i = 1; i < n; i++) {
        const dx = (i / n - 0.5) * w * 0.85;
        put("block", x + dx, h + 0.07, z, 0.068, 0.042, d * 0.78, p.trim);
        for (const b of [-1, 1])
          put(
            "block",
            x + dx,
            0.8,
            z + b * (d * 0.5 + 0.016),
            0.06,
            0.95,
            0.07,
            casing,
          );
      }
      put("block", x, h + 0.112, z, w * 0.37, 0.05, d * 0.35, p.trim);
      for (let i = -1; i <= 1; i++)
        put(
          "glow",
          x + i * 0.35,
          h + 0.147,
          z,
          0.18,
          0.02,
          0.54,
          p.paint,
          -0.42,
        );
    } else if (s.map === 1 || s.map === 2) {
      const r = Math.min(w, d) * 0.56;
      put("disc", x, h + 0.1, z, r, 0.11, r, p.trim);
      put("disc", x, h + 0.16, z, r * 0.84, 0.05, r * 0.84, p.light);
      put("disc", x, h + 0.19, z, r * 0.67, 0.06, r * 0.67, casing);
      put(
        "glow",
        x,
        h + 0.23,
        z,
        r * 0.24,
        0.05,
        r * 0.24,
        p.light,
        Math.PI * 0.25,
      );
    } else {
      const n = w > 2 ? 5 : 3;
      for (let i = 0; i < n; i++)
        put(
          "block",
          x + (i - (n - 1) / 2) * w * 0.12,
          h + 0.078,
          z,
          0.074,
          0.05,
          Math.min(d * 0.48, w),
          index % 3 === 0 ? p.paint : p.trim,
          -0.23,
        );
    }
  }

  function tower({ x, z, w, d }: Cover, i: number) {
    const base =
      z < 0 ? (x < 0 ? "#547a77" : "#4a6e9b") : x < 0 ? "#796a9f" : "#956e67";
    const h = w > 8 ? 2.9 + (i % 3) * 0.46 : 1.65;
    put("block", x, h * 0.5, z, w, h, d, base);
    put("block", x, h, z, w, 0.22, d, p.trim);
    put("block", x, h + 0.14, z, w - 0.5, 0.14, d - 0.5, p.edge);
    put("block", x, h + 0.23, z, w - 0.7, 0.11, d - 0.7, base);
    for (const b of [-1, 1]) {
      put(
        "block",
        x,
        h * 0.59,
        z + b * d * 0.5,
        w * 0.91,
        h * 0.31,
        0.1,
        p.trim,
      );
      put(
        "block",
        x + b * w * 0.5,
        h * 0.59,
        z,
        0.1,
        h * 0.31,
        d * 0.93,
        p.trim,
      );
      for (let j = -2; j <= 2; j++) {
        put(
          "glow",
          x + w * j * 0.18,
          h * 0.59,
          z + b * (d * 0.5 + 0.06),
          w * 0.135,
          h * 0.2,
          0.042,
          (i + j) % 2 ? p.paint : p.light,
        );
      }
    }
  }
  for (const [i, cover] of s.cover.entries()) {
    if (city) tower(cover, i);
    else if (
      !s.stations.some(
        (g) => g.kind === "door" && g.x === cover.x && g.z === cover.z,
      )
    )
      crate(cover, i);
  }
  if (!city) {
    const w = s.width / 2,
      d = s.depth / 2;
    put("block", 0, -1.58, 0, s.width + 62, 0.15, s.depth + 48, p.trim);
    for (const sign of [-1, 1]) {
      const color = s.mode === "zombies" ? p.light : sign < 0 ? blue : red;
      put("block", 0, 0.41, sign * (d + 0.34), s.width + 1, 0.82, 0.68, p.trim);
      put(
        "glow",
        0,
        0.84,
        sign * (d + 0.34),
        s.width + 1,
        0.044,
        0.17,
        p.paint,
      );
      put("block", sign * (w + 0.34), 0.41, 0, 0.68, 0.82, s.depth, p.trim);
      put("glow", sign * (w + 0.34), 0.84, 0, 0.17, 0.044, s.depth, color);
      for (let i = -w; i <= w; i += 4) {
        put("block", i, 0.55, sign * (d + 0.28), 0.42, 1.1, 0.7, p.casing);
        put("glow", i, 1.12, sign * (d + 0.28), 0.26, 0.05, 0.44, p.light);
      }
      for (let j = -d; j <= d; j += 4) {
        put("block", sign * (w + 0.28), 0.55, j, 0.7, 1.1, 0.42, p.casing);
        put("glow", sign * (w + 0.28), 1.12, j, 0.44, 0.05, 0.26, p.light);
      }
      for (let j = -d; j <= d; j += 2) {
        put("block", sign * (w + 1.8), -0.34, j, 2.11, 0.34, 1.92, p.deck);
        put("block", sign * (w + 1.32), -0.08, j, 0.041, 0.31, 1.03, p.edge);
        put(
          "glow",
          sign * (w + 1.96),
          -0.165,
          j,
          0.24,
          0.05,
          1.11,
          p.paint,
          -0.4,
        );
      }
      for (let i = 0; i < 12; i++) {
        const z = (i - 6) * 5.8;
        const h = 1 + Math.abs(Math.cos(i * 3.76)) * 3.4;
        put("chamfer", sign * (w + 5), h / 2 - 1.5, z, 4.9, h, 4.7, p.deck);
        put("chamfer", sign * (w + 5), h - 1.4, z, 4.7, 0.26, 4.4, p.casing);
        put("glow", sign * (w + 3.24), h - 1.22, z, 0.18, 0.11, 3.2, color);
        for (let k = 0; k < 3; k++)
          put(
            "block",
            sign * (w + 5),
            h - 1.2,
            z + (k - 1) * 0.87,
            2.13,
            0.23,
            0.61,
            p.trim,
          );
      }
    }
    for (let i = -10; i <= 10; i++) {
      const x = i * 5;
      const h = 2 + Math.abs(Math.cos(i * 5.89)) * 3.9;
      for (let j = 0; j < 4; j++) {
        put(
          "block",
          x - 1.84 + j * 1.22,
          0.3,
          -d - 1.56,
          0.72,
          0.8,
          0.96,
          p.casing,
        );
        put(
          "glow",
          x - 1.84 + j * 1.22,
          0.71,
          -d - 1.56,
          0.51,
          0.04,
          0.56,
          p.light,
        );
      }
      put("chamfer", x, h / 2 - 1.5, -d - 5, 4.85, h, 5, p.deck);
      for (let j = 0; j < 3; j++)
        put(
          "glow",
          x,
          h - 1.98 - j * 0.52,
          -d - 2.46,
          3.5,
          0.12,
          0.11,
          i % 2 === 0 ? p.light : p.paint,
        );
      put("chamfer", x, h - 1.42, -d - 5, 4.82, 0.15, 5, p.casing);
    }
  }
  const core = {
    block: new T.BoxGeometry(),
    glow: new T.BoxGeometry(),
    disc: new T.CylinderGeometry(0.5, 0.5, 1, 16),
    chamfer: chamfer(),
  };
  const mat = new T.MeshLambertMaterial();
  if(city||s.mode==="zombies"||s.mode==="strike")addDetail(mat,false)
  const lit = new T.MeshBasicMaterial({ toneMapped: false });
  const color = new T.Color();
  for (const { kind, parts } of storage.values()) {
    const mesh = new T.InstancedMesh(
      core[kind],
      kind === "glow" ? lit : mat,
      parts.length,
    );
    parts.forEach(({ m, color: hex }, i) => {
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, color.set(hex));
    });
    mesh.receiveShadow = kind !== "glow";
    if(city){
      mesh.computeBoundingSphere()
      const lod=new T.LOD()
      lod.position.copy(mesh.boundingSphere!.center)
      mesh.position.copy(lod.position).negate()
      lod.addLevel(mesh,0)
      lod.addLevel(new T.Group(),252)
      scene.add(lod)
    }else scene.add(mesh);
  }
}
