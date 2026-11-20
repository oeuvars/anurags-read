"""Assemble the artifact's exported `posts` documents into the app's data file.

Export first from a Claude session with ArtifactData:
  action "list", url https://claude.ai/artifact/MFvqd3gxfkeujswPEkvtXe, collection "posts",
  query.limit 1000, out_dir EXPORT_DIR (repeat with query.cursor while next_cursor is returned)
Then: python3 pipeline/scripts/export_posts.py EXPORT_DIR/posts data/posts.json
"""
import glob, json, os, sys

src, out = sys.argv[1], sys.argv[2]
posts = [{"id": os.path.basename(f)[:-5], **json.load(open(f))} for f in sorted(glob.glob(os.path.join(src, "*.json")))]
posts.sort(key=lambda p: (-float(p["score"]), p["id"]))
json.dump(posts, open(out, "w"), ensure_ascii=False, indent=1)
print(len(posts), "posts written to", out)
