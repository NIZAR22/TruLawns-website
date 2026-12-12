/**
 * @jest-environment node
 *
 * Builds the site into a temp folder and checks the SEO and consistency
 * rules on the output: one h1, unique titles, canonical links, valid
 * structured data, the same phone number everywhere, no street address,
 * every page linking to both service pages and the quote form.
 */
const { execFileSync } = require('child_process')
const fs = require('fs')
const os = require('os')
const path = require('path')
const config = require('../site.config')
const { render } = require('../build/render')

const out = fs.mkdtempSync(path.join(os.tmpdir(), 'site-build-'))
const pages = {}

beforeAll(() => {
  execFileSync(process.execPath, ['build/build.js', '--dev', '--out', out], { cwd: path.join(__dirname, '..'), stdio: 'pipe' })
  for (const url of ['/', '/residential/', '/commercial/', '/quote/', '/contact/']) {
    pages[url] = fs.readFileSync(path.join(out, url, 'index.html'), 'utf8')
  }
  pages['/404.html'] = fs.readFileSync(path.join(out, '404.html'), 'utf8')
}, 60000)

afterAll(() => fs.rmSync(out, { recursive: true, force: true }))

const text = html => html.replace(/<script\b[\s\S]*?<\/script>|<style\b[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ')

test('every page has one h1, a title, a description and a canonical link', () => {
  for (const [url, html] of Object.entries(pages)) {
    expect([url, (html.match(/<h1[\s>]/g) || []).length]).toEqual([url, 1])
    expect(html).toMatch(/<title>[^<]{10,}<\/title>/)
    expect(html).toMatch(/<meta name="description" content="[^"]{50,}">/)
    expect(html).toContain(`<link rel="canonical" href="${config.site.url}${url}">`)
    expect(html).toContain('<meta property="og:title"')
  }
})

test('titles and descriptions are unique', () => {
  const titles = Object.values(pages).map(h => h.match(/<title>([^<]*)/)[1])
  const descriptions = Object.values(pages).map(h => h.match(/name="description" content="([^"]*)/)[1])
  expect(new Set(titles).size).toBe(titles.length)
  expect(new Set(descriptions).size).toBe(descriptions.length)
})

test('structured data is a LocalBusiness with both services and no street address', () => {
  for (const html of Object.values(pages)) {
    const json = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])
    const business = json['@graph'].find(n => n['@type'] === 'LocalBusiness')
    expect(business).toMatchObject({ name: 'TruLawns', telephone: '+13215497011', email: 'info@trulawnsfl.com', url: `${config.site.url}/` })
    expect(business.address).toEqual({ '@type': 'PostalAddress', addressLocality: 'Palm Bay', addressRegion: 'FL', addressCountry: 'US' })
    expect(business.areaServed.map(a => a.name)).toEqual(
      ['Palm Bay', 'West Melbourne', 'Melbourne', 'Eau Gallie', 'Bayside Lakes', 'Malabar', 'Lockmar', 'Indialantic', 'Melbourne Beach'].map(t => `${t}, FL`))
    expect(business.openingHoursSpecification).toEqual([{
      '@type': 'OpeningHoursSpecification',
      dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
      opens: '07:00',
      closes: '17:00'
    }])
    expect(business.foundingDate).toBe('2018')
    expect(business.sameAs).toEqual([
      'https://maps.google.com/?cid=520029233792735978',
      'https://www.facebook.com/p/TruLawns-Turf-And-Landscape-100054260558104/'
    ])
    expect(business).not.toHaveProperty('aggregateRating')
    // Placeholders never reach search engines
    expect(JSON.stringify(json)).not.toMatch(/\[TIM:|TODO/)
    const services = json['@graph'].filter(n => n['@type'] === 'Service').map(s => s.name)
    expect(services).toEqual(['Residential lawn care', 'Commercial lawn care'])
  }
})

