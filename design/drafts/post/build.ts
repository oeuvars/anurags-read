// Writes the three article-page drafts (almanac, atelier, blueprint) from one real post in data/posts.json.
//   bun design/drafts/post/build.ts [postId]
// Each draft is a static index.html beside its own page.css, tokens.css and base.css; open it straight from disk.
import { join } from 'node:path'
import posts from '../../../data/posts.json'
import { SOURCES, VERDICT_BANDS } from '../../../src/posts/constants'
import type { Decision, GlossaryEntry, Post } from '../../../src/posts/types'

const post = (posts as Post[]).find((p) => p.id === (process.argv[2] ?? 'aws-fa7fd8025b563e56'))
if (!post) throw new Error(`no post ${process.argv[2]}`)

const esc = (s: string) => s.replace(/(\w)'(\w)/g, '$1’$2').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
// Numerals in mono, for the themes whose figures are set in Plex Mono.
const nums = (s: string) => esc(s).replace(/\d[\d,.]*\d|\d/g, '<span class="num">$&</span>')
const paras = (sentences: string[], per = 3) =>
  Array.from({ length: Math.ceil(sentences.length / per) }, (_, i) => sentences.slice(i * per, (i + 1) * per).join(' '))
    .map((p) => `<p data-block>${esc(p)}</p>`)
    .join('\n')
const two = (i: number) => String(i + 1).padStart(2, '0')
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const [year, month, day] = post.published.split('-').map(Number)
const date = { short: `${day} ${MONTHS[month - 1].slice(0, 3)} ${year}`, long: `${day} ${MONTHS[month - 1]} ${year}` }
const score = post.score.toFixed(1)
// Bands left to right, lowest first, with their share of the 0 to 10 scale.
const BANDS = [...VERDICT_BANDS].reverse().map((b) => {
  const [from, to] = b.range.split(' to ').map(Number)
  return { ...b, from, to: to === 10 ? 10 : Math.round((to + 0.1) * 10) / 10 }
})

type Kind = 'prose' | 'mechs' | 'decisions' | 'list' | 'glossary'
interface Section {
  id: string
  title: string
  kind: Kind
  prose?: string[]
  list?: string[]
  mechs?: { id: string; name: string; detail: string[] }[]
  decisions?: Decision[]
  glossary?: GlossaryEntry[]
}

const sectionsFor = (p: Post): Section[] => {
  const keep = (s: Section) => (s.prose ?? s.list ?? s.mechs ?? s.decisions ?? s.glossary ?? []).length > 0
  if (p.deep?.architecture.length) {
    const d = p.deep
    return [
      { id: 's-context', title: 'Context', kind: 'prose', prose: d.context },
      { id: 's-arch', title: 'Architecture', kind: 'prose', prose: d.architecture },
      { id: 's-mech', title: 'Mechanisms', kind: 'mechs', mechs: d.mechanisms.map((m, i) => ({ ...m, id: `s-mech-${i}` })) },
      { id: 's-dec', title: 'Design decisions', kind: 'decisions', decisions: d.decisions },
      { id: 's-num', title: 'Key numbers', kind: 'list', list: d.numbers },
      { id: 's-fail', title: 'Failures and limits', kind: 'list', list: d.failures },
      { id: 's-les', title: 'Lessons you can use', kind: 'list', list: d.lessons },
      { id: 's-glo', title: 'Glossary', kind: 'glossary', glossary: d.glossary },
    ].filter(keep) as Section[]
  }
  if (p.brief?.approach.length) {
    const b = p.brief
    return [
      { id: 's-context', title: 'The problem', kind: 'prose', prose: b.problem },
      { id: 's-arch', title: 'What they built', kind: 'prose', prose: b.approach },
      { id: 's-num', title: 'Key numbers', kind: 'list', list: b.numbers },
      { id: 's-fail', title: 'Trade-offs and failures', kind: 'list', list: b.tradeoffs },
      { id: 's-les', title: 'Lessons you can use', kind: 'list', list: b.lessons },
    ].filter(keep) as Section[]
  }
  return [{ id: 's-sum', title: 'Summary', kind: 'list', list: p.summary }]
}
const sections = sectionsFor(post)

// The route's scroll spy, reduced: the last section whose top has passed 30% of the viewport is current.
const SPY = `<script>
const links = [...document.querySelectorAll('[data-toc] a')]
const pairs = links.map((a) => [a, document.getElementById(a.hash.slice(1))]).filter(([, el]) => el)
const title = document.querySelector('[data-current-title]')
const strip = document.querySelector('[data-strip]')
let frame = 0
const spy = () => {
  frame = 0
  const line = innerHeight * 0.3
  const current = pairs.filter(([, el]) => el.getBoundingClientRect().top <= line).at(-1)?.[0]
  links.forEach((a) => (a === current ? a.setAttribute('aria-current', 'location') : a.removeAttribute('aria-current')))
  if (title) title.textContent = current?.dataset.title ?? ''
  if (strip && current) strip.scrollTo({ left: current.offsetLeft - strip.offsetLeft - 16, behavior: 'smooth' })
}
addEventListener('scroll', () => { frame ||= requestAnimationFrame(spy) }, { passive: true })
spy()
document.querySelector('[data-back]')?.addEventListener('click', () => (history.length > 1 ? history.back() : location.assign('/')))
</script>`

const page = ({ fonts, body, verdictAttr = true }: { fonts: string; body: string; verdictAttr?: boolean }) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(post.title)} | Anurag’s Read</title>
<meta name="description" content="${esc(post.why)}">
${fonts}
<link rel="stylesheet" href="page.css">
</head>
<body${verdictAttr ? ` data-verdict="${post.verdict}"` : ''}>
${body}
${SPY}
</body>
</html>
`

const sourcesList = SOURCES.map((s) => `<li><a href="${s.url}" target="_blank" rel="noopener">${s.company}</a></li>`).join('')
const bandsRows = VERDICT_BANDS.map(
  (b) => `<tr${b.verdict === post.verdict ? ' aria-current="true"' : ''}><th scope="row">${b.range}</th><td>${b.verdict}</td></tr>`,
).join('')
const footer = (cls: string) => `<footer class="${cls}">
  <div class="container foot-in">
    <section><h2 class="foot-title">Sources</h2><ul class="sources">${sourcesList}</ul></section>
    <section><h2 class="foot-title">How posts are scored</h2><table class="bands"><tbody>${bandsRows}</tbody></table></section>
  </div>
