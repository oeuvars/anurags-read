# Sync posts prompt

The local scheduled task runs this every day at 10:00 IST, after the cloud scoring routine (06:33 IST) has written new posts to the artifact database. It then reads new posts scoring 5.0 or more aloud and uploads the audio.

---

Sync the reading list data in /Users/oeuvars/Documents/projects/anurags-read from the artifact database, then make audio for new posts scoring 5.0 or more. Work without asking questions.

1. Load the ArtifactData tool with ToolSearch "select:ArtifactData".
2. Make a new empty export directory with `mktemp -d`.
3. Call ArtifactData action "list", url "https://claude.ai/artifact/MFvqd3gxfkeujswPEkvtXe", collection "posts", query.limit 1000, out_dir set to the export directory. While the result returns a next_cursor, call it again with query.cursor set to that value and the same out_dir.
4. From the repo root, note the current count with `bun -e "console.log((await Bun.file('data/posts.json').json()).length)"`, then run `bun run export-posts <export dir>/posts data/posts.json`.
5. Posts are never deleted, so a lower count means the export is incomplete. If the new count is lower than the old count, run `git checkout -- data/posts.json` and stop.
6. If `git diff --quiet -- data/posts.json` exits 1, stage only data/posts.json and commit with the message `chore(data): sync posts from artifact` and a body line `<new count> posts, <new minus old> added`.
7. Run `bun run audio` in the background with a 2 hour timeout and wait for it to finish. It turns each post scoring 5.0 or more into a narration of its article page with Claude, renders it with Fish Audio and uploads the audio to R2. It skips posts whose page text has not changed, so it also retries anything an earlier run left unfinished. Do not run the narrate, speak or upload scripts any other way.
8. If data/narrations.json or data/audio.json changed, stage only those two files and commit with the message `chore(data): narrate and speak new posts` and a body line `<number of keys in data/audio.json> posts with audio`.
9. Add no Co-Authored-By or other attribution lines to commits. Do not push and do not touch any other file.
10. Report the old and new post counts, how many posts got audio, any `failed:` lines from step 7, and the commit hashes, or why you stopped.
