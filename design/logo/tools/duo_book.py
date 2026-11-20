"""Put the accent back into a make-logo book. logo_book.py draws every logo as one path in one colour; this swaps each
mark, wordmark and lockup path for its ink and accent paths from the `-duo.svg` files build_direction.py writes,
keeping the fill the book chose for the ink. On an accent background, or in a logo drawn in the accent, the accent
parts are drawn in ink.

    python -I duo_book.py <book dir> <build dir> [...]
"""
import json
import os
import re
import sys

book, builds = sys.argv[1], sys.argv[2:]
index = os.path.join(book, "index.html")
html = open(index).read()
for b in builds:
    pal = json.load(open(os.path.join(b, "build.json")))["palette"]
    swapped = 0
    for part in ("mark", "wordmark", "lockup", "lockup-stacked"):
        duo_path = os.path.join(b, f"{part}-duo.svg")
        if not os.path.exists(duo_path):
            continue
        whole = re.search(r' d="([^"]+)"', open(os.path.join(b, f"{part}.svg")).read()).group(1)
        duo = dict((f.lower(), d) for f, d in re.findall(r'<path fill="(#[0-9a-fA-F]{6})" d="([^"]+)"/>', open(duo_path).read()))
        ink_d, acc_d = duo.get(pal["ink"].lower()), duo.get(pal["accent"].lower())
        if not (ink_d and acc_d):
            continue

        def swap(m):
            fill = m.group(1)
            # The nearest background set before this logo: accent parts on an accent tile are drawn in ink.
            grounds = re.findall(r"background:\s*(#[0-9a-fA-F]{6})", html[max(0, m.start() - 600):m.start()])
            on_accent = bool(grounds) and grounds[-1].lower() == pal["accent"].lower()
            detail = pal["ink"] if on_accent or fill.lower() == pal["accent"].lower() else pal["accent"]
            return f'<path fill="{fill}" d="{ink_d}"/><path fill="{detail}" d="{acc_d}"/>'

        html, n = re.subn(r'<path fill="(#[0-9a-fA-F]{6})" d="' + re.escape(whole) + '"/>', swap, html)
        swapped += n
    print(f"{os.path.basename(b)}: {swapped} logos in two colours")
open(index, "w").write(html)
