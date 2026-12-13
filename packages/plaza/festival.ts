import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

/** Baked lantern ribbing and warm paper falloff on a turned silk shade. */
function lantern() {
  const profile = [
    [0.022, -0.224, 0xdc3966],
    [0.012, -0.123, 0xb7184a],
    [0.049, -0.117, 0xffc366],
    [0.06, -0.113, 0x4e1c4a],
    [0.06, -0.1, 0x39123e],
    [0.059, -0.098, 0xf06361],
  ];
  for (let i = 0; i <= 12; i++) {
    const a = (i * Math.PI) / 12;
    const y = (i - 6) * 0.015;
    const r = 0.061 + 0.038 * Math.sin(a) ** 0.65;
    profile.push(
      [r, y, 0xe73c54],
      [r + 0.002, y + 0.003, i < 2 || i > 10 ? 0xff7252 : 0xffd780],
    );
  }
  profile.push(
    [0.06, 0.098, 0x50143d],
    [0.059, 0.115, 0x351037],
    [0.042, 0.118, 0xffb264],
    [0.006, 0.119, 0x4f1e54],
    [0.006, 0.19, 0x342144],
  );
  const source = new T.LatheGeometry(
    profile.map(([r, y]) => new T.Vector2(r, y)),
    10,
  );
  const colors: number[] = [];
  const c = new T.Color();
  for (let j = 0; j <= 10; j++) {
    const f = Math.max(0, Math.cos((Math.PI * j) / 5));
    for (const [, y, color] of profile) {
      c.setHex(color);
      if (Math.abs(y) < 0.095)
        c.lerp(
          new T.Color(0xffeaa1),
          f * Math.max(0, 1 - Math.abs(y) * 10) * 0.85,
        );
      colors.push(c.r, c.g, c.b);
    }
  }
  source.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  return source.translate(0, -0.19, 0);
}

function glowMap() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext("2d")!;
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "#ffdd73");
  g.addColorStop(0.29, "#ff873d90");
  g.addColorStop(0.58, "#ff53632a");
  g.addColorStop(1, "#ff305600");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const t = new T.CanvasTexture(canvas);
  t.colorSpace = T.SRGBColorSpace;
  return t;
}

function boardwalk(group: T.Group) {
  const bars: T.BufferGeometry[] = [];
  function beam(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: number,
  ) {
    const box = new T.BoxGeometry(w, h, d).translate(x, y, z);
    const c = new T.Color(color);
    const rgb: number[] = [];
    const normal = box.getAttribute("normal");
    for (let i = 0; i < normal.count; i++) {
      const f = 1 + normal.getY(i) * 0.6 - normal.getX(i) * 0.28;
      rgb.push(c.r * f, c.g * f, c.b * f);
    }
    box.setAttribute("color", new T.Float32BufferAttribute(rgb, 3));
    bars.push(box);
  }
  beam(0, -0.1, -4.52, 24, 0.055, 0.18, 0x37164c);
  beam(0, -0.09, -4.42, 24, 0.019, 0.014, 0xff9874);
  for (const s of [-1, 1]) {
    for (let k = 0; k < 10; k++) {
      const x = s * (1.56 + k * 0.94);
      beam(x, 0.082, -4.52, 0.101, 0.42, 0.101, 0x512046);
      beam(x, 0.279, -4.52, 0.13, 0.021, 0.137, 0xff9f6d);
      beam(x, 0.32, -4.52, 0.115, 0.079, 0.115, 0xffedaf);
      beam(x, 0.371, -4.52, 0.159, 0.028, 0.159, 0x382044);
      beam(x, 0.391, -4.52, 0.089, 0.015, 0.089, 0xff9c75);
      beam(x + s * 0.47, 0.191, -4.52, 0.94, 0.04, 0.061, 0x5b1740);
      beam(x + s * 0.47, 0.213, -4.52, 0.94, 0.01, 0.065, 0xfe8569);
      beam(x + s * 0.47, 0.067, -4.52, 0.94, 0.025, 0.041, 0x451846);
      for (let j = 1; j < 7; j++)
        beam(x + s * j * 0.134, 0.037, -4.52, 0.02, 0.3, 0.019, 0x4f2356);
    }
  }
  const rail = new T.Mesh(
    mergeGeometries(bars),
    new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
  );
  group.add(rail);
  for (const b of bars) b.dispose();
}

