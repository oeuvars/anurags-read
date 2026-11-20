"""Write the six direction recipes into directions/. Wordmark details are in cap units (see build_direction.py);
marks are on a 48 grid, converted from the same cap-unit drawings so the favicon repeats the wordmark's move.

    python -I tools/recipes.py
"""
import json
import os
import sys

sys.path.insert(0, os.path.expanduser("~/.claude/skills/make-logo/scripts"))
import fonts as F  # noqa: E402
from fontTools.pens.boundsPen import BoundsPen  # noqa: E402

FONTS = os.path.expanduser("~/.cache/make-logo/fonts")
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PALETTE = {"ink": "#161413", "paper": "#fdfbfb", "accent": "#e31e0d", "neutral": "#8a8482", "tint": "#efeceb"}


def box(font, weight, text):
    """Ink box of `text` in cap units, origin at its pen start, y down."""
    t = F.set_text(F.load(F.fetch(font, FONTS), weight), text)
    bp = BoundsPen(None)
    t["pen"].replay(bp)
    x0, y0, x1, y1 = bp.bounds
    s = 100 / t["cap"]
    return x0 * s, -y1 * s, x1 * s, -y0 * s


def ribbon(x0, x1, y0, y1, notch):
    return [[x0, y0], [x1, y0], [x1, y1], [(x0 + x1) / 2, y1 - notch], [x0, y1]]


def to_grid(points, ox, oy, s):
    return [[round(ox + x * s, 2), round(oy + y * s, 2)] for x, y in points]


def glyph(text, font, weight, ox, oy, s, op="add"):
    return {"op": op, "shape": "glyph", "text": text, "font": font, "weight": weight,
            "x": round(ox, 2), "y": round(oy, 2), "cap": round(100 * s, 2)}


def centred(font, weight, text, extra_box, grid=48, fill=40):
    """Scale and origin that fit the glyph plus extra cap-unit box in a `fill` square centred on the grid."""
    gx0, gy0, gx1, gy1 = box(font, weight, text)
    ex0, ey0, ex1, ey1 = extra_box
    x0, y0, x1, y1 = min(gx0, ex0), min(gy0, ey0), max(gx1, ex1), max(gy1, ey1)
    s = fill / max(x1 - x0, y1 - y0)
    return grid / 2 - (x0 + x1) / 2 * s, grid / 2 - (y0 + y1) / 2 * s, s


