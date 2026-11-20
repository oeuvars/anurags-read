"""Build a make-logo direction in two colours: ink and one accent.

    python -I build_direction.py <recipe.json> --out <dir> [--layout]

Runs make-logo's build_logo.build first (build.json, mark-grid.svg), then rewrites the mark, wordmark and lockups so
any recipe shape can carry `colour: accent`. Mark shapes are on the recipe's grid. The wordmark is set in cap units
(cap height 100, baseline at y = 0, y down) so `detail` shapes can cut it or add to it; `space_after` adds cap units
after a glyph index, and `drop` leaves glyph indices out. `knockout` makes a shape an accent tag with the letters under
it cut out. `lockup.wordmark_only` makes the lockup the wordmark alone.

Each of mark, wordmark, lockup and lockup-stacked is written twice: `<name>.svg` as one path in one colour (what the
book, the checks and the package read) and `<name>-duo.svg` with an ink and an accent path. `--layout` prints each
glyph's ink box in cap units and stops, so details can be placed against real letters.
"""
import argparse
import json
import os
import sys

SKILL = os.path.expanduser("~/.claude/skills/make-logo/scripts")
sys.path.insert(0, SKILL)

import pathops  # noqa: E402
import uharfbuzz as hb  # noqa: E402
import io  # noqa: E402
from fontTools.pens.recordingPen import DecomposingRecordingPen  # noqa: E402
from fontTools.pens.recordingPen import DecomposingRecordingPen  # noqa: E402
from fontTools.pens.transformPen import TransformPen  # noqa: E402
from fontTools.pens.boundsPen import BoundsPen  # noqa: E402

import build_logo as B  # noqa: E402
import fonts as F  # noqa: E402


def glyphs(spec: dict, fonts_dir: str):
    """Shaped glyphs of the wordmark as (char index, glyph name, pathops path in cap units, ink box)."""
    wm = spec["wordmark"]
    font = F.load(F.fetch(wm["font"], fonts_dir), wm.get("weight", 500))
    buf = io.BytesIO()
    font.save(buf)
    hfont = hb.Font(hb.Face(hb.Blob(buf.getvalue())))
    upem = font["head"].unitsPerEm
    hfont.scale = (upem, upem)
    b = hb.Buffer()
    b.add_str(wm["text"])
    b.guess_segment_properties()
    hb.shape(hfont, b, {"kern": True, "liga": True})
    gs, order = font.getGlyphSet(), font.getGlyphOrder()
    cap = getattr(font["OS/2"], "sCapHeight", 0) or upem * 0.7
    sc = 100 / cap
    track = wm.get("tracking", 0) * upem / 1000
    room = {int(k): v / sc for k, v in spec.get("space_after", {}).items()}
    x, out = 0.0, []
    for k, (info, pos) in enumerate(zip(b.glyph_infos, b.glyph_positions)):
        x += room.get(k - 1, 0)
        name = order[info.codepoint]
        rec = DecomposingRecordingPen(gs)
        gs[name].draw(rec)
        p = pathops.Path()
        rec.replay(TransformPen(p.getPen(), (sc, 0, 0, -sc, (x + pos.x_offset) * sc, -pos.y_offset * sc)))
        out.append((info.cluster, name, p, p.bounds))
        x += pos.x_advance + (track if k < len(b.glyph_infos) - 1 else 0)
    return out