test('the street address appears nowhere in the built site', () => {
  const all = fs.readdirSync(out, { recursive: true })
    .filter(f => /\.(html|xml|txt|js)$/.test(f) || f === '_redirects')
    .map(f => fs.readFileSync(path.join(out, f), 'utf8')).join('\n')
  expect(all).not.toContain(config.business.address.street)
  expect(all).not.toContain('Wavecrest')
  expect(all).not.toMatch(/google\.com\/maps/)
})

test('the phone number is written one way everywhere', () => {
  for (const html of Object.values(pages)) {
    const visible = text(html)
    // Any other spelling of the same number: 321-549-7011, 321.549.7011, 3215497011 …
    const variants = visible.match(/\(?321\)?[\s.-]*549[\s.-]*7011/g) || []
    for (const v of variants) expect(v).toBe('(321) 549-7011')
    expect(html).toContain('href="tel:+13215497011"')
    expect(html).toContain('href="sms:+13215497011"')
    expect(html).toContain('href="mailto:info@trulawnsfl.com"')
  }
})

test('every page links to both service pages and the quote form', () => {
  for (const html of Object.values(pages)) {
    expect(html).toContain('href="/residential/"')
    expect(html).toContain('href="/commercial/"')
    expect(html).toContain('href="/quote/"')
  }
})

test('images are WebP with width, height and alt text', () => {
  for (const page of Object.values(pages)) {
    // A <picture> serves WebP from its <source>; its <img> is the JPG fallback
    const pictures = page.match(/<picture>[\s\S]*?<\/picture>/g) || []
    for (const picture of pictures) expect(picture).toMatch(/<source type="image\/webp"/)
    const html = page.replace(/<picture>[\s\S]*?<\/picture>/g, '')
    for (const img of html.match(/<img\b[^>]*>/g) || []) {
      expect(img).toMatch(/src="[^"]+\.webp"/)
      expect(img).toMatch(/width="\d+" height="\d+"/)
      expect(img).toMatch(/alt="[^"]+"/)
    }
  }
})

test('nothing mentions an AI receptionist, 24/7 answering or Facebook posting', () => {
  for (const html of Object.values(pages)) {
    expect(text(html)).not.toMatch(/receptionist|24\/7|\bAI\b|answering service|facebook post/i)
  }
})

test('confirmed facts show on the pages; contracts are never mentioned', () => {
  expect(text(pages['/'])).toContain('Serving Brevard since 2018')
  // Hours: the time range is kept on one line; "Closed..." goes on its own line
  for (const url of ['/contact/', '/']) {
    expect(text(pages[url]).replace(/\s+/g, ' ')).toContain('Monday–Friday, 7:00 AM–5:00 PM Closed Saturday and Sunday')
    expect(pages[url]).toContain('<span class="nowrap">7:00 AM–5:00 PM</span>')
  }
  expect(text(pages['/commercial/'])).toContain('Schedules set around your property')
  for (const html of Object.values(pages)) {
    // Tim's residential copy says "no contracts ever"; no other contract wording is allowed
    expect(text(html).replace(/no contracts( ever)?/gi, '')).not.toMatch(/contract|agreement|\d+ years/i)
    expect(text(html)).not.toMatch(/confirm towns|business hours|years in business|mowing schedule|visit frequency|contract terms/)
  }
})

test('old-site URLs redirect 301, with and without the trailing slash', () => {
  const lines = fs.readFileSync(path.join(out, '_redirects'), 'utf8').split(/\r?\n/)
  for (const rule of ['/contact-us/ /contact/ 301', '/contact-us /contact/ 301', '/locations/lawn-care-fl /services/lawn-care/ 301', '/about-us / 301']) {
    expect(lines).toContain(rule)
  }
  expect(lines.filter(l => l.startsWith('/') && l.endsWith(' 301'))).toHaveLength(62)
  // nginx copy: one rule per old page
  expect(lines.filter(l => l.startsWith('# location '))).toHaveLength(31)
})

