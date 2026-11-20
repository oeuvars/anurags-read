# Anurag's Read

A reading list of engineering blog posts, scored 0 to 10, with a deep breakdown of each post. Built with TanStack Start and Solid, styled with Tailwind in a Swiss index layout: one typeface (Inter Tight), one red for must-reads, ruled lists. Colour tokens live in `src/styles.css` and follow the system light or dark setting. The logo, the ink owl, lives in `design/logo/`; its `package/` holds the files to use.

```bash
bun install
bun run dev
bun run lint   # oxlint, config in .oxlintrc.json
```

## Layout

```
data/posts.json                 Every post, exported from the claude.ai artifact database
pipeline/                       The daily scoring task, its rubric and breakdown rules, and the export script
design/logo/                    The logo package and the sources it is built from
src/posts/index.ts              Posts facade: owns the Catalog, which parses data/posts.json with PostParser (server only)
src/posts/server.ts             getPosts and getPost server functions; they import the facade lazily
src/posts/constants.ts          Blogs, verdicts, sorts, list tuning values, date formats
src/reader/index.ts             Reader facade: ReadMarks, ReadingPositions and ArticleSession over one LocalStore
src/reading-list/index.ts       ReadingList: filtering, sorting and grouping; the use-* hooks wire it into Solid
src/components/ui/              solid-ui components (Kobalte) plus Typography, Stack and Grid
src/routes/index.tsx            Reading list: by-blog index (default), top scored or newest, blog filter, search, min score, hide read, infinite scroll
src/routes/posts.$postId.tsx    Article: breakdown sections, "On this page" scroll spy, resume position
```
List filters live in the URL (`/?blogs=["Netflix"]&min=8.5&sort=date`; `sort` is `blog`, `score` or `date`, and `blog` is the default), so the back button and shared links keep them. Readable article blocks carry `data-block`. The block you resume at gets `data-resume` for 5 seconds, so a stylesheet can highlight it.

## Data

The daily task in `pipeline/daily-task-prompt.md` still writes posts to the artifact database at https://claude.ai/artifact/MFvqd3gxfkeujswPEkvtXe. That database is only reachable from inside claude.ai, so this app reads a copy. A local scheduled task refreshes the copy every day at 10:00 IST and commits it, following `pipeline/sync-posts-prompt.md`. To refresh it by hand, export the `posts` collection from a Claude session with ArtifactData (`list`, `query.limit` 1000, `out_dir`, paging with `query.cursor`), then run:

```bash
bun pipeline/scripts/export-posts.ts <out_dir>/posts data/posts.json
```

The post schema is `Post` in `src/posts/types.ts`.