</footer>`
const topics = post.topics.map((t) => `<li>${esc(t)}</li>`).join('')
const at = (n: number) => `${n * 10}%`

// ---------- Almanac: the reference sheet. Record beside the head, contents rail, tables on the printed sheet.
const almanacSection = (s: Section) => {
  const head = `<h2 data-block>${s.title}</h2>`
  if (s.kind === 'prose') return `<section id="${s.id}" class="sec">${head}<div class="prose">${paras(s.prose!)}</div></section>`
  if (s.kind === 'mechs')
    return `<section id="${s.id}" class="sec">${head}<ol class="mechs">${s.mechs!.map(
      (m, i) => `<li id="${m.id}" class="mech"><span class="mech-n num" aria-hidden="true">${two(i)}</span><div><h3 data-block>${esc(m.name)}</h3><div class="prose">${paras(m.detail, 4)}</div></div></li>`,
    ).join('')}</ol></section>`
  if (s.kind === 'decisions')
    return `<section id="${s.id}" class="sec">${head}<div class="sheet"><table class="decisions"><thead><tr><th scope="col">Chose</th><th scope="col">Instead of</th><th scope="col">Why</th></tr></thead><tbody>${s.decisions!.map(
      (d) => `<tr data-block><th scope="row">${esc(d.choice)}</th><td>${esc(d.rejected)}</td><td>${esc(d.why)}</td></tr>`,
    ).join('')}</tbody></table></div></section>`
  if (s.kind === 'glossary')
    return `<section id="${s.id}" class="sec">${head}<div class="sheet"><dl class="glossary">${s.glossary!.map(
      (g) => `<div data-block><dt>${esc(g.term)}</dt><dd>${esc(g.meaning)}</dd></div>`,
    ).join('')}</dl></div></section>`
  const sheet = s.id === 's-num'
  const half = s.id === 's-fail' || s.id === 's-les'
  const rows = `<ul class="rows">${s.list!.map((x) => `<li data-block>${sheet ? nums(x) : esc(x)}</li>`).join('')}</ul>`
  return `<section id="${s.id}" class="sec${half ? ' sec--half' : ''}">${head}${sheet ? `<div class="sheet">${rows}</div>` : rows}</section>`
}
const almanacToc = sections
  .flatMap((s) => [
    `<li><a href="#${s.id}">${s.title}</a></li>`,
    ...(s.mechs ?? []).map((m) => `<li class="toc-sub"><a href="#${m.id}">${esc(m.name)}</a></li>`),
  ])
  .join('')
const almanac = page({
  fonts: `<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Hanken+Grotesk:wght@500;600&family=Newsreader:ital,opsz,wght@0,6..72,400;0,6..72,500;1,6..72,400&family=IBM+Plex+Mono:wght@400;500&display=swap" rel="stylesheet">`,
  body: `<nav class="bar" aria-label="Article">
  <div class="container bar-in">
    <button type="button" class="bar-link" data-back>Reading list</button>
    <a class="bar-link" href="${post.url}" target="_blank" rel="noopener">Read the original</a>
  </div>
</nav>
<main>
  <header class="container head">
    <div class="head-text">
      <h1 data-block>${esc(post.title)}</h1>
      <p class="lead" data-block>${esc(post.why)}</p>
      <ul class="topics" aria-label="Topics">${topics}</ul>
    </div>
    <aside class="sheet record" aria-label="Score">
      <p class="record-score"><span class="figure">${score}</span><span class="verdict">${post.verdict}</span></p>
      <div class="scale" role="img" aria-label="${score} out of 10, in the ${post.verdict} band">
        <div class="scale-bands">${BANDS.map((b) => `<span class="scale-band"${b.verdict === post.verdict ? ' data-on' : ''} style="--w: ${b.to - b.from}"></span>`).join('')}</div>
        <span class="scale-mark" style="--at: ${at(post.score)}"></span>
        <div class="scale-ticks">${[0, 5, 7, 8.5, 10].map((n) => `<span class="num" style="--at: ${at(n)}">${n}</span>`).join('')}</div>
      </div>
      <dl class="record-meta">
        <div><dt>Blog</dt><dd>${post.company}</dd></div>
        <div><dt>Published</dt><dd><time datetime="${post.published}">${date.short}</time></dd></div>
        <div><dt>Original</dt><dd><span class="num">${post.minutes}</span> min</dd></div>
        <div><dt>Level</dt><dd>${post.level}</dd></div>
      </dl>
    </aside>
  </header>
  <div class="container body">
    <nav class="toc" aria-label="On this page" data-toc><ol>${almanacToc}</ol></nav>
    <div class="sections">
      ${sections.map(almanacSection).join('\n')}
    </div>
  </div>
</main>
${footer('foot')}`,
})

