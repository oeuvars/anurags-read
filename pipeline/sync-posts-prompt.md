# Sync posts prompt

The local scheduled task runs this every day at 10:00 IST, after the cloud scoring routine (06:33 IST) has written new posts to the artifact database.

---

Sync the reading list data in /Users/oeuvars/Documents/projects/anurags-read from the artifact database. Work without asking questions.

1. Load the ArtifactData tool with ToolSearch "select:ArtifactData".
2. Make a new empty export directory with `mktemp -d`.
3. Call ArtifactData action "list", url "https://claude.ai/artifact/MFvqd3gxfkeujswPEkvtXe", collection "posts", query.limit 1000, out_dir set to the export directory. While the result returns a next_cursor, call it again with query.cursor set to that value and the same out_dir.
4. From the repo root, note the current count with `python3 -I -c "import json;print(len(json.load(open('data/posts.json'))))"`, then run `python3 -I pipeline/scripts/export_posts.py <export dir>/posts data/posts.json`.
5. Posts are never deleted, so a lower count means the export is incomplete. If the new count is lower than the old count, run `git checkout -- data/posts.json` and stop.
6. If `git diff --quiet -- data/posts.json` exits 0, nothing changed; stop.
7. Otherwise stage only data/posts.json and commit with the message `chore(data): sync posts from artifact` and a body line `<new count> posts, <new minus old> added`. Add no Co-Authored-By or other attribution lines. Do not push and do not touch any other file.
8. Report the old count, the new count and the commit hash, or why you stopped.
