import { createServer } from "vite";
import { chromium } from "playwright-core";
import { mkdir } from "node:fs/promises";
import assert from "node:assert/strict";

const server = await createServer({
  configFile: false,
  server: { host: "127.0.0.1", port: 5548 },
  plugins: [
    {
      name: "test",
      configureServer(s) {
        s.middlewares.use("/__characters", (_, res) => {
          res.setHeader("Content-Type", "text/html");
          res.end('<link rel=icon href=data:,><body style="margin:0"></body>');
        });
      },
    },
  ],
});
await server.listen();
let browser;
try {
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
    args: ["--enable-unsafe-swiftshader"],
  });
  const page = await browser.newPage({ viewport: { width: 900, height: 340 } });
  const errors = [];
  page.on("console", (msg) => {
    if (msg.text().includes("GPU stall due to ReadPixels")) return;
    if (msg.type() === "error" || msg.type() === "warning")
      errors.push(msg.text());
  });
  page.on("pageerror", (err) => errors.push(err.message));
  await page.goto(server.resolvedUrls.local[0] + "__characters");
  await page.evaluate(async () => {
    const { loadCharacter, roster } =
      await import("/packages/characters/index.ts");
    const THREE = await import("/tools/characters-three.js");
    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      preserveDrawingBuffer: true,
    });
    renderer.setSize(900, 340);
    document.body.append(renderer.domElement);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x457db0);
    const camera = new THREE.OrthographicCamera(-3.2, 3.2, 2.2, -0.2, 0.1, 10);
    camera.position.z = 4;
    const actors = await Promise.all(
      Array.from({ length: 3 }, () => loadCharacter("c010_00")),
    );
    actors.forEach((actor, i) => {
      actor.root.position.x = (i - 1) * 2;
      scene.add(actor.root);
      actor.play(["idle", "run", "talk_1"][i]);
      actor.update(0.47);
    });
    renderer.render(scene, camera);
    window.api = {
      loadCharacter,
      roster,
      THREE,
      actors,
      scene,
      camera,
      renderer,
    };
  });
  await mkdir(".cache", { recursive: true });
  await page.screenshot({ path: ".cache/characters.png" });
  const stats = await page.evaluate(async (all) => {
    const { loadCharacter, roster, THREE, actors, scene, camera, renderer } =
      window.api;
    const count = renderer.info.memory.textures;
    actors[1].dispose();
    renderer.render(scene, camera);
    if (renderer.info.memory.textures === 0)
      throw Error("Shared resources lost");
    actors.forEach((actor) => actor.dispose());
    renderer.render(scene, camera);
    const failures = [];
    const sample = all
      ? roster
      : roster.filter((item) =>
          [
            "c010_00",
            "c011_00",
            "c012_00",
            "c223_00",
            "c993_00",
            "c000_00",
          ].includes(item.id),
        );
    for (const { id } of sample) {
      try {
        const actor = await loadCharacter(id);
        const box = new THREE.Box3();
        actor.root.traverseVisible((node) => {
          if (node.isMesh) box.expandByObject(node, true);
        });
        if (!(Math.abs(box.min.y) < 0.001 && Math.abs(box.max.y - 2) < 0.001))
          throw Error("Bounds " + JSON.stringify(box));
        for (const motion of actor.clips) {
          actor.play(motion);
          actor.update(0.24);
          actor.root.updateMatrixWorld(true);
          actor.root.traverse((node) => {
            if (!node.matrixWorld.elements.every(Number.isFinite))
              throw Error("Bad pose: " + motion);
          });
        }
        actor.dispose();
      } catch (e) {
        failures.push([id, e.message]);
      }
    }
    return {
      count,
      remaining: renderer.info.memory.textures,
      sample: sample.length,
      failures,
    };
  }, process.argv.includes("--all"));
  console.log(stats, errors.slice(0, 5));
  assert.deepEqual(stats.failures, []);
  assert.deepEqual(errors, []);
  assert.equal(stats.remaining, 0);
} finally {
  await browser?.close();
  await server.close();
}