// ---------- Atelier: the long read. Wall-label card beside the head, contents as a ruled list, side heads.
const atelierSection = (s: Section) => {
  const head = `<h2 class="side-head" data-block>${s.title}</h2>`
  let body = ''
  if (s.kind === 'prose') body = `<div class="prose${s.id === 's-context' ? ' prose--open' : ''}">${paras(s.prose!)}</div>`
  if (s.kind === 'mechs')
    body = `<ol class="mechs">${s.mechs!.map(
      (m, i) => `<li id="${m.id}" class="mech"><h3 data-block><span class="mech-n" aria-hidden="true">${i + 1}</span>${esc(m.name)}</h3><div class="prose">${paras(m.detail, 4)}</div></li>`,
    ).join('')}</ol>`
  if (s.kind === 'decisions')
    body = `<ol class="decisions">${s.decisions!.map(
      (d) => `<li data-block><p class="choice">${esc(d.choice)}</p>${d.rejected ? `<p class="rejected">Instead of ${esc(d.rejected.charAt(0).toLowerCase() + d.rejected.slice(1))}</p>` : ''}<p>${esc(d.why)}</p></li>`,
    ).join('')}</ol>`
  if (s.kind === 'list') body = `<ul class="rows">${s.list!.map((x) => `<li data-block>${esc(x)}</li>`).join('')}</ul>`
  if (s.kind === 'glossary')
    body = `<dl class="glossary">${s.glossary!.map((g) => `<div data-block><dt>${esc(g.term)}</dt><dd>${esc(g.meaning)}</dd></div>`).join('')}</dl>`
  return `<section id="${s.id}" class="sec">${head}<div class="sec-body">${body}</div></section>`
}
const atelier = page({
  fonts: `<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://api.fontshare.com/v2/css?f[]=sentient@300,400&display=swap" rel="stylesheet">
<link href="https://fonts.googleapis.com/css2?family=Hanken+Grotesk:wght@400&display=swap" rel="stylesheet">`,
  body: `<nav class="bar" aria-label="Article">
  <div class="container bar-in">
    <button type="button" class="bar-link" data-back>Reading list</button>
    <p class="bar-now" data-current-title aria-live="polite"></p>
    <a class="btn" href="${post.url}" target="_blank" rel="noopener">Read the original</a>
  </div>
</nav>
<main>
  <header class="container head">
    <div class="head-text">
      <h1 data-block>${esc(post.title)}</h1>
      <p class="lead" data-block>${esc(post.why)}</p>
    </div>
    <aside class="stock record" aria-label="Score">
      <p class="record-score">${score}</p>
      <p class="record-verdict">${post.verdict}</p>
      <dl class="record-meta">
        <div><dt>Blog</dt><dd>${post.company}</dd></div>
        <div><dt>Published</dt><dd><time datetime="${post.published}">${date.long}</time></dd></div>
        <div><dt>Original</dt><dd>${post.minutes} minutes, ${post.level.toLowerCase()}</dd></div>
        <div><dt>Topics</dt><dd>${post.topics.join(', ')}</dd></div>
      </dl>
    </aside>
  </header>
  <nav class="container contents" aria-label="On this page" data-toc>
    <ol>${sections.map((s, i) => `<li><a href="#${s.id}" data-title="${s.title}"><span class="contents-n" aria-hidden="true">${i + 1}</span>${s.title}</a></li>`).join('')}</ol>
  </nav>
  <div class="container sections">
    ${sections.map(atelierSection).join('\n')}
  </div>
</main>
${footer('foot')}`,
})

