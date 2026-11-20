"""Write the creature and object directions into creatures/directions/. Marks are on a 48 grid, y down; arc angles run
clockwise from 3 o'clock, so 270 is the top.

    python -I tools/creatures.py
"""
import json
import math
import os

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PALETTE = {"ink": "#161413", "paper": "#fdfbfb", "accent": "#e31e0d", "neutral": "#8a8482", "tint": "#efeceb"}


def bar(a, b, w):
    """A straight stroke `w` wide from point a to point b, square ends."""
    dx, dy = b[0] - a[0], b[1] - a[1]
    n = math.hypot(dx, dy)
    ox, oy = -dy / n * w / 2, dx / n * w / 2
    return {"shape": "polygon", "points": [[round(a[0] + ox, 2), round(a[1] + oy, 2)], [round(b[0] + ox, 2), round(b[1] + oy, 2)],
                                           [round(b[0] - ox, 2), round(b[1] - oy, 2)], [round(a[0] - ox, 2), round(a[1] - oy, 2)]]}


def on_arc(cx, cy, r, deg):
    a = math.radians(deg)
    return round(cx + r * math.cos(a), 2), round(cy + r * math.sin(a), 2)


def directions():
    out = []

    # 1. Bookworm: an S-curved worm in segments, head up in red, inching along a line of text.
    # The second hump's centre sits so both humps meet as one 7-unit band at x 21..28.
    cuts = [{"op": "cut", "shape": "polygon", "points": [list(on_arc(cx, 30, 4, d - 2)), list(on_arc(cx, 30, 13, d - 2)),
                                                          list(on_arc(cx, 30, 13, d + 2)), list(on_arc(cx, 30, 4, d + 2))]}
            for cx, d in ((16, 225), (16, 270), (16, 315), (33, 45), (33, 90), (33, 135))]
    out.append({
        "title": "Bookworm", "idea": "A bookworm inching along a line of text: it reads everything so you don't have to.",
        "mark": [
            {"shape": "arc", "cx": 16, "cy": 30, "r": 12, "width": 7, "start": 180, "end": 360},
            {"shape": "arc", "cx": 33, "cy": 30, "r": 12, "width": 7, "start": 0, "end": 180},
            {"shape": "circle", "cx": 7.5, "cy": 30, "r": 3.5},
            *cuts,
            {"shape": "circle", "cx": 41.5, "cy": 24, "r": 6.5, "colour": "accent"},
            {"op": "cut", "shape": "circle", "cx": 43.5, "cy": 22.5, "r": 2.2},
        ],
        "wordmark": {"text": "Anurag’s Read", "font": "Bricolage Grotesque", "weight": 700, "tracking": -20},
    })

    # 2. Magpie: perched, long tail down, a red bead in its beak. It keeps only the shiny ones.
    out.append({
        "title": "Magpie", "idea": "A magpie with one red bead in its beak: it keeps only the shiny ones.",
        "mark": [
            {"shape": "circle", "cx": 20, "cy": 25, "r": 11},
            {"shape": "circle", "cx": 30, "cy": 15, "r": 7},
            {"shape": "polygon", "points": [[35, 11.5], [44, 15.5], [35, 19]]},
            {"shape": "polygon", "points": [[11, 29], [18, 34.5], [6, 47], [1, 43]]},
            {"op": "cut", "shape": "circle", "cx": 31.2, "cy": 13.8, "r": 2.6},
            {"shape": "circle", "cx": 44.5, "cy": 15.5, "r": 3, "colour": "accent"},
            {"shape": "rect", "x": 20, "y": 35, "w": 4, "h": 6},
            {"shape": "rect", "x": 15, "y": 40.5, "w": 20, "h": 4},
        ],
        "wordmark": {"text": "Anurag’s Read", "font": "Fraunces", "weight": 700, "tracking": 0},
    })

    # 3. Owl: a square block with its ears cut out, two ring eyes, a red beak. Reads at night.
    out.append({
        "title": "Square owl", "idea": "An owl cut from one square block, up late reading.",
        "mark": [
            {"shape": "rect", "x": 4, "y": 6, "w": 40, "h": 38},
            {"op": "cut", "shape": "polygon", "points": [[16, 6], [32, 6], [24, 14]]},
            {"op": "cut", "shape": "circle", "cx": 15, "cy": 22, "r": 7},
            {"op": "cut", "shape": "circle", "cx": 33, "cy": 22, "r": 7},
            {"shape": "circle", "cx": 15, "cy": 22, "r": 2.5},
            {"shape": "circle", "cx": 33, "cy": 22, "r": 2.5},
            {"shape": "polygon", "points": [[21, 30], [27, 30], [24, 36]], "colour": "accent"},
            {"op": "cut", "shape": "rect", "x": 4, "y": 40, "w": 10, "h": 4},
            {"op": "cut", "shape": "rect", "x": 34, "y": 40, "w": 10, "h": 4},
            {"op": "cut", "shape": "rect", "x": 22.5, "y": 40, "w": 3, "h": 4},
        ],
        "wordmark": {"text": "Anurag’s Read", "font": "Inter Tight", "weight": 700, "tracking": -20},
    })

    # 4. Moth (traced): its body becomes a red bookmark ribbon that runs on below the wings.
    out.append({
        "title": "Paper moth", "idea": "A moth, the kind that eats paper, whose body is a bookmark ribbon.",
        "traced_from": "arena 37810233",
        "mark": [
            {"shape": "trace", "file": "../trace/moth.svg", "x": 0, "y": 0, "size": 48},
            {"op": "cut", "shape": "rect", "x": 20.5, "y": 17, "w": 7, "h": 31},
            {"shape": "polygon", "points": [[21.5, 16], [26.5, 16], [26.5, 47], [24, 43.5], [21.5, 47]], "colour": "accent"},
        ],
        "wordmark": {"text": "Anurag’s Read", "font": "Young Serif", "weight": 400, "tracking": 0},
    })

    # 5. Snail: a two-centre spiral shell on a long foot. Long reads, taken slowly.
    # Gaps and strokes are both 5.5 units so neither closes at 16 px.
    shell = [
        {"shape": "arc", "cx": 17, "cy": 22, "r": 16, "width": 5.5, "start": 125, "end": 360},
        {"shape": "arc", "cx": 22.5, "cy": 22, "r": 10.5, "width": 5.5, "start": 0, "end": 180},
        {"shape": "circle", "cx": 14.75, "cy": 22, "r": 2.75},
    ]
    out.append({
        "title": "Snail", "idea": "A snail with a spiral shell: long reads, taken slowly.",
        "mark": shell + [
            {"shape": "rect", "x": 1, "y": 32.5, "w": 46, "h": 7, "r": 3.5},
            bar((38, 37), (41.5, 25), 6),
            {"shape": "circle", "cx": 41.5, "cy": 24, "r": 3.5},
            bar((40.5, 23), (37, 10), 3),
            bar((42.5, 23), (45.5, 10), 3),
            {"shape": "circle", "cx": 37, "cy": 9.5, "r": 2.8, "colour": "accent"},
            {"shape": "circle", "cx": 45.2, "cy": 9.5, "r": 2.8, "colour": "accent"},
        ],
        "wordmark": {"text": "Anurag’s Read", "font": "Space Grotesk", "weight": 600, "tracking": -20},
    })

    # 6. Reading lamp: a desk lamp with a domed shade bent over a red page.
    out.append({
        "title": "Reading lamp", "idea": "A desk lamp bent over the page: the light you read by.",
        "mark": [
            {"shape": "rect", "x": 3, "y": 41, "w": 16, "h": 4},
            bar((11, 42), (18, 21), 4.5),
            bar((18, 21), (37, 10), 4.5),
            {"shape": "circle", "cx": 18, "cy": 21, "r": 3.8},
            {"shape": "arc", "cx": 38, "cy": 18, "r": 9, "width": 9, "start": 200, "end": 380},
            {"shape": "rect", "x": 24, "y": 41, "w": 22, "h": 4, "colour": "accent"},
        ],
        "wordmark": {"text": "Anurag’s Read", "font": "Syne", "weight": 700, "tracking": -10},
    })
    return out


def main():
    os.makedirs(os.path.join(HERE, "creatures", "directions"), exist_ok=True)
    for i, d in enumerate(directions(), 1):
        d = {"name": "Anurag's Read", "grid": 48, **d, "palette": PALETTE, "lockup": {"mark_scale": 1.8, "gap": 0.6}}
        json.dump(d, open(os.path.join(HERE, "creatures", "directions", f"{i}.json"), "w"), indent=1, ensure_ascii=False)
        print(i, d["title"])


if __name__ == "__main__":
    main()
