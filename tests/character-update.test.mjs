import test from "node:test";
import assert from "node:assert/strict";
import { execFile, execFileSync } from "node:child_process";
import { promisify } from "node:util";
import { createServer } from "node:http";
import {
  mkdirSync,
  mkdtempSync,
  copyFileSync,
  writeFileSync,
  readFileSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";

test("character updates preserve existing entries and skip installed packs", (t) => {
  const root = mkdtempSync(join(tmpdir(), "chibi-update-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const pack = "assets/nkas-chibi/c010_00/c010_00.sdp";
  for (const dir of [
    "tools",
    "packages/characters",
    "docs",
    "battle-royale/data",
    "battle-royale/public/portraits",
    "assets/nkas-chibi/c010_00",
  ])
    mkdirSync(join(root, dir), { recursive: true });
  const roster = join(root, "packages/characters/roster.json");
  writeFileSync(roster, '[{"id":"c000_00"}]');
  writeFileSync(join(root, "docs/characters.json"), "{}");
  copyFileSync(
    "tools/characters-import.py",
    join(root, "tools/characters-import.py"),
  );
  copyFileSync("public/characters/c010_00/c010_00.sdp", join(root, pack));
  copyFileSync(
    "public/characters/portraits/10.webp",
    join(root, "battle-royale/public/portraits/10.webp"),
  );
  writeFileSync(
    join(root, "battle-royale/data/catalog.json"),
    JSON.stringify([
      {
        id: "c010_00",
        name: "Test",
        rarity: "SR",
        portraitUrl: "/portraits/10.webp",
      },
    ]),
  );
  const run = (...args) =>
    execFileSync(
      "python3",
      ["tools/characters-import.py", root, "--update", ...args],
      { cwd: root },
    );
  run("--check");
  assert.equal(JSON.parse(readFileSync(roster)).length, 1);
  run();
  rmSync(join(root, pack));
  run();
  assert.deepEqual(
    JSON.parse(readFileSync(roster)).map((r) => r.id),
    ["c010_00", "c000_00"],
  );
});

test("NKAS updates download only missing packs and convert portraits", async (t) => {
  const root = mkdtempSync(join(tmpdir(), "chibi-nkas-"));
  const requests = [];
  const png = await sharp({
    create: {
      width: 256,
      height: 512,
      channels: 4,
      background: { r: 128, g: 64, b: 32, alpha: 1 },
    },
  }).png().toBuffer();
  const pack = readFileSync("public/characters/c010_00/c010_00.sdp");
  const server = createServer((req, res) => {
    requests.push(req.url);
    if (req.url === "/chibi/manifest.json") {
      res.setHeader("content-type", "application/json");
      res.end(
        JSON.stringify({
          version: "test",
          variants: {
            c000_00: { pack: "packs/c000_00.sdp" },
            c010_00: { pack: "packs/c010_00.sdp" },
            "EventScene_skip": { pack: "packs/skip.sdp" },
          },
        }),
      );
    } else if (req.url === "/chibi/characters.json") {
      res.setHeader("content-type", "application/json");
      res.end(JSON.stringify({ c000_00: "Existing", c010_00: "Test" }));
    } else if (req.url === "/chibi/packs/c010_00.sdp") res.end(pack);
    else if (req.url === "/chibi/characters/mi_c010_00_s.png") res.end(png);
    else {
      res.statusCode = 404;
      res.end();
    }
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => server.close());
  const { port } = server.address();
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const dir of ["tools", "packages/characters", "docs", "public/characters/portraits"])
    mkdirSync(join(root, dir), { recursive: true });
  const roster = join(root, "packages/characters/roster.json");
  writeFileSync(roster, '[{"id":"c000_00"}]');
  writeFileSync(join(root, "docs/characters.json"), "{}");
  copyFileSync(
    "tools/characters-import.py",
    join(root, "tools/characters-import.py"),
  );
  const runAsync = promisify(execFile);
  const run = async (...args) =>
    runAsync(
      "python3",
      [
        "tools/characters-import.py",
        `http://127.0.0.1:${port}/chibi`,
        "--update",
        ...args,
      ],
      { cwd: root },
    );
  await run("--check");
  assert.deepEqual(requests.filter((url) => url.includes("/packs/")), []);
  await run();
  const rows = JSON.parse(readFileSync(roster));
  assert.deepEqual(
    rows.map((r) => r.id).sort(),
    ["c000_00", "c010_00"],
  );
  const added = rows.find((r) => r.id === "c010_00");
  assert.equal(added.name, "Test");
  assert.match(added.portrait, /^\/characters\/portraits\/[0-9a-f]{64}\.webp$/);
  const portrait = readFileSync(
    join(root, "public/characters", added.portrait.replace("/characters/", "")),
  );
  assert.equal(portrait.subarray(0, 4).toString(), "RIFF");
  assert.equal(portrait.subarray(8, 12).toString(), "WEBP");
  const { width, height } = await sharp(portrait).metadata();
  assert.deepEqual([width, height], [256, 256]);
  assert.deepEqual(
    readFileSync(join(root, "public/characters/c010_00/c010_00.sdp")),
    pack,
  );
  assert.ok(JSON.parse(readFileSync(join(root, "docs/characters.json"))).c010_00);
  requests.length = 0;
  await run();
  assert.deepEqual(
    requests.filter((url) => !url.endsWith("manifest.json") && !url.endsWith("characters.json")),
    [],
  );
});
