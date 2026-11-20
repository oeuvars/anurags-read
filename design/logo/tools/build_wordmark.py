"""Build a make-logo direction whose wordmark carries a drawn detail.

    python -I build_wordmark.py <recipe.json> --out <dir> [--layout]

Runs make-logo's build_logo.build for the mark (the favicon), then sets the wordmark itself so `detail` shapes can
cut it or add to it. Detail units are cap units: cap height = 100, baseline at y = 0, y down (cap top is y = -100).
`space_after` adds cap units after a glyph index, to make room for a
detail. `drop` lists shaped glyph indices to leave out (the apostrophe a ribbon replaces). `colour` on a detail shape is "ink"
or "accent"; `knockout` makes it an accent tag with the letters under it cut out. Writes the single-colour wordmark.svg and lockup.svg the book and package read, the two-colour
wordmark-duo.svg, and lockup-stacked.svg with the mark above the wordmark. `--layout` prints each glyph's ink box in
cap units and stops, so detail coordinates can be placed against real letters.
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


def union_bounds(*paths):
    bs = [p.bounds for p in paths if p.bounds != (0, 0, 0, 0)]
    return min(b[0] for b in bs), min(b[1] for b in bs), max(b[2] for b in bs), max(b[3] for b in bs)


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
    drop = set(spec.get("drop", []))
    ink = pathops.Path()
    for i, (_, _, p, _) in enumerate(gl):
        if i not in drop:
            ink = pathops.op(ink, p, pathops.PathOp.UNION)
    accent = pathops.Path()
    for s in spec.get("detail", []):
        piece = B.shape_path(s, 0, fonts_dir)
        op = s.get("op", "add")
        if op == "cut":
            ink = pathops.op(ink, piece, pathops.PathOp.DIFFERENCE)
            accent = pathops.op(accent, piece, pathops.PathOp.DIFFERENCE)
        elif s.get("knockout"):
            # A solid accent shape with the letters it covers knocked out of it, reversed type on a tag.
            accent = pathops.op(accent, pathops.op(piece, ink, pathops.PathOp.DIFFERENCE), pathops.PathOp.UNION)
            ink = pathops.op(ink, piece, pathops.PathOp.DIFFERENCE)
        elif s.get("colour") == "accent":
            ink = pathops.op(ink, piece, pathops.PathOp.DIFFERENCE)
            accent = pathops.op(accent, piece, pathops.PathOp.UNION)
        else:
            accent = pathops.op(accent, piece, pathops.PathOp.DIFFERENCE)
            ink = pathops.op(ink, piece, pathops.PathOp.UNION)
    ink, accent = pathops.simplify(ink), pathops.simplify(accent)
    whole = pathops.simplify(pathops.op(ink, accent, pathops.PathOp.UNION))
    pal = spec["palette"]
    box = union_bounds(ink, accent)
    one = B.svg(B.d_of(whole), box)
    for name in ("wordmark.svg", "lockup.svg"):
        open(os.path.join(a.out, name), "w").write(one)
    open(os.path.join(a.out, "wordmark-duo.svg"), "w").write(svg_multi([(ink, pal["ink"]), (accent, pal["accent"])], box))
    # Stacked: the favicon mark centred above the wordmark, 2.2 cap heights tall, one cap height clear.
    mark = B.build_mark(spec, fonts_dir)
    mx0, my0, mx1, my1 = mark.bounds
    ss = 220 / (my1 - my0)
    m = (ss, 0, 0, ss, (box[0] + box[2]) / 2 - (mx0 + mx1) / 2 * ss, box[1] - 100 - my1 * ss)
    stack = pathops.Path()
    mark.draw(TransformPen(stack.getPen(), m))
    stack = pathops.simplify(pathops.op(stack, whole, pathops.PathOp.UNION))
    open(os.path.join(a.out, "lockup-stacked.svg"), "w").write(B.svg(B.d_of(stack), stack.bounds))
    info = json.load(open(os.path.join(a.out, "build.json")))
    info["wordmark"]["detail"] = len(spec.get("detail", []))
    json.dump(info, open(os.path.join(a.out, "build.json"), "w"), indent=1)
    print(f"wordmark {box[2] - box[0]:.0f} x {box[3] - box[1]:.0f} cap units, accent {'yes' if accent.bounds != (0, 0, 0, 0) else 'no'}")


if __name__ == "__main__":
    main()