def svg_multi(parts, box, pad=0.0) -> str:
    x0, y0, x1, y1 = box
    w, h = x1 - x0 + 2 * pad, y1 - y0 + 2 * pad
    body = "".join(f'<path fill="{fill}" d="{B.d_of(p)}"/>' for p, fill in parts if p.bounds != (0, 0, 0, 0))
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{x0 - pad:.2f} {y0 - pad:.2f} {w:.2f} {h:.2f}" '
            f'width="{w:.2f}" height="{h:.2f}">{body}</svg>\n')


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("recipe")
    ap.add_argument("--out")
    ap.add_argument("--fonts", default=os.path.expanduser("~/.cache/make-logo/fonts"))
    ap.add_argument("--layout", action="store_true")
    a = ap.parse_args()
    spec = json.load(open(a.recipe))
    B.RECIPE_DIR = os.path.dirname(os.path.abspath(a.recipe))
    fonts_dir = os.path.abspath(a.fonts)
    gl = glyphs(spec, fonts_dir)
    if a.layout:
        text = spec["wordmark"]["text"]
        for i, (c, name, _, (x0, y0, x1, y1)) in enumerate(gl):
            print(f"{i:2d} {text[c]!r:5} {name:14} x {x0:7.1f} {x1:7.1f}   y {y0:7.1f} {y1:7.1f}")
        return
    B.build(spec, a.out, fonts_dir)
    pal = spec["palette"]
    drop = set(spec.get("drop", []))
    words = pathops.Path()
    for i, (_, _, p, _) in enumerate(gl):
        if i not in drop:
            words = pathops.op(words, p, pathops.PathOp.UNION)
    wink, wacc = layer(words, pathops.Path(), spec.get("detail", []), 0, fonts_dir)
    mink, macc = layer(pathops.Path(), pathops.Path(), spec["mark"], spec.get("grid", 48), fonts_dir)

    def write(name, ink, accent):
        whole = pathops.simplify(pathops.op(ink, accent, pathops.PathOp.UNION))
        box = whole.bounds
        open(os.path.join(a.out, f"{name}.svg"), "w").write(B.svg(B.d_of(whole), box))
        open(os.path.join(a.out, f"{name}-duo.svg"), "w").write(svg_multi([(ink, pal["ink"]), (accent, pal["accent"])], box))
        return box

    write("mark", mink, macc)
    wbox = write("wordmark", wink, wacc)
    mx0, my0, mx1, my1 = pathops.op(mink, macc, pathops.PathOp.UNION).bounds
    lk = spec.get("lockup", {})
    if lk.get("wordmark_only"):
        write("lockup", wink, wacc)
    else:
        # Horizontal: the mark `mark_scale` cap heights tall, its middle on the cap height's middle, `gap` caps clear.
        sc = lk.get("mark_scale", 1.6) * 100 / (my1 - my0)
        m = (sc, 0, 0, sc, wbox[0] - lk.get("gap", 0.7) * 100 - mx1 * sc, -50 - (my0 + my1) / 2 * sc)
        write("lockup", moved(mink, m, wink), moved(macc, m, wacc))
    # Stacked: the mark centred above the wordmark, 2.2 cap heights tall, one cap height clear.
    ss = 220 / (my1 - my0)
    m = (ss, 0, 0, ss, (wbox[0] + wbox[2]) / 2 - (mx0 + mx1) / 2 * ss, wbox[1] - 100 - my1 * ss)
    write("lockup-stacked", moved(mink, m, wink), moved(macc, m, wacc))
    info = json.load(open(os.path.join(a.out, "build.json")))
    info["wordmark"]["detail"] = len(spec.get("detail", []))
    json.dump(info, open(os.path.join(a.out, "build.json"), "w"), indent=1)
    print(f"built {spec['title']}: accent in mark {'yes' if macc.bounds != (0, 0, 0, 0) else 'no'}, "
          f"in wordmark {'yes' if wacc.bounds != (0, 0, 0, 0) else 'no'}")


def layer(ink, accent, shapes, grid, fonts_dir):
    """Apply recipe shapes in order to an ink and an accent path. An add with `colour: accent` goes to the accent and
    clears the ink under it; a plain add does the reverse; a cut clears both; `knockout` adds an accent tag with the
    ink under it cut out of the tag. `repeat` works as in build_logo."""
    for s in shapes:
        rep = s.get("repeat")
        copies = [(1, 0, 0, 1, 0, 0)]
        if rep:
            cx, cy = rep.get("about", (grid / 2, grid / 2))
            copies = [B.rot(rep.get("rotate", 360 / rep["count"]) * i, cx, cy) for i in range(rep["count"])]
            if "step" in rep:
                copies = [(1, 0, 0, 1, rep["step"][0] * i, rep["step"][1] * i) for i in range(rep["count"])]
        piece = pathops.Path()
        for m in copies:
            piece = pathops.op(piece, B.shape_path(s, grid, fonts_dir, m), pathops.PathOp.UNION)
        D, U = pathops.PathOp.DIFFERENCE, pathops.PathOp.UNION
        if s.get("op", "add") == "cut":
            ink, accent = pathops.op(ink, piece, D), pathops.op(accent, piece, D)
        elif s.get("knockout"):
            accent = pathops.op(accent, pathops.op(piece, ink, D), U)
            ink = pathops.op(ink, piece, D)
        elif s.get("colour") == "accent":
            ink, accent = pathops.op(ink, piece, D), pathops.op(accent, piece, U)
        else:
            ink, accent = pathops.op(ink, piece, U), pathops.op(accent, piece, D)
    return pathops.simplify(ink), pathops.simplify(accent)


def moved(path, m, plus):
    out = pathops.Path()
    path.draw(TransformPen(out.getPen(), m))
    return pathops.simplify(pathops.op(out, plus, pathops.PathOp.UNION))

if __name__ == "__main__":
    main()