test('sitemap lists every page but the 404; robots and redirects files exist', () => {
  const sitemap = fs.readFileSync(path.join(out, 'sitemap.xml'), 'utf8')
  expect((sitemap.match(/<loc>/g) || []).length).toBe(29)
  expect(sitemap).toContain('/locations/melbourne-fl/')
  expect(sitemap).toContain('/services/lawn-care/')
  expect(sitemap).not.toContain('404')
  expect(fs.existsSync(path.join(out, 'robots.txt'))).toBe(true)
  expect(fs.readFileSync(path.join(out, '_redirects'), 'utf8')).toContain('nginx')
})

test('only the quote page loads JavaScript: Turnstile, quote-form and mbs-form', () => {
  for (const [url, html] of Object.entries(pages)) {
    const scripts = (html.match(/<script src="[^"]*"/g) || []).map(s => s.replace(/^<script src="|"$/g, ''))
    if (url !== '/quote/') {
      expect([url, scripts]).toEqual([url, []])
      continue
    }
    expect(scripts).toHaveLength(3)
    expect(scripts).toContain('https://challenges.cloudflare.com/turnstile/v0/api.js')
    expect(scripts.some(s => /\/assets\/quote-form\.[0-9a-f]+\.js$/.test(s))).toBe(true)
    expect(scripts.some(s => /\/assets\/mbs-form\.[0-9a-f]+\.js$/.test(s))).toBe(true)
  }
})

test('the quote form posts to mbs-forms with the light Turnstile box', () => {
  const html = pages['/quote/']
  expect(html).toMatch(/<form[^>]*data-mbs-form[^>]*>/)
  expect(html).toContain('data-client="tru-lawns"')
  expect(html).toContain('data-endpoint="https://forms.madebysadegh.work/submit"')
  expect(html).toMatch(/class="cf-turnstile[^"]*" data-sitekey="0x4AAAAAAGaQnJap5qecygwR" data-theme="light"/)
  expect(html).toContain('data-mbs-success')
  expect(html).toContain('data-mbs-error')
})

// The old form services. Written split up so a repo-wide search for their
// names finds no leftovers, including this test.
const OLD_FORM_SERVICES = new RegExp(['email', 'js|re', 'captcha'].join(''), 'i')

test('nothing in the built site mentions the old form services', () => {
  const files = fs.readdirSync(out, { recursive: true }).filter(f => /\.(html|js|txt|xml)$/.test(f) || f === '_redirects' || f === '_headers')
  for (const file of files) {
    expect([file, OLD_FORM_SERVICES.test(fs.readFileSync(path.join(out, file), 'utf8'))]).toEqual([file, false])
  }
})

describe('template renderer', () => {
  test('escapes values, loops, conditions and else', () => {
    const out = render('{{#each list}}{{#if @index}}, {{/if}}{{this.name}}{{/each}}|{{#if missing}}yes{{else}}no{{/if}}|{{raw}}|{{{raw}}}', {
      list: [{ name: 'A' }, { name: 'B&C' }],
      raw: '<b>'
    })
    expect(out).toBe('A, B&amp;C|no|&lt;b&gt;|<b>')
  })
})

test('the reviews link goes to the Google Business Profile on every page with reviews', () => {
  for (const url of ['/', '/residential/', '/commercial/']) {
    expect(pages[url]).toContain('href="https://maps.google.com/?cid=520029233792735978"')
    expect(text(pages[url])).toContain('Read all our reviews on Google')
  }
})

test('no [TIM: ...] placeholder is left on any page', () => {
  for (const [url, html] of Object.entries(pages)) {
    expect([url, /\[TIM:/.test(html)]).toEqual([url, false])
  }
})

test('the footer credit links out with rel and UTM parameters, and renders nothing without config', () => {
  for (const html of Object.values(pages)) {
    const link = html.match(/<a href="([^"]*)" rel="([^"]*)" target="_blank">Made By Sadegh/)
    expect(link).not.toBeNull()
    expect(link[2]).toBe('noopener nofollow')
    const url = new URL(link[1].replace(/&amp;/g, '&'))
    expect(url.origin + url.pathname).toBe('https://madebysadegh.work/')
    expect(Object.fromEntries(url.searchParams)).toEqual({ utm_source: 'trulawnsfl', utm_medium: 'footer', utm_campaign: 'credit' })
    expect(html).toContain('Designed and cared for by')
    expect(html.match(/<p class="site-footer__credit">[\s\S]*?<\/p>/)[0]).not.toContain('Palm Bay')
    expect(html).toMatch(/Made By Sadegh<span class="visually-hidden"> \(opens in a new tab\)<\/span>/)
  }
  const footer = fs.readFileSync(path.join(__dirname, '../site/partials/footer.html'), 'utf8')
  const base = { business: { areaServed: [], address: {}, phone: {}, profiles: {} }, data: {}, page: { path: '/' } }
  const helpers = { year: () => '2026', link: ([u]) => u, icon: () => '', utmUrl: ([u]) => u }
  const partials = { hours: '' }
  expect(render(footer, { ...base, credit: null }, { partials, helpers })).not.toContain('site-footer__credit')
  expect(render(footer, base, { partials, helpers })).not.toContain('site-footer__credit')
})

test('the commercial quote button goes to /quote/ with nothing preselected', () => {
  expect(pages['/commercial/']).toMatch(/<a class="btn btn-gold btn-lg" href="\/quote\/">Request a commercial quote/)
  expect(pages['/commercial/']).not.toContain('property_type=Commercial')
})

describe('Turnstile test key (form tests only)', () => {
  const build = env => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'site-key-'))
    try {
      execFileSync(process.execPath, ['build/build.js', '--dev', '--out', dir], { cwd: path.join(__dirname, '..'), stdio: 'pipe', env: { ...process.env, CF_PAGES_BRANCH: '', E2E_TURNSTILE_TEST_KEY: '', ...env } })
      return fs.readFileSync(path.join(dir, 'quote/index.html'), 'utf8')
    } finally { fs.rmSync(dir, { recursive: true, force: true }) }
  }
  const key = html => html.match(/data-sitekey="([^"]*)"/)[1]

  test('a normal build uses the real site key', () => {
    expect(key(build({}))).toBe(config.forms.quote.turnstileSiteKey)
    expect(key(build({ CF_PAGES_BRANCH: 'final-polish' }))).toBe(config.forms.quote.turnstileSiteKey)
  })
  test('E2E_TURNSTILE_TEST_KEY=1 on a preview build uses the always-pass test key', () => {
    expect(key(build({ E2E_TURNSTILE_TEST_KEY: '1', CF_PAGES_BRANCH: 'some-preview' }))).toBe('1x00000000000000000000AA')
    expect(key(build({ CF_PAGES_BRANCH: 'e2e-tests' }))).toBe('1x00000000000000000000AA')
  })
  test('the test key can never be built for main', () => {
    expect(() => build({ E2E_TURNSTILE_TEST_KEY: '1', CF_PAGES_BRANCH: 'main' })).toThrow()
    expect(() => build({ E2E_TURNSTILE_TEST_KEY: '1', NODE_ENV: 'production' })).toThrow()
  })
  test('the real key is not the test key', () => {
    expect(config.forms.quote.turnstileSiteKey).not.toMatch(/^1x0+AA$/)
  })
})

