"""Put the red detail back into a make-logo book. logo_book.py draws every logo as one path in one colour; this swaps
each wordmark path for its ink and accent paths from wordmark-duo.svg, keeping the fill the book chose for the ink.
A wordmark drawn in the accent gets its detail in ink.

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
    whole = re.search(r' d="([^"]+)"', open(os.path.join(b, "wordmark.svg")).read()).group(1)
    duo = re.findall(r'<path fill="(#[0-9a-fA-F]{6})" d="([^"]+)"/>', open(os.path.join(b, "wordmark-duo.svg")).read())
    pal = json.load(open(os.path.join(b, "build.json")))["palette"]
    ink_d = next(d for f, d in duo if f == pal["ink"])
    acc_d = next((d for f, d in duo if f == pal["accent"]), None)
    if acc_d is None:
        continue

    def swap(m):
        fill = m.group(1)
        # A wordmark the book already draws in the accent gets its detail in ink, so the two stay apart.
        detail = pal["ink"] if fill.lower() == pal["accent"].lower() else pal["accent"]
        return f'<path fill="{fill}" d="{ink_d}"/><path fill="{detail}" d="{acc_d}"/>'

    html, n = re.subn(r'<path fill="(#[0-9a-fA-F]{6})" d="' + re.escape(whole) + '"/>', swap, html)
    print(f"{os.path.basename(b)}: {n} wordmarks in two colours")
open(index, "w").write(html)
