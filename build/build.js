#!/usr/bin/env node
/**
 * Static site build. Reusable: everything about the client lives in
 * site.config.js and the site/ folder; nothing in build/ names a business.
 *
 *   node build/build.js                   production build into dist/
 *   node build/build.js --dev             development build (robots.txt blocks crawlers)
 *   node build/build.js --out <dir>       build somewhere else
 *
 * Environment:
 *   BASE_PATH   folder the site is served from, e.g. /my-repo/ for a GitHub
 *               Pages project site (default /). Canonical URLs always use
 *               site.url from the config.
 *
 * site/ layout:
 *   pages/      one .html per page; the folder path is the URL
 *               (pages/residential/index.html -> /residential/)
 *   layouts/    page shells; a page picks one with "layout:" (default base)
 *   partials/   pieces included with {{> name}}
 *   data/       .js or .json files, available to templates as data.<file name>
 *   css/        stylesheets, joined in file-name order
 *   js/         scripts; a page loads them with "scripts: name, other"
 *   img/        photos and logos, turned into WebP at several widths
 *   icons/      SVG icons, inlined with {{icon name}}
 *   fonts/      font files, copied as-is
 *   static/     copied to the site root as-is (favicon, og-image, …)
 *
 * Each page starts with front matter between --- lines:
 *   ---
 *   title: Lawn Care in Springfield | Example Co
 *   description: One or two sentences for search results.
 *   scripts: quote-form
 *   service: residential        (optional: id from business.services)
 *   noindex: true               (optional: keep out of search and the sitemap)
 *   ---
 */

const fs = require('fs')
const path = require('path')
const crypto = require('crypto')
const { render, escapeHtml } = require('./render')
const { buildSchema } = require('./schema')
const { findPlaceholders, markPlaceholders, isPlaceholder } = require('./placeholders')

const ROOT = process.cwd()
const SITE = path.join(ROOT, 'site')
const argv = process.argv.slice(2)
const DEV = argv.includes('--dev')
const OUT = path.resolve(ROOT, argv.includes('--out') ? argv[argv.indexOf('--out') + 1] : 'dist')
const BASE = ('/' + (process.env.BASE_PATH || '/').replace(/^\/+|\/+$/g, '') + '/').replace('//', '/')

const warnings = []
const warn = message => warnings.push(message)

// ---------------------------------------------------------------------------
// Small file helpers

function read (file) { return fs.readFileSync(file, 'utf8') }

function write (file, contents) {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, contents)
}

function list (dir, test = () => true) {
  if (!fs.existsSync(dir)) return []
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const full = path.join(dir, entry.name)
    return entry.isDirectory() ? list(full, test) : test(full) ? [full] : []
  }).sort()
}

function hash (contents) {
  return crypto.createHash('sha256').update(contents).digest('hex').slice(0, 10)
}

/** Site-relative URL with the base path, e.g. /residential/ -> /my-repo/residential/ */
function link (url) {
  if (/^[a-z]+:|^#|^\/\//i.test(url)) return url
  return BASE + String(url).replace(/^\/+/, '')
}

/**
 * Reads "key: value" front matter between --- lines
 * @returns {{ meta: Object<string,string>, body: string }}
 */
function frontMatter (source, file) {
  const match = source.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/)
  if (!match) throw new Error(`${file}: missing front matter (--- title/description ---)`)
  const meta = {}
  for (const line of match[1].split(/\r?\n/)) {
    if (!line.trim() || line.trim().startsWith('#')) continue
    const at = line.indexOf(':')
    if (at < 1) throw new Error(`${file}: can't read front matter line "${line}"`)
    meta[line.slice(0, at).trim()] = line.slice(at + 1).trim()
  }
  return { meta, body: source.slice(match[0].length) }
}

// ---------------------------------------------------------------------------
// Config and data

/**
 * Reads KEY=value lines from .env (if there is one) into process.env, so keys
 * can stay out of git. Variables already set in the environment win.
 */