test('every page has a canonical link on the production domain; *.pages.dev is noindex', () => {
  for (const [url, html] of Object.entries(pages)) {
    expect(html).toContain(`<link rel="canonical" href="https://trulawnsfl.com${url}">`)
  }
  const headers = fs.readFileSync(path.join(out, '_headers'), 'utf8')
  expect(headers).toMatch(/https:\/\/:project\.pages\.dev\/\*\n {2}X-Robots-Tag: noindex/)
  expect(headers).toMatch(/https:\/\/:version\.:project\.pages\.dev\/\*\n {2}X-Robots-Tag: noindex/)
  const four = fs.readFileSync(path.join(out, '404.html'), 'utf8')
  expect(four).toContain('<link rel="canonical" href="https://trulawnsfl.com/404.html">')
  expect(fs.readFileSync(path.join(out, 'sitemap.xml'), 'utf8')).not.toMatch(/pages\.dev|404/)
})

test('the email on every page is info@trulawnsfl.com (header, footer, contact bar)', () => {
  for (const [url, html] of Object.entries(pages)) {
    expect([url, html.includes('href="mailto:info@trulawnsfl.com"')]).toEqual([url, true])
    expect([url, /gmail\.com/i.test(html)]).toEqual([url, false])
  }
  expect(text(pages['/contact/'])).toContain('info@trulawnsfl.com')
})

