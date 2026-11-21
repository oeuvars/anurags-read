# Logo

The ink owl: a square owl in bled ink with a red bookmark ribbon, and an Inter Tight 600 wordmark matching the site header.

- `package/`: the files to use. SVGs in ink, reversed, accent, black and ink plus red (`-duo`); PNGs of the ink plus red mark from 16 to 1024 px; `favicon.ico` in ink plus red; font licences; and a trademark search sheet, which is not a clearance.
- `owl/directions/ink-owl-base.json`: the owl's grid geometry and melt settings.
- `owl/directions/ink-owl.json`: the melted recipe that `tools/melt.py` writes from the base.
- `owl/build/ink-owl/`: the built SVGs the package came from.

Rebuild after editing the base. The Python tools need the make-logo skill's dependencies; `python` is that environment.

```bash
python -I tools/melt.py owl/directions/ink-owl-base.json --out owl/directions/ink-owl.json
python -I tools/build_direction.py owl/directions/ink-owl.json --out owl/build/ink-owl
```
