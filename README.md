# Anurag's Read

A reading list of engineering blog posts, scored 0 to 10, with a deep breakdown of each post. Built with TanStack Start and Solid, styled with Tailwind in a Swiss index layout: one typeface (Saans, self-hosted in `apps/web/public/fonts`), one red for must-reads, ruled lists. Colour tokens live in `apps/web/src/styles.css` and follow the system light or dark setting. The logo, the ink owl, lives in `design/logo/`; its `package/` holds the files to use.

```bash
bun install
bun run dev
bun run lint        # oxlint in each workspace, config in .oxlintrc.json
bun run typecheck   # tsgo in each workspace
bun run build       # typechecks web, then builds it
```

## Layout

A Bun workspace. Root scripts forward to the workspace that owns them; lint, typecheck and build run through Turbo (`turbo.json`), which runs workspaces in parallel and replays unchanged ones from `.turbo/cache`.

```
apps/web/                            The site: TanStack Start on a Cloudflare Worker
apps/pipeline/                       The daily scoring task, its rubric and breakdown rules, and the sync, narrate, speak and upload scripts
packages/core/                       The post model both apps share: Post types, verdict bands and PostParser
data/                                posts.json, narrations.json and audio.json, written by the pipeline and read by the site
design/logo/                         The logo package and the sources it is built from
apps/web/src/posts/index.ts          Posts facade: owns the Catalog, which parses data/posts.json with PostParser (server only)
apps/web/src/posts/server.ts         getPosts and getPost server functions; they import the facade lazily
apps/web/src/posts/constants.ts      Blogs, sorts, list tuning values, date formats
apps/web/src/reader/index.ts         Reader facade: ReadMarks, ReadingPositions and ArticleSession over one LocalStore
apps/web/src/reading-list/index.ts   ReadingList: filtering, sorting and grouping; the use-* hooks wire it into Solid
apps/web/src/components/ui/          solid-ui components (Kobalte) plus Typography, Stack and Grid
apps/web/src/routes/index.tsx        Reading list: by-blog index (default), top scored or newest, blog filter, search, min score, hide read, infinite scroll
apps/web/src/routes/posts.$postId.tsx  Article: breakdown sections, "On this page" scroll spy, resume position
```

The pipeline reads its secrets from `apps/pipeline/.env` (see `.env.example`).

List filters live in the URL (`/?blogs=["Netflix"]&min=8.5&sort=date`; `sort` is `blog`, `score` or `date`, and `blog` is the default), so the back button and shared links keep them. Readable article blocks carry `data-block`. The block you resume at gets `data-resume` for 5 seconds, so a stylesheet can highlight it.

## Data

The daily task in `apps/pipeline/daily-task-prompt.md` writes scored posts to the artifact database at https://claude.ai/artifact/MFvqd3gxfkeujswPEkvtXe at 06:33 IST. Only a Claude session can read that database, so the site reads a copy in `data/`. The `Sync` GitHub Actions workflow (`.github/workflows/sync.yml`) runs on Saturdays at 10:00 IST: `bun run sync-posts` copies the posts, `bun run audio` narrates and voices new posts scoring 5.0 or more, and the job commits `data/`, pushes and deploys. Run it by hand from the Actions tab, or locally with the same commands.

The workflow needs these repository secrets: `CLAUDE_CODE_OAUTH_TOKEN` (from `claude setup-token`, so Claude runs on the subscription), `FISH_API_KEY`, `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`. The backing track stays out of git under its license; CI downloads it from the `anurags-read-pipeline` R2 bucket.

The post schema is `Post` in `packages/core/src/types.ts`.

## Ask Claude

Highlighting up to 400 characters of an article's breakdown shows an Ask Claude button that returns a short definition and an example (`apps/web/src/explain/`). The Worker calls the Anthropic API with the `ANTHROPIC_API_KEY` secret: set it with `wrangler secret put ANTHROPIC_API_KEY` for production and in `apps/web/.dev.vars` for local dev. It runs on Claude Haiku 5.5. The server explains only text found in that post, so the endpoint can't be used as a general Claude proxy. A free-plan rate limiting rule on the `anurag.gg` zone (Security, WAF, Rate limiting rules) blocks an IP for 10 seconds after 5 lookups in 10 seconds. The rule matches the server function's path, which is a hash of `apps/web/src/explain/server.ts` and its export name, so renaming either needs the rule updated.