test('home hero: banner, headline, trust line, Free Estimate as the one button, badges', () => {
  const html = pages['/']
  const picture = html.match(/<picture>[\s\S]*?<\/picture>/)[0]
  // WebP in every size, a JPG for old browsers; loads first and never shifts
  expect(picture).toMatch(/<source type="image\/webp" srcset="[^"]*hero-banner-480\.webp 480w[^"]*hero-banner-1376\.webp 1376w"/)
  expect(picture).toContain('src="/img/hero-banner.jpg"')
  expect(picture).toContain('width="1376" height="692"')
  expect(picture).toContain('fetchpriority="high"')
  expect(picture).not.toContain('loading="lazy"')
  expect(fs.existsSync(path.join(out, 'img/hero-banner.jpg'))).toBe(true)

  const words = text(html).replace(/\s+/g, ' ')
  expect(words).toContain('Expert Lawn Care in Palm Bay, FL')
  expect(words).toContain('Clear communication · Consistent crews · Managed on site')
  expect(words).toContain('Insured · Homes, Businesses &amp; HOAs · Free Estimates')
  expect(html).toMatch(/<a class="btn btn-gold btn-xl hero__cta" href="\/quote\/">[\s\S]*?Free Estimate<\/a>/)
  // Calling stays in the header and the phone action bar, not in the hero
  const actions = html.match(/<div class="hero__actions">[\s\S]*?<\/div>/)[0]
  expect(actions.match(/<a /g)).toHaveLength(1)
  expect((html.match(/<h1[\s>]/g) || []).length).toBe(1)
  // The crew / Yard of the Month photo is gone
  expect(html).not.toContain('crew-hoa-yard')
})

// The whole page source: text, meta descriptions, alt text and structured data
test('no licensing claims, owner name, founder or absolute promises on any page', () => {
  for (const [url, html] of Object.entries(pages)) {
    const found = html.match(/licens|\bTim\b|Jackson|\bowner|founder|same crew|every job|guarantee/gi)
    expect([url, found]).toEqual([url, null])
  }
})

test('footer: Facebook is in Get in touch after the email; not in the brand column or the bottom row', () => {
  for (const html of Object.values(pages)) {
    const footer = html.slice(html.indexOf('<footer'))
    const brand = footer.match(/<div class="site-footer__brand">[\s\S]*?<\/div>/)[0]
    expect(brand).toContain('Insured')
    expect(brand).not.toContain('Facebook')
    const touch = footer.match(/<h2 class="site-footer__heading">Get in touch<\/h2>[\s\S]*?<\/ul>/)[0]
    expect(touch.indexOf('TruLawns on Facebook')).toBeGreaterThan(touch.indexOf('mailto:info@trulawnsfl.com'))
    expect(touch.indexOf('TruLawns on Facebook')).toBeLessThan(touch.indexOf('Palm Bay, FL'))
    expect(touch).toMatch(/<li><a href="https:\/\/www\.facebook\.com[^"]*" rel="noopener" target="_blank">[\s\S]*TruLawns on Facebook<span class="visually-hidden"> \(opens in a new tab\)<\/span><\/a><\/li>/)
    const base = footer.match(/<div class="wrap site-footer__base">[\s\S]*?<\/div>/)[0]
    expect(base).not.toContain('Facebook')
    expect(base.match(/<p[ >]/g)).toHaveLength(2)
    expect(base.indexOf('© ')).toBeLessThan(base.indexOf('Designed and cared for by'))
  }
})

