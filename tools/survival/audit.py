"""Check the walkable mask: one connected space, no dead ends, wide passes.

python3 tools/survival/audit.py  (needs numpy and scipy, runs in seconds)

A dead end is a pocket that one body-blocking disk can cut off from the city while its far
end is more than `REACH` metres past that disk: a player kited into it has no second way out.
"""

import json
import os
import sys
from multiprocessing import get_context

import numpy as np
from scipy.ndimage import label

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "../.."))
OUT = os.path.join(ROOT, ".cache/survival")
STEP = 4  # audit cells per mask cell (2 m)
PLUG = 4.0  # a boss and its escorts fill this radius
REACH = 14.0

core = np.load(os.path.join(OUT, "masks.npz"))["core"]
data = json.load(open(os.path.join(ROOT, "packages/simulation/survival-map.json")))
h, w = (n // STEP * STEP for n in core.shape)
grid = core[:h, :w].reshape(h // STEP, STEP, w // STEP, STEP).max((1, 3))
size = STEP * data["cell"]


CROSS = np.array([[0, 1, 0], [1, 1, 1], [0, 1, 0]])
yy, xx = np.mgrid[: grid.shape[0], : grid.shape[1]]


def probe(cell):
    """Depth of the pocket behind a plug at this cell, or None."""
    cy, cx = cell
    r = int(PLUG / size) + 3
    y0, x0 = max(cy - r, 0), max(cx - r, 0)
    near = grid[y0 : cy + r + 1, x0 : cx + r + 1]
    ny, nx = np.mgrid[y0 : y0 + near.shape[0], x0 : x0 + near.shape[1]]
    ring = near & (np.hypot(ny - cy, nx - cx) * size > PLUG)
    # A plug that leaves one open arc cannot separate anything.
    if label(ring, CROSS)[1] < 2:
        return None
    far = np.hypot(yy - cy, xx - cx) * size
    ids, n = label(grid & (far > PLUG), CROSS)
    if n < 2:
        return None
    main = 1 + int(np.argmax(np.bincount(ids.ravel())[1:]))
    rest = far[(ids > 0) & (ids != main)]
    depth = float(rest.max() - PLUG) if len(rest) else 0
    if depth <= REACH:
        return None
    x, z = data["x"] + (cx + 0.5) * size, data["z"] + (cy + 0.5) * size
    return round(depth, 1), round(float(x), 1), round(float(z), 1)


components = label(grid, CROSS)[1]
with get_context("fork").Pool(min(6, os.cpu_count() or 1)) as pool:
    found = pool.map(probe, list(zip(*np.nonzero(grid))), chunksize=200)
ends = sorted((e for e in found if e), reverse=True)
worst = []
for end in ends:
    if all(np.hypot(end[1] - e[1], end[2] - e[2]) > 12 for e in worst):
        worst.append(end)
report = {
    "components": components,
    "walkable_m2": int(np.load(os.path.join(OUT, "masks.npz"))["free"].sum() * data["cell"] ** 2),
    "dead_end_plugs": len(ends),
    "worst": [dict(depth_m=d, x=x, z=z) for d, x, z in worst],
}
print(json.dumps(report, indent=2))
with open(os.path.join(OUT, "audit.json"), "w") as f:
    json.dump(report, f, indent=2)
if components != 1 or ends:
    sys.exit("Map audit failed")
