/**
 * Assemble the artifact's exported `posts` documents into data/posts.json.
 *
 * Export first from a Claude session with ArtifactData:
 *   action "list", url https://claude.ai/artifact/MFvqd3gxfkeujswPEkvtXe, collection "posts",
 *   query.limit 1000, out_dir EXPORT_DIR (repeat with query.cursor while next_cursor is returned)
 * Then: bun run export-posts EXPORT_DIR/posts
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { POSTS_PATH } from './constants'

const [src] = process.argv.slice(2)
if (!src) throw new Error('Usage: bun run export-posts <absolute export dir>/posts')

const posts = readdirSync(src)
  .filter((name) => name.endsWith('.json'))
  .toSorted()
  .map((name) => ({ id: basename(name, '.json'), ...JSON.parse(readFileSync(join(src, name), 'utf8')) }))
  .toSorted((a, b) => Number(b.score) - Number(a.score) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))

writeFileSync(POSTS_PATH, JSON.stringify(posts, null, 1))
console.log(posts.length, 'posts written to', POSTS_PATH)