// ---- Town and service landing pages -----------------------------------------

const walk = dir => fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry =>
  entry.isDirectory() ? walk(path.join(dir, entry.name)) : [path.join(dir, entry.name)])
const landing = () => walk(out)
  .filter(file => /[\\/](locations|services)[\\/](.+[\\/])?index\.html$/.test(file))
  .map(file => ({ url: '/' + path.relative(out, file).replace(/\\/g, '/').replace(/index\.html$/, ''), html: fs.readFileSync(file, 'utf8') }))
const mainText = html => text((html.match(/<main[\s\S]*?<\/main>/) || [''])[0].replace(/<svg[\s\S]*?<\/svg>/g, ''))
const words = html => mainText(html).split(/\s+/).filter(Boolean).length

test('15 landing pages: 7 towns, 6 services and 2 hubs', () => {
  const urls = landing().map(p => p.url).sort()
  const expected = [
    '/locations/', '/services/',
    ...config.landing.towns.map(t => t.path),
    ...config.landing.services.map(s => s.path)
  ].sort()
  expect(urls).toEqual(expected)
})

test('landing pages: one h1, unique title (60 max), description (155 max), canonical, copy length', () => {
  const titles = new Set()
  for (const { url, html } of landing()) {
    expect((html.match(/<h1[\s>]/g) || []).length).toBe(1)
    const title = html.match(/<title>(.*?)<\/title>/)[1]
    const description = html.match(/<meta name="description" content="(.*?)"/)[1]
    expect(title.length).toBeLessThanOrEqual(60)
    expect(description.length).toBeLessThanOrEqual(155)
    expect(titles.has(title)).toBe(false)
    titles.add(title)
    expect(html).toContain(`<link rel="canonical" href="https://trulawnsfl.com${url}">`)
    expect(words(html)).toBeGreaterThanOrEqual(350)
    expect(words(html)).toBeLessThanOrEqual(600)
  }
})

test('landing pages: quote link, phone link, no banned wording, no street address', () => {
  for (const { html } of landing()) {
    expect(html).toContain('href="/quote/"')
    expect(html).toContain('href="tel:+13215497011"')
    const t = text(html).replace(/no contracts( ever| to sign)?/gi, '')
    expect(t).not.toMatch(/licensed|Tru Lawns|contract|agreement|guarantee|always|every time|same crew/i)
    expect(html).not.toMatch(/\d+\s+[A-Z][a-z]+\s+(Street|St\.|Avenue|Ave\.|Road|Rd\.|Boulevard|Blvd)/)
  }
})

test('town pages link every service; service pages link every town; hubs link all', () => {
  const pagesByUrl = Object.fromEntries(landing().map(p => [p.url, p.html]))
  for (const town of config.landing.towns) {
    for (const service of config.landing.services) expect(pagesByUrl[town.path]).toContain(`href="${service.path}"`)
  }
  for (const service of config.landing.services) {
    for (const town of config.landing.towns) expect(pagesByUrl[service.path]).toContain(`href="${town.path}"`)
  }
  for (const town of config.landing.towns) expect(pagesByUrl['/locations/']).toContain(`href="${town.path}"`)
  for (const service of config.landing.services) expect(pagesByUrl['/services/']).toContain(`href="${service.path}"`)
})

test('landing pages: valid JSON-LD with breadcrumbs, scoped areaServed and no ratings', () => {
  for (const { url, html } of landing()) {
    const raw = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]
    const graph = JSON.parse(raw)['@graph']
    expect(raw).not.toMatch(/aggregateRating|review/i)
    const crumbs = graph.find(n => n['@type'] === 'BreadcrumbList')
    expect(crumbs.itemListElement.length).toBe(url === '/locations/' || url === '/services/' ? 2 : 3)
    const business = graph.find(n => n['@type'] === 'LocalBusiness')
    const town = config.landing.towns.find(t => t.path === url)
    if (town) expect(business.areaServed).toEqual([{ '@type': 'City', name: town.label }])
    const service = config.landing.services.find(s => s.path === url)
    if (service) {
      const node = graph.find(n => n['@id'] === `https://trulawnsfl.com${url}#service`)
      expect(node.provider).toEqual({ '@id': 'https://trulawnsfl.com/#business' })
      expect(node.areaServed).toHaveLength(7)
    }
  }
})