export function festival(group: T.Group, random: () => number) {
  boardwalk(group);
  const suspended: T.Vector3[] = [];
  const cords: T.BufferGeometry[] = [];
  for (const side of [-1, 1]) {
    const cable = new T.QuadraticBezierCurve3(
      new T.Vector3(side * 7.9, 4.95, -3),
      new T.Vector3(side * 3.3, 0.15, -4),
      new T.Vector3(side * 0.65, 4.97, -7),
    );
    cords.push(new T.TubeGeometry(cable, 48, 0.009, 4, false));
    for (let k = 0; k < 14; k++)
      suspended.push(cable.getPointAt((k + 0.35) / 14));
  }
  group.add(
    new T.Mesh(
      mergeGeometries(cords),
      new T.MeshBasicMaterial({ color: 0x332042 }),
    ),
  );
  cords.forEach((c) => c.dispose());
  const drifting = Array.from({ length: 32 }, () => ({
    x: (random() - 0.5) * 17,
    y: random() * 6,
    z: -8 - random() * 10,
    size: 0.26 + random() * 0.68,
    speed: 0.06 + random() * 0.12,
  }));
  const count = drifting.length + suspended.length;
  const lights = new T.InstancedMesh(
    lantern(),
    new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
    count,
  );
  const halo = new T.InstancedMesh(
    new T.PlaneGeometry(0.76, 0.76),
    new T.MeshBasicMaterial({
      map: glowMap(),
      blending: T.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      opacity: 0.8,
    }),
    count,
  );
  const ribbons = new T.InstancedMesh(
    new T.PlaneGeometry(0.018, 0.039),
    new T.MeshBasicMaterial({ side: T.DoubleSide, toneMapped: false }),
    92,
  );
  const flecks = Array.from({ length: ribbons.count }, (_, i) => {
    ribbons.setColorAt(
      i,
      new T.Color([0xffcf73, 0xfb5891, 0xffe2fb, 0x76f5ff, 0xff91a2][i % 5]),
    );
    return {
      x: random() * 9 - 4.5,
      y: random() * 5,
      z: random() * 6 - 5.4,
      phase: random() * 10,
      speed: 0.16 + 0.27 * random(),
    };
  });
  for (const batch of [halo, lights, ribbons]) {
    batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
    batch.frustumCulled = false;
    group.add(batch);
  }
  const transform = new T.Object3D();
  const m = new T.Matrix4();
  function hang(
    i: number,
    x: number,
    y: number,
    z: number,
    s: number,
    angle: number,
  ) {
    transform.position.set(x, y, z);
    transform.scale.setScalar(s);
    transform.rotation.set(0, 0, angle);
    transform.updateMatrix();
    lights.setMatrixAt(i, transform.matrix);
    m.makeScale(s, s, s).setPosition(
      x + 0.19 * s * Math.sin(angle),
      y - 0.19 * s,
      z + 0.104 * s,
    );
    halo.setMatrixAt(i, m);
  }

  function animate(t: number) {
    suspended.forEach((p, i) =>
      hang(
        i,
        p.x,
        p.y,
        p.z,
        1 + 0.16 * Math.sin(i * 3),
        0.14 * Math.sin(t * 1.62 + i * 0.74),
      ),
    );
    drifting.forEach((p, i) =>
      hang(
        i + suspended.length,
        p.x + 0.38 * Math.sin(i + t * 0.32),
        0.37 + ((p.y + p.speed * t) % 6),
        p.z,
        p.size,
        0.14 * Math.sin(i + t * 0.9),
      ),
    );
    flecks.forEach((p, i) => {
      transform.position.set(
        p.x + 0.29 * Math.sin(p.phase + t * 1.4),
        4.69 - ((p.y + t * p.speed) % 5),
        p.z + 0.19 * Math.sin(t * 2 + p.phase),
      );
      transform.scale.setScalar(0.48 + 0.61 * Math.abs(Math.sin(p.phase)));
      transform.rotation.set(
        t * 1.5 + p.phase,
        p.phase + t * 1.7,
        Math.sin(p.phase + t) * 1.6,
      );
      transform.updateMatrix();
      ribbons.setMatrixAt(i, transform.matrix);
    });
    lights.instanceMatrix.needsUpdate =
      halo.instanceMatrix.needsUpdate =
      ribbons.instanceMatrix.needsUpdate =
        true;
  }
  return animate;
}