function loadEnv () {
  const file = path.join(ROOT, '.env')
  if (!fs.existsSync(file)) return
  for (const line of read(file).split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/)
    if (match && !(match[1] in process.env)) process.env[match[1]] = match[2].replace(/^(['"])(.*)\1$/, '$2')
  }
}

function loadConfig () {
  loadEnv()
  const config = require(path.join(ROOT, 'site.config.js'))
  for (const key of ['site', 'business']) {
    if (!config[key]) throw new Error(`site.config.js is missing "${key}"`)
  }
  if (!/^https:\/\/[^/]+$/.test(config.site.url)) {
    throw new Error('site.url must be the https address with no trailing slash, e.g. https://example.com')
  }
  applyE2eTurnstileKey(config)
  return config
}

/**
 * For the automated form tests only: swaps in Cloudflare's always-pass TEST
 * Turnstile key (it hands out a dummy token the mbs-forms Worker accepts as a
 * dry run on preview origins). On when E2E_TURNSTILE_TEST_KEY=1, or when
 * Cloudflare Pages builds the "e2e-tests" branch. Refuses to build for the
 * production branch, so it can never reach trulawnsfl.com.
 */
const E2E_TURNSTILE_TEST_KEY = '1x00000000000000000000AA'
function applyE2eTurnstileKey (config) {
  const branch = process.env.CF_PAGES_BRANCH || ''
  const wanted = process.env.E2E_TURNSTILE_TEST_KEY === '1' || branch === 'e2e-tests'
  if (!wanted) return
  if (branch === 'main' || branch === 'master' || process.env.NODE_ENV === 'production') {
    throw new Error('E2E_TURNSTILE_TEST_KEY is set on a production build (branch "' + branch + '"). Remove it: the test key must never ship to the live site.')
  }
  config.forms.quote.turnstileSiteKey = E2E_TURNSTILE_TEST_KEY
  warn('Turnstile TEST key is in this build (form tests only). Do not deploy it to trulawnsfl.com.')
}

function loadData () {
  const data = {}
  for (const file of list(path.join(SITE, 'data'), f => /\.(js|json)$/.test(f))) {
    data[path.basename(file).replace(/\.(js|json)$/, '')] = require(file)
  }
  return data
}

// ---------------------------------------------------------------------------
// Assets

/**
 * Turns every image in site/img into WebP at the configured widths (never
 * wider than the original) and returns what the {{img}} helper needs. Images
 * named in jpgFallback also get a full-size JPG for browsers without WebP.
 */
async function buildImages (widths, jpgFallback = []) {
  const sharp = require('sharp')
  const manifest = {}
  for (const file of list(path.join(SITE, 'img'), f => /\.(jpe?g|png|webp)$/i.test(f) && !/[\\/]originals[\\/]/.test(f))) { // originals/ holds uncommitted full-size sources
    const name = path.basename(file).replace(/\.\w+$/, '')
    const meta = await sharp(file).metadata()
    const sizes = [...new Set(widths.filter(w => w < meta.width).concat(Math.min(meta.width, Math.max(...widths))))].sort((a, b) => a - b)
    const variants = []
    for (const width of sizes) {
      const out = `img/${name}-${width}.webp`
      const info = await sharp(file).resize({ width }).webp({ quality: meta.hasAlpha ? 90 : 76, effort: 5 }).toFile(path.join(OUT, out))
      variants.push({ url: out, width: info.width, height: info.height })
    }
    manifest[name] = { variants, width: meta.width, height: meta.height }
    if (jpgFallback.includes(name)) {
      const url = `img/${name}.jpg`
      await sharp(file).resize({ width: sizes[sizes.length - 1] }).jpeg({ quality: 74, mozjpeg: true }).toFile(path.join(OUT, url))
      manifest[name].jpg = url
    }
  }
  return manifest
}

/** Joins the stylesheets, points font URLs at the base path and minifies */
function buildCss () {
  const css = list(path.join(SITE, 'css'), f => f.endsWith('.css')).map(read).join('\n')
  return css
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/url\((['"]?)\.\.\/(fonts|img)\//g, (m, q, dir) => `url(${q}${BASE}${dir}/`)
    .replace(/\s+/g, ' ')
    // Only around braces, semicolons and commas: spaces around + - * in calc()
    // and before : in selectors like "a :focus" carry meaning
    .replace(/\s*([{};,])\s*/g, '$1')
    .replace(/;}/g, '}')
    .trim()
}

/** Minifies each script in site/js and gives it a content-hashed name */
async function buildScripts () {
  const { minify } = require('terser')
  const scripts = {}
  for (const file of list(path.join(SITE, 'js'), f => f.endsWith('.js'))) {
    const name = path.basename(file, '.js')
    const { code } = await minify(read(file), { compress: true, mangle: true, format: { comments: false } })
    const url = `assets/${name}.${hash(code)}.js`
    write(path.join(OUT, url), code)
    scripts[name] = url
  }
  return scripts
}

function copyDir (from, to) {
  for (const file of list(from)) {
    const target = path.join(to, path.relative(from, file))
    fs.mkdirSync(path.dirname(target), { recursive: true })
    fs.copyFileSync(file, target)
  }
}

// ---------------------------------------------------------------------------
// Template helpers

function makeHelpers ({ images, scripts, icons }) {
  return {
    /** {{link "/residential/"}}: internal URL with the base path */
    link: ([url]) => escapeHtml(link(url)),

    /** {{utmUrl credit.url credit.utmSource}}: the URL with utm_source, utm_medium=footer and utm_campaign=credit */
    utmUrl: ([url, source]) => {
      const u = new URL(url)
      u.searchParams.set('utm_source', source || 'site')
      u.searchParams.set('utm_medium', 'footer')
      u.searchParams.set('utm_campaign', 'credit')
      return escapeHtml(u.href)
    },

    /** {{current "/residential/"}}: aria-current="page" on the page's own nav link */
    current: ([url], hash, data) => data.page.path === url ? ' aria-current="page"' : '',

    /** {{year}}: the current year, for the copyright line */
    year: () => String(new Date().getFullYear()),

    /**
     * {{img name alt="…" sizes="…" class="…" priority="true"}}
     * Responsive WebP <img> with width/height set (no layout shift). The
     * first large image on a page should have priority="true" (loads at once,
     * high priority); every other image loads lazily.
     */
    img: ([name], { alt, sizes = '100vw', class: className, priority, eager }) => {
      const image = images[name]
      if (!image) throw new Error(`{{img}}: no image "${name}" in site/img`)
      if (alt === undefined) throw new Error(`{{img ${name}}}: alt="…" is required (alt="" for decoration)`)
      const largest = image.variants[image.variants.length - 1]
      const srcset = image.variants.map(v => `${link(v.url)} ${v.width}w`).join(', ')
      const responsive = image.variants.length > 1 ? `srcset="${srcset}" sizes="${escapeHtml(sizes)}"` : ''
      const attrs = [
        `src="${link(image.jpg || largest.url)}"`,
        image.jpg ? '' : responsive,
        `width="${largest.width}" height="${largest.height}"`,
        `alt="${escapeHtml(alt)}"`,
        className ? `class="${escapeHtml(className)}"` : '',
        priority === 'true'
          ? 'fetchpriority="high" decoding="async"'
          : eager === 'true'
            ? 'decoding="async"'
            : 'loading="lazy" decoding="async"'
      ].filter(Boolean)
      const tag = `<img ${attrs.join(' ')}>`
      // With a JPG fallback, WebP goes in a <source> and the JPG in the <img>
      return image.jpg
        ? `<picture><source type="image/webp" ${responsive || `srcset="${link(largest.url)}"`}>${tag}</picture>`
        : tag
    },

    /** {{imgUrl name}}: absolute URL of an image's largest WebP (for meta tags) */
    imgUrl: ([name], hash, data) => {
      const image = images[name]
      if (!image) throw new Error(`{{imgUrl}}: no image "${name}"`)
      return escapeHtml(`${data.site.url}/${image.variants[image.variants.length - 1].url}`)
    },

    /** {{icon name}}: an SVG from site/icons, hidden from screen readers */
    icon: ([name], { class: className = 'icon' }) => {
      const svg = icons[name]
      if (!svg) throw new Error(`{{icon}}: no icon "${name}" in site/icons`)
      return svg.replace('<svg', `<svg class="${escapeHtml(className)}" aria-hidden="true" focusable="false"`)
    },

    /** {{scripts}}: the <script> tags a page asked for in its front matter */
    scripts: (args, hash, data) => (data.page.scripts || '')
      .split(',').map(s => s.trim()).filter(Boolean)
      .map(name => {
        if (!scripts[name]) throw new Error(`Page ${data.page.path} asks for script "${name}", which isn't in site/js`)
        return `<script src="${link(scripts[name])}" defer></script>`
      }).join('\n')
  }
}

// ---------------------------------------------------------------------------
// Pages

function pagePath (file) {
  const rel = path.relative(path.join(SITE, 'pages'), file).replace(/\\/g, '/')
  if (rel === 'index.html') return { url: '/', out: 'index.html' }
  if (rel.endsWith('/index.html')) return { url: `/${rel.slice(0, -'index.html'.length)}`, out: rel }
  // other.html is served as /other.html (used for 404.html)
  return { url: `/${rel}`, out: rel }
}

function checkPage (page, html) {
  const h1s = (html.match(/<h1[\s>]/g) || []).length
  if (h1s !== 1) warn(`${page.path}: ${h1s} <h1> elements (want exactly 1)`)
  if (!page.title) warn(`${page.path}: no title`)
  else if (page.title.length > 65) warn(`${page.path}: title is ${page.title.length} characters; search results cut off around 60`)
  if (!page.description) warn(`${page.path}: no description`)
  else if (page.description.length > 160) warn(`${page.path}: description is ${page.description.length} characters; search results cut off around 155`)
  for (const img of html.match(/<img\b[^>]*>/g) || []) {
    if (!/\balt=/.test(img)) warn(`${page.path}: <img> without alt: ${img.slice(0, 80)}`)
    if (!/\bwidth=/.test(img) || !/\bheight=/.test(img)) warn(`${page.path}: <img> without width/height: ${img.slice(0, 80)}`)
  }
}

// ---------------------------------------------------------------------------
// Search-engine and host files

function sitemap (config, pages) {
  const today = new Date().toISOString().slice(0, 10)
  const urls = pages.filter(p => !p.noindex).map(p =>
    `  <url>\n    <loc>${config.site.url}${p.path}</loc>\n    <lastmod>${today}</lastmod>\n  </url>`)
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`
}

function robots (config) {
  if (DEV) return 'User-agent: *\nDisallow: /\n'
  return `User-agent: *\nAllow: /\n\nSitemap: ${config.site.url}/sitemap.xml\n`
}

/**
 * _redirects for Cloudflare Pages (and Netlify), plus the same rules for
 * nginx in a comment. 301 tells Google the page moved for good, so the old
 * page's ranking carries over to the new one.
 */
function redirects (config) {
  const rules = config.redirects || []
  const lines = [
    '# Old-site URLs -> new pages (301 = moved permanently; keeps search ranking).',
    '# Generated from "redirects" in site.config.js; edit them there.',
    '# Format: <old path> <new path> <status>. Cloudflare Pages and Netlify read this file.',
    ''
  ]
  for (const rule of rules) lines.push(`${rule.from} ${rule.to} ${rule.status || 301}`)
  if (!rules.length) lines.push('# (no redirects yet)')
  lines.push('', '# nginx equivalent (inside the server { } block):', '#')
  // One nginx rule covers both "/page" and "/page/", so pairs collapse to one
  const seen = new Set()
  for (const rule of rules) {
    const bare = rule.from.length > 1 ? rule.from.replace(/\/$/, '') : rule.from
    if (seen.has(bare)) continue
    seen.add(bare)
    const from = bare.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    lines.push(`# location ~* ^${from}/?$ { return ${rule.status || 301} ${rule.to}; }`)
  }
  if (!rules.length) lines.push('# location ~* ^/old-page/?$ { return 301 /new-page/; }')
  return lines.join('\n') + '\n'
}

/** _headers for Cloudflare Pages / Netlify: long cache for hashed files, basic security headers */
function headers () {
  return [
    '# Keep every *.pages.dev address (production and branch previews) out of search;',
    '# the custom domain is the only public copy. Cloudflare matches these by hostname.',
    'https://:project.pages.dev/*',
    '  X-Robots-Tag: noindex',
    'https://:version.:project.pages.dev/*',
    '  X-Robots-Tag: noindex',
    '',
    '/*',
    '  X-Content-Type-Options: nosniff',
    '  Referrer-Policy: strict-origin-when-cross-origin',
    '  X-Frame-Options: SAMEORIGIN',
    '  Permissions-Policy: camera=(), microphone=(), geolocation=()',
    '',
    '# File names include a hash of their contents, so they can be cached for a year',
    '/assets/*',
    '  Cache-Control: public, max-age=31536000, immutable',
    '/fonts/*',
    '  Cache-Control: public, max-age=31536000, immutable',
    '/img/*',
    '  Cache-Control: public, max-age=2592000',
    ''
  ].join('\n')
}

// ---------------------------------------------------------------------------

async function build () {
  const started = Date.now()
  const config = loadConfig()
  const data = loadData()
  const forms = config.forms || {}

  fs.rmSync(OUT, { recursive: true, force: true })
  fs.mkdirSync(OUT, { recursive: true })

  fs.mkdirSync(path.join(OUT, 'img'), { recursive: true })
  const images = await buildImages((config.build && config.build.imageWidths) || [480, 800, 1200], (config.build && config.build.jpgFallback) || [])
  const scripts = await buildScripts()
  const css = buildCss()
  const inlineCss = !config.build || config.build.inlineCss !== false
  let styles
  if (inlineCss) {
    styles = `<style>${css}</style>`
  } else {
    const url = `assets/site.${hash(css)}.css`
    write(path.join(OUT, url), css)
    styles = `<link rel="stylesheet" href="${link(url)}">`
  }
  copyDir(path.join(SITE, 'fonts'), path.join(OUT, 'fonts'))
  copyDir(path.join(SITE, 'static'), OUT)

  const icons = {}
  for (const file of list(path.join(SITE, 'icons'), f => f.endsWith('.svg'))) {
    icons[path.basename(file, '.svg')] = read(file).trim()
  }

  const partials = {}
  for (const file of list(path.join(SITE, 'partials'), f => f.endsWith('.html'))) {
    partials[path.basename(file, '.html')] = read(file)
  }
  const layouts = {}
  for (const file of list(path.join(SITE, 'layouts'), f => f.endsWith('.html'))) {
    layouts[path.basename(file, '.html')] = read(file)
  }

  const helpers = makeHelpers({ images, scripts, icons })
  const logo = images[config.site.logoImage] ? `${config.site.url}/${images[config.site.logoImage].variants.slice(-1)[0].url}` : undefined
  const ogImage = `${config.site.url}/${config.site.ogImage || 'og-image.png'}`

  const pages = []
  const placeholders = new Map()
  const seen = { title: new Map(), description: new Map() }

  for (const file of list(path.join(SITE, 'pages'), f => f.endsWith('.html'))) {
    const { meta, body } = frontMatter(read(file), path.relative(ROOT, file))
    const { url, out } = pagePath(file)
    const page = { ...meta, path: url, noindex: meta.noindex === 'true' || url === '/404.html' }
    page.canonical = `${config.site.url}${url}`

    for (const key of ['title', 'description']) {
      if (page[key] && seen[key].has(page[key])) warn(`${url}: same ${key} as ${seen[key].get(page[key])}`)
      seen[key].set(page[key], url)
    }

    const context = {
      ...config,
      forms,
      data,
      page,
      mode: DEV ? 'development' : 'production',
      basePath: BASE,
      // Only the profile links that are real URLs (not placeholders), for {{#if profileLinks.x}}
      profileLinks: Object.fromEntries(Object.entries(config.business.profiles || {}).filter(([, url]) => url && !isPlaceholder(url))),
      styles,
      schema: buildSchema(config, page, { logo, image: ogImage })
    }

    const content = render(body, context, { partials, helpers })
    const layout = layouts[page.layout || 'base']
    if (!layout) throw new Error(`${url}: no layout "${page.layout || 'base'}" in site/layouts`)
    let html = render(layout, { ...context, content }, { partials, helpers })

    // Comments in templates are notes for maintainers; visitors don't need them
    html = html.replace(/<!--(?!\[if)[\s\S]*?-->/g, '').replace(/\n\s*\n+/g, '\n')

    const found = findPlaceholders(html.replace(/<script\b[\s\S]*?<\/script>/gi, ''))
    for (const item of found) {
      if (!placeholders.has(item)) placeholders.set(item, new Set())
      placeholders.get(item).add(url)
    }
    html = markPlaceholders(html)

    checkPage(page, html)
    write(path.join(OUT, out), html)
    pages.push(page)
  }

  write(path.join(OUT, 'sitemap.xml'), sitemap(config, pages))
  write(path.join(OUT, 'robots.txt'), robots(config))
  write(path.join(OUT, '_redirects'), redirects(config))
  write(path.join(OUT, '_headers'), headers())
  if (config.site.cname && !DEV) write(path.join(OUT, 'CNAME'), `${config.site.cname}\n`)
  // GitHub Pages: serve files and folders as they are (no Jekyll processing)
  write(path.join(OUT, '.nojekyll'), '')

  // Report
  const log = console.log // eslint-disable-line no-console
  log(`Built ${pages.length} pages into ${path.relative(ROOT, OUT) || '.'} (${DEV ? 'development' : 'production'}, base path ${BASE}) in ${Date.now() - started}ms`)
  if (placeholders.size) {
    log(`\nPlaceholders on the pages (${placeholders.size}), highlighted in yellow until filled in:`)
    for (const [item, urls] of placeholders) log(`  ${item}  (${[...urls].join(', ')})`)
  }
  if (warnings.length) log(`\nWarnings (${warnings.length}):\n  ${warnings.join('\n  ')}`)

  return { pages, placeholders, warnings }
}

if (require.main === module) {
  build().catch(error => {
    console.error(`\nBuild failed: ${error.message}`) // eslint-disable-line no-console
    process.exit(1)
  })
}

module.exports = { build, link, frontMatter, redirects, sitemap }
