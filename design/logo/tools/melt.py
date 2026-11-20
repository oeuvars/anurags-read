"""Melt a built mark into ink: the paper moth's look applied to our own geometry, not to a reference.

    python -I melt.py <base recipe.json> --out <recipe.json>

Reads the base recipe's `mark` and `melt` settings, renders its ink and accent layers on the 48 grid at 1200 px,
then bends the edges with smooth noise, adds drips, lets the ink bleed (blur, rough threshold) and traces each layer
with potrace. The two traces land in `trace/` beside the output recipe, in grid units, and the output recipe places
them as `trace` shapes so build_direction.py builds it like any other direction.

`after` holds shapes added unmelted on top of the traces, such as a crisp ribbon over the bled ink.

`melt`: seed, warp (how far edges wander, grid units), bleed (how much corners round, grid units), grain (edge
roughness, 0 to 0.3), and drips: [x, y, length, width, "ink" | "accent"] hanging down from (x, y).
"""
import argparse
import io
import json
import os
import re
import subprocess
import sys
import tempfile

import numpy as np
import pathops
import resvg_py
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.svgLib.path import parse_path
from PIL import Image
from scipy import ndimage as ndi

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_direction as BD  # noqa: E402

PX = 1200


def raster(path, grid):
    s = PX / grid
    svg = BD.B.svg(BD.B.d_of(path), (0, 0, grid, grid))
    png = bytes(resvg_py.svg_to_bytes(svg_string=svg, width=PX, background="#ffffff"))
    return np.asarray(Image.open(io.BytesIO(png)).convert("L"), dtype=np.float32) / 255 < 0.5, s


def drip(mask, s, x, y, length, width):
    """A run of ink hanging from (x, y): a column that swells into a drop at its foot."""
    yy, xx = np.mgrid[0:PX, 0:PX] / s
    col = (np.abs(xx - x) <= width / 2) & (yy >= y - width) & (yy <= y + length)
    bulb = (xx - x) ** 2 + (yy - y - length) ** 2 <= (width * 0.8) ** 2
    return mask | col | bulb


def melt(mask, s, rng, warp, bleed, grain):
    smooth = lambda sigma: ndi.gaussian_filter(rng.standard_normal((PX, PX)), sigma)
    dx, dy = smooth(PX / 16), smooth(PX / 16)
    dx, dy = dx / np.abs(dx).max() * warp * s, dy / np.abs(dy).max() * warp * s
    yy, xx = np.mgrid[0:PX, 0:PX].astype(np.float32)
    bent = ndi.map_coordinates(mask.astype(np.float32), [yy + dy, xx + dx], order=1, mode="constant")
    soft = ndi.gaussian_filter(bent, bleed * s)
    rough = smooth(PX / 150)
    return soft + grain * rough / np.abs(rough).max() > 0.5


def trace(mask, grid):
    with tempfile.TemporaryDirectory() as t:
        pbm, svg = os.path.join(t, "in.pbm"), os.path.join(t, "out.svg")
        Image.fromarray(np.where(mask, 0, 255).astype(np.uint8)).convert("1").save(pbm)
        subprocess.run(["potrace", pbm, "-s", "--flat", "-o", svg, "--turdsize", "40", "--opttolerance", "0.4"], check=True)
        src = open(svg).read()
    tx, ty, sx, sy = (float(v) for v in re.search(r'translate\(([-\d.]+),([-\d.]+)\)\s*scale\(([-\d.]+),([-\d.]+)\)', src).groups())
    k = grid / PX
    path = pathops.Path()
    path.fillType = pathops.FillType.EVEN_ODD
    for dd in re.findall(r'<path[^>]* d="([^"]+)"', src):
        parse_path(dd, TransformPen(path.getPen(), (sx * k, 0, 0, sy * k, tx * k, ty * k)))
    path = pathops.simplify(path)
    pen = SVGPathPen(None, ntos=lambda v: f"{v:.2f}".rstrip("0").rstrip("."))
    path.draw(pen)
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {grid} {grid}"><path d="{pen.getCommands()}"/></svg>\n'


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("base")
    ap.add_argument("--out", required=True)
    ap.add_argument("--fonts", default=os.path.expanduser("~/.cache/make-logo/fonts"))
    a = ap.parse_args()
    base = json.load(open(a.base))
    BD.B.RECIPE_DIR = os.path.dirname(os.path.abspath(a.base))
    grid, m = base.get("grid", 48), base["melt"]
    ink, accent = BD.layer(pathops.Path(), pathops.Path(), base["mark"], grid, os.path.abspath(a.fonts))
    rng = np.random.default_rng(m.get("seed", 1))
    layers = {}
    for name, path in (("ink", ink), ("accent", accent)):
        mask, s = raster(path, grid)
        for x, y, length, width, layer in m.get("drips", []):
            if layer == name:
                mask = drip(mask, s, x, y, length, width)
        layers[name] = melt(mask, s, rng, m.get("warp", 0.8), m.get("bleed", 0.3), m.get("grain", 0.12))
    out_dir = os.path.dirname(os.path.abspath(a.out))
    stem = os.path.splitext(os.path.basename(a.out))[0]
    os.makedirs(os.path.join(out_dir, "..", "trace"), exist_ok=True)
    marks = []
    for name, mask in layers.items():
        if not mask.any():
            continue
        rel = f"../trace/{stem}-{name}.svg"
        open(os.path.join(out_dir, rel), "w").write(trace(mask, grid))
        marks.append({"shape": "trace", "file": rel, "x": 0, "y": 0, "size": grid, **({"colour": "accent"} if name == "accent" else {})})
    recipe = {k: v for k, v in base.items() if k not in ("mark", "melt", "after")}
    recipe["mark"] = marks + base.get("after", [])
    json.dump(recipe, open(a.out, "w"), indent=1, ensure_ascii=False)
    print(f"melted {base['title']} into {len(marks)} layers: {a.out}")


if __name__ == "__main__":
    main()