// ---------- Blueprint: the drawing register. Title block with the score dimensioned, sheet index, keylined registers.
const bpHead = (s: Section, i: number) => `<header class="reg-head"><span class="reg-n num" aria-hidden="true">${two(i)}</span><h2 data-block>${s.title}</h2></header>`
const bpBody = (s: Section) => {
  if (s.kind === 'prose') return `<div class="prose">${paras(s.prose!)}</div>`
  if (s.kind === 'mechs')
    return `<ol class="mechs">${s.mechs!.map(
      (m, i) => `<li id="${m.id}" class="mech"><span class="num mech-n">M${i + 1}</span><h3 data-block>${esc(m.name)}</h3><div class="prose">${paras(m.detail, 4)}</div></li>`,
    ).join('')}</ol>`
  if (s.kind === 'decisions')
    return `<table class="register"><thead><tr><th scope="col" class="col-n">No.</th><th scope="col">Chose</th><th scope="col">Instead of</th><th scope="col">Why</th></tr></thead><tbody>${s.decisions!.map(
      (d, i) => `<tr data-block><td class="num col-n">D${i + 1}</td><th scope="row">${esc(d.choice)}</th><td>${esc(d.rejected)}</td><td>${esc(d.why)}</td></tr>`,
    ).join('')}</tbody></table>`
  if (s.kind === 'glossary')
    return `<table class="register"><tbody>${s.glossary!.map((g) => `<tr data-block><th scope="row">${esc(g.term)}</th><td>${esc(g.meaning)}</td></tr>`).join('')}</tbody></table>`
  return `<ol class="rows">${s.list!.map((x) => `<li data-block>${s.id === 's-num' ? nums(x) : esc(x)}</li>`).join('')}</ol>`
}
// Pairs that read as elevations: two registers side by side, parted by one heavy line.
const PAIRS = [['s-context', 's-arch'], ['s-fail', 's-les']]
const blueprintSections = sections
  .map((s, i) => ({ s, i }))
  .reduce<{ s: Section; i: number }[][]>((rows, cur) => {
    const last = rows.at(-1)
    const pairs = last?.length === 1 && PAIRS.some(([a, b]) => a === last[0].s.id && b === cur.s.id)
    return pairs ? [...rows.slice(0, -1), [...last, cur]] : [...rows, [cur]]
  }, [])
  .map((row) =>
    row.length === 2
      ? `<div class="pair">${row.map(({ s, i }) => `<section id="${s.id}" class="reg">${bpHead(s, i)}${bpBody(s)}</section>`).join('')}</div>`
      : row.map(({ s, i }) => `<section id="${s.id}" class="reg reg--${s.kind}">${bpHead(s, i)}${bpBody(s)}</section>`).join(''),
  )
  .join('\n')
