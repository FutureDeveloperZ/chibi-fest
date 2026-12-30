"""Draw the built plan: collision over the top render, with metre grid. Run after build.sh."""
import json
import numpy as np
from PIL import Image, ImageDraw

masks = np.load(".cache/survival/masks.npz")
render = np.asarray(Image.open(".cache/survival/top.png").convert("RGB")).astype(float)
data = json.load(open("packages/simulation/survival-map.json"))


def layer(name):
    return np.kron(masks[name], np.ones((2, 2)))[..., None].astype(bool)


free, solid, land = layer("free"), layer("solid"), layer("land")
out = np.where(free, render * 0.65 + np.array([0, 54, 36]), render)
out = np.where(land & solid, render * 0.4 + np.array([153, 24, 24]), out)
out = np.where(land & ~solid & ~free, render * 0.4 + np.array([153, 114, 0]), out)
plan = Image.fromarray(out.clip(0, 255).astype("uint8"))
draw = ImageDraw.Draw(plan)
scale = plan.width / (data["width"] * data["cell"])
for metres in range(-180, 240, 20):
    x, y = (metres - data["x"]) * scale, (metres - data["z"]) * scale
    draw.line([x, 0, x, plan.height], fill=(110, 125, 140))
    draw.line([0, y, plan.width, y], fill=(110, 125, 140))
    draw.text((x + 3, 3), str(metres), fill="white")
    draw.text((3, y + 3), str(metres), fill="white")
x, y = ((data["spawn"][i] - data[k]) * scale for i, k in enumerate("xz"))
draw.ellipse([x - 12, y - 12, x + 12, y + 12], outline="cyan", width=5)
plan.save("docs/maps/mega-city/built-plan.webp", quality=82)