test('redirects: no source is a real page, and every target is a real page (one hop)', () => {
  const built = new Set(Object.keys(pages).concat(landing().map(p => p.url), tipPages().map(p => p.url)))
  for (const rule of config.redirects) {
    const from = rule.from.endsWith('/') ? rule.from : rule.from + '/'
    expect(built.has(from)).toBe(false)
    expect(built.has(rule.to)).toBe(true)
  }
})

// ---- Lawn tips ------------------------------------------------------------------

const tipPages = () => walk(path.join(out, 'tips')).filter(f => f.endsWith('index.html'))
  .map(file => ({ url: '/' + path.relative(out, file).replace(/\\/g, '/').replace(/index\.html$/, ''), html: fs.readFileSync(file, 'utf8') }))

test('tips: hub and 8 articles, each with one h1, unique title, canonical, Article and breadcrumb JSON-LD', () => {
  const pagesByUrl = tipPages()
  expect(pagesByUrl.map(p => p.url).sort()).toEqual(['/tips/', ...config.landing.tips.map(t => t.path)].sort())
  const titles = new Set()
  for (const { url, html } of pagesByUrl) {
    expect((html.match(/<h1[\s>]/g) || []).length).toBe(1)
    const title = html.match(/<title>(.*?)<\/title>/)[1]
    expect(title.replace(/&#39;/g, "'").length).toBeLessThanOrEqual(60)
    expect(titles.has(title)).toBe(false)
    titles.add(title)
    expect(html.match(/name="description" content="(.*?)"/)[1].length).toBeLessThanOrEqual(155)
    expect(html).toContain(`<link rel="canonical" href="https://trulawnsfl.com${url}">`)
    expect(html).not.toMatch(/noindex/)
    const raw = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]
    expect(raw).not.toMatch(/aggregateRating|review|FAQPage/i)
    const graph = JSON.parse(raw)['@graph']
    expect(graph.some(n => n['@type'] === 'BreadcrumbList')).toBe(true)
    if (url !== '/tips/') {
      const article = graph.find(n => n['@type'] === 'Article')
      expect(article.author).toEqual({ '@id': 'https://trulawnsfl.com/#business' })
      expect(article.datePublished).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      expect(words(html)).toBeGreaterThanOrEqual(600)
      expect(words(html)).toBeLessThanOrEqual(900)
      expect(html).toContain('href="/quote/"')
      expect(html).toMatch(/href="\/services\/[a-z-]+\/"/)
      expect(html).toMatch(/Updated [A-Z][a-z]+ \d{4}/)
    }
    const t = text(html).replace(/no contracts( ever| to sign)?/gi, '')
    expect(t).not.toMatch(/licensed|Tru Lawns|contract|agreement|guarantee|always|every time|same crew/i)
  }
})

test('tips: linked from the footer only (not the header, not the home page body)', () => {
  const body = html => html.match(/<main[\s\S]*?<\/main>/)[0]
  const header = html => html.match(/<header[\s\S]*?<\/header>/)[0]
  expect(pages['/']).toContain('<li><a href="/tips/">Lawn tips</a></li>')
  expect((pages['/'].match(/href="\/tips\/"/g) || []).length).toBe(1)
  expect(header(pages['/'])).not.toContain('/tips/')
  expect(body(pages['/'])).not.toContain('/tips/')
  for (const html of Object.values(pages)) expect(header(html)).not.toContain('/tips/')
})

test('service pages carry a tip line that links to an article', () => {
  for (const service of config.landing.services) {
    const html = landing().find(p => p.url === service.path).html
    expect(html).toMatch(/Helpful tip: <a href="\/tips\/[a-z-]+\/">/)
  }
})