def directions():
    out = []

    # 1. The apostrophe is a ribbon: the place you stopped, between whose and what.
    f, w = "Inter Tight", 800
    rib = ribbon(470, 492, -100, -38, 11)
    a = box(f, w, "A")
    mrib = ribbon(a[2] + 10, a[2] + 32, -100, -38, 11)
    ox, oy, s = centred(f, w, "A", (a[2] + 10, -100, a[2] + 32, 0))
    out.append({
        "name": "Anurag's Read", "title": "Ribbon apostrophe",
        "idea": "The apostrophe is a red bookmark ribbon hung from the cap line.",
        "move": "a quirk wordmark that swaps one glyph for a drawn part",
        "grid": 48,
        "mark": [glyph("A", f, w, ox, oy, s), {"shape": "polygon", "points": to_grid(mrib, ox, oy, s)}],
        "wordmark": {"text": "Anurag’s Read", "font": f, "weight": w, "tracking": -20},
        "drop": [6],
        "detail": [{"shape": "polygon", "points": rib, "colour": "accent"}],
    })

    # 2. Dog-ear: Read is reversed out of a red page whose top corner is folded down.
    f, w = "Fraunces", 800
    out.append({
        "name": "Anurag's Read", "title": "Dog-ear",
        "idea": "Read sits on a page with its corner folded over, the oldest way to mark a place.",
        "move": "a serif wordmark with one word set on a cut tag",
        "grid": 48,
        "mark": [
            {"shape": "polygon", "points": [[4, 4], [31, 4], [44, 17], [44, 44], [4, 44]]},
            {"op": "cut", "shape": "polygon", "points": [[29, 2], [29, 19], [46, 19]]},
            {"shape": "polygon", "points": [[31, 6.5], [31, 17], [41.5, 17]]},
            glyph("R", f, w, 8, 40.5, 0.235, op="cut"),
        ],
        "wordmark": {"text": "Anurag’s Read", "font": f, "weight": w, "tracking": 0},
        "detail": [
            {"shape": "polygon", "points": [[676, -128], [1072, -128], [1106, -94], [1106, 22], [676, 22]], "colour": "accent", "knockout": True},
            {"op": "cut", "shape": "polygon", "points": [[1067, -133], [1067, -89], [1111, -89]]},
            {"shape": "polygon", "points": [[1072, -123], [1072, -94], [1101, -94]], "colour": "accent"},
        ],
    })

    # 3. Tail: the d's stem runs on below the baseline as a ribbon hanging out of the book.
    f, w = "Young Serif", 400
    tail = ribbon(952, 971.3, -1, 54, 10)
    d = box(f, w, "d")
    dx = d[2] - 980.5  # the d's right edge in the wordmark, moved to the lone glyph's origin
    # The favicon's tail is shorter so the d itself stays large enough to keep its counter open at 16 px.
    mtail = ribbon(952 + dx, 971.3 + dx, -1, 30, 8)
    ox, oy, s = centred(f, w, "d", (952 + dx, -1, 971.3 + dx, 30), fill=44)
    out.append({
        "name": "Anurag's Read", "title": "Hanging tail",
        "idea": "The d's stem keeps going below the line as a red ribbon left in the book.",
        "move": "an editorial wordmark with one stroke extended past the line",
        "grid": 48,
        "mark": [glyph("d", f, w, ox, oy, s), {"shape": "polygon", "points": to_grid(mtail, ox, oy, s)}],
        "wordmark": {"text": "Anurag’s Read", "font": f, "weight": w, "tracking": 0},
        "detail": [{"shape": "polygon", "points": tail, "colour": "accent"}],
    })

    # 4. Laid ribbon: a rule under Read that drops at its end like a ribbon over a book's edge.
    f, w = "Bricolage Grotesque", 800
    rule = [[603.6, 16], [924.1, 16], [924.1, 70], [911.05, 58], [898, 70], [898, 30], [603.6, 30]]
    r = box(f, w, "R")
    rx = r[0] - 603.6
    rw = r[2] - r[0]
    mrule = [[r[0], 16], [r[2], 16], [r[2], 70], [r[2] - 13.05, 58], [r[2] - 26.1, 70], [r[2] - 26.1, 30], [r[0], 30]]
    ox, oy, s = centred(f, w, "R", (r[0], 16, r[2], 70))
    out.append({
        "name": "Anurag's Read", "title": "Laid ribbon",
        "idea": "A ribbon lies under Read and falls off its end, as it does over a closed book.",
        "move": "a grotesk wordmark carried by one rule",
        "grid": 48,
        "mark": [glyph("R", f, w, ox, oy, s), {"shape": "polygon", "points": to_grid(mrule, ox, oy, s)}],
        "wordmark": {"text": "Anurag’s Read", "font": f, "weight": w, "tracking": -20},
        "detail": [{"shape": "polygon", "points": rule, "colour": "accent"}],
    })

    # 5. Ribbon leg: the R of READ drops its leg and a ribbon hangs from the bowl in its place.
    f, w = "Unbounded", 700
    leg = [[957.6, -36], [1036, -36], [1036, 2], [957.6, 2]]
    rib = ribbon(984, 1013, -40, 18, 12)
    lean = {"rotate": -20, "about": [998.5, -40]}  # leans like the leg it replaces, so the letter stays an R
    r = box(f, w, "R")
    dx = r[0] - 929.4
    ox, oy, s = centred(f, w, "R", (r[0], -100, 1045 + dx, 20))
    out.append({
        "name": "Anurag's Read", "title": "Ribbon leg",
        "idea": "The R of READ loses its leg; a ribbon hangs from the bowl where it was.",
        "move": "a capital wordmark with one stroke swapped for an object",
        "grid": 48,
        "mark": [glyph("R", f, w, ox, oy, s),
                 {"op": "cut", "shape": "polygon", "points": to_grid([[x + dx, y] for x, y in leg], ox, oy, s)},
                 {"shape": "polygon", "points": to_grid([[x + dx, y] for x, y in rib], ox, oy, s),
                  "rotate": -20, "about": to_grid([[998.5 + dx, -40]], ox, oy, s)[0]}],
        "wordmark": {"text": "ANURAG’S READ", "font": f, "weight": w, "tracking": 0},
        "space_after": {"9": 22},
        "detail": [{"op": "cut", "shape": "polygon", "points": leg},
                   {"shape": "polygon", "points": rib, "colour": "accent", **lean}],
    })

    # 6. Caret: a block cursor after "read" with a notched foot, the resume point.
    f, w = "IBM Plex Mono", 600
    caret = ribbon(1124, 1196, -106, 30, 18)
    a = box(f, w, "a")
    # The favicon repeats the wordmark's ending, an a with the caret after it, so its outline isn't a plain
    # reversed-out block.
    a7 = box(f, 700, "a")
    gap, cw = 12, 46
    mcaret = ribbon(a7[2] + gap, a7[2] + gap + cw, -106, 30, 16)
    ox, oy, s = centred(f, 700, "a", (a7[2] + gap, -106, a7[2] + gap + cw, 30), fill=44)
    out.append({
        "name": "Anurag's Read", "title": "Resume caret",
        "idea": "A block cursor after the name, notched like a bookmark: where you left off.",
        "move": "a monospaced wordmark closed by one solid block",
        "grid": 48,
        "mark": [glyph("a", f, 700, ox, oy, s), {"shape": "polygon", "points": to_grid(mcaret, ox, oy, s)}],
        "wordmark": {"text": "anurag’s read", "font": f, "weight": w, "tracking": 0},
        "detail": [{"shape": "polygon", "points": caret, "colour": "accent"}],
    })
    return out


def main():
    os.makedirs(os.path.join(HERE, "directions"), exist_ok=True)
    for i, d in enumerate(directions(), 1):
        d["palette"] = PALETTE
        d["lockup"] = {"wordmark_only": True}
        json.dump(d, open(os.path.join(HERE, "directions", f"{i}.json"), "w"), indent=1, ensure_ascii=False)
        print(i, d["title"])


if __name__ == "__main__":
    main()
