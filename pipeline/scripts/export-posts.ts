/**
 * Assemble the artifact's exported `posts` documents into the app's data file.
 *
 * Export first from a Claude session with ArtifactData:
 *   action "list", url https://claude.ai/artifact/MFvqd3gxfkeujswPEkvtXe, collection "posts",
 *   query.limit 1000, out_dir EXPORT_DIR (repeat with query.cursor while next_cursor is returned)
 * Then: bun pipeline/scripts/export-posts.ts EXPORT_DIR/posts data/posts.json
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'

const [src, out] = process.argv.slice(2)
if (!src || !out) throw new Error('Usage: bun pipeline/scripts/export-posts.ts <export dir>/posts data/posts.json')

const posts = readdirSync(src)
  .filter((name) => name.endsWith('.json'))
  .toSorted()
  .map((name) => ({ id: basename(name, '.json'), ...JSON.parse(readFileSync(join(src, name), 'utf8')) }))
  .toSorted((a, b) => Number(b.score) - Number(a.score) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))

writeFileSync(out, JSON.stringify(posts, null, 1))
console.log(posts.length, 'posts written to', out)