const blueprint = page({
  fonts: `<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Chakra+Petch:wght@600&family=IBM+Plex+Sans:wght@400;500&family=IBM+Plex+Mono:wght@500&display=swap" rel="stylesheet">`,
  body: `<nav class="bar" aria-label="Article">
  <div class="container bar-in">
    <button type="button" class="bar-link" data-back>Reading list</button>
    <a class="btn btn--primary" href="${post.url}" target="_blank" rel="noopener">Read the original</a>
  </div>
</nav>
<main class="container">
  <header class="title-block">
    <div class="tb-title"><h1 data-block>${esc(post.title)}</h1></div>
    <div class="tb-score" aria-label="Score">
      <p class="tb-figure">${score}</p>
      <p class="tb-verdict">${post.verdict}</p>
    </div>
    <dl class="tb-meta">
      <div><dt>Blog</dt><dd>${post.company}</dd></div>
      <div><dt>Published</dt><dd><time class="num" datetime="${post.published}">${post.published}</time></dd></div>
      <div><dt>Original</dt><dd><span class="num">${post.minutes} min</span></dd></div>
      <div><dt>Level</dt><dd>${post.level}</dd></div>
      <div class="tb-topics"><dt>Topics</dt><dd>${post.topics.join(', ')}</dd></div>
    </dl>
    <figure class="tb-scale">
      <div class="dim" role="img" aria-label="${score} out of 10, in the ${post.verdict} band">
        <span class="dim-value num" style="--at: ${at(post.score)}">${score}</span>
        <span class="dim-line"></span>
        ${[0, 5, 7, 8.5, 10].map((n) => `<span class="dim-tick" style="--at: ${at(n)}"></span><span class="dim-end num" style="--at: ${at(n)}">${n}</span>`).join('')}
        <span class="dim-mark" style="--at: ${at(post.score)}"></span>
      </div>
      <figcaption class="dim-bands">${BANDS.map((b) => `<span${b.verdict === post.verdict ? ' data-on' : ''} style="--w: ${b.to - b.from}">${b.verdict}</span>`).join('')}</figcaption>
    </figure>
    <div class="tb-why"><p class="lead" data-block>${esc(post.why)}</p></div>
  </header>
  <nav class="index" aria-label="On this page" data-toc>
    <ol data-strip>${sections.map((s, i) => `<li><a href="#${s.id}"><span class="num">${two(i)}</span>${s.title}</a></li>`).join('')}</ol>
  </nav>
  <div class="registers">
    ${blueprintSections}
  </div>
</main>
${footer('foot')}`,
})

const here = import.meta.dir
await Promise.all([
  Bun.write(join(here, 'almanac/index.html'), almanac),
  Bun.write(join(here, 'atelier/index.html'), atelier),
  Bun.write(join(here, 'blueprint/index.html'), blueprint),
])
console.log(`wrote 3 drafts for ${post.id}`)
