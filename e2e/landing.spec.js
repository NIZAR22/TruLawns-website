// Content, SEO and redirect checks for every page and every old URL. Read-only
// (no form posts), so it can run against any preview, e.g.
//   E2E_URL=https://seo-pages.trulawns-website.pages.dev npx playwright test e2e/landing.spec.js
const { test, expect } = require('@playwright/test')
const config = require('../site.config')

// One customer's review is quoted word for word, including how they spelled the name
const VERBATIM = /Tru Lawns lawn care always goes[^<"]*/g

test.describe.configure({ mode: 'serial' })

const landing = ['/locations/', '/services/', ...config.landing.towns.map(t => t.path), ...config.landing.services.map(s => s.path)]
const base = ['/', '/residential/', '/commercial/', '/quote/', '/contact/']
const tips = ['/tips/', ...config.landing.tips.map(t => t.path)]
const all = [...base, ...landing, ...tips]

test('every page returns 200 with one h1, a unique title, a canonical URL and valid JSON-LD', async ({ request }) => {
  const titles = new Set()
  for (const url of all) {
    const res = await request.get(url)
    expect(res.status(), url).toBe(200)
    const html = await res.text()
    expect((html.match(/<h1[\s>]/g) || []).length, url).toBe(1)
    const title = html.match(/<title>(.*?)<\/title>/)[1]
    expect(titles.has(title), `${url} duplicate title`).toBe(false)
    titles.add(title)
    expect(html, url).toMatch(new RegExp(`<link rel="canonical" href="https://trulawnsfl\\.com${url}">`))
    const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
    expect(blocks.length, url).toBeGreaterThan(0)
    for (const block of blocks) expect(() => JSON.parse(block[1]), url).not.toThrow()
    expect(html, url).not.toMatch(/aggregateRating/)
  }
})

test('no "licensed", no "Tru Lawns", no street address, a link to /quote/ on every page', async ({ request }) => {
  for (const url of all) {
    const html = (await (await request.get(url)).text()).replace(VERBATIM, '')
    const visible = html.replace(/<script\b[\s\S]*?<\/script>|<style\b[\s\S]*?<\/style>/g, '')
    expect(visible, url).not.toMatch(/licensed/i)
    expect(html, url).not.toMatch(/Tru Lawns/)
    expect(html, url).not.toMatch(/\d+\s+[A-Z][a-z]+\s+(Street|St\.|Avenue|Ave\.|Road|Rd\.|Boulevard|Blvd)/)
    expect(html, url).toMatch(/href="\/quote\/"/)
  }
})

const repointed = {
  '/good-hedge-plants-for-florida-a-trulawns-guide/': '/tips/florida-hedge-plants/',
  '/searching-for-the-best-shrub-trimming-service-near-me/': '/tips/florida-hedge-plants/',
  '/when-should-you-start-fertilizing-your-florida-lawn/': '/tips/when-to-fertilize-florida-lawn/',
  '/hurricane-season-lawn-prep-7-steps-to-protect-your-yard-before-the-storm/': '/tips/hurricane-season-yard-prep/',
  '/florida-summer-lawn-care-how-to-keep-your-grass-green-when-its-95-degrees/': '/tips/florida-summer-lawn-care/',
  '/native-plants-vs-traditional-landscaping-which-is-better-for-your-palm-bay-property/': '/tips/native-vs-traditional-landscaping/',
  '/sod-installation-in-palm-bay-everything-you-need-to-succeed/': '/tips/new-sod-guide/',
  '/10-reasons-your-palm-bay-lawn-isnt-thriving-and-how-professional-mowing-service-fixes-it/': '/tips/why-your-lawn-isnt-thriving/',
  '/how-to-choose-the-best-lawn-service-in-melbourne-fl-compared-10-things-you-should-know/': '/tips/choosing-a-lawn-service/'
}

test('old URLs: a single 301 to a page that returns 200', async ({ request }) => {
  const dead = [
    '/category/uncategorized/', '/locations/lawn-care-fl/', '/locations/hedge-trimming-fl/',
    '/locations/sod-installation-fl/', '/locations/flower-bed-mulching-fl/', '/high-quality-lawn-care-melbourne-fl/',
    '/sod-installation-in-palm-bay-everything-you-need-to-succeed/',
    '/native-plants-vs-traditional-landscaping-which-is-better-for-your-palm-bay-property/',
    '/10-reasons-your-palm-bay-lawn-isnt-thriving-and-how-professional-mowing-service-fixes-it/',
    '/how-to-choose-the-best-lawn-service-in-melbourne-fl-compared-10-things-you-should-know/'
  ]
  const sources = [...new Set([...config.redirects.map(r => r.from), ...dead, ...dead.map(d => d.replace(/\/$/, ''))])]
  expect(sources.length).toBeGreaterThanOrEqual(62)
  for (const from of sources) {
    const res = await request.get(from, { maxRedirects: 0 })
    expect(res.status(), from).toBe(301)
    const target = new URL(res.headers().location, 'http://x').pathname
    if (repointed[from.replace(/\/$/, '') + '/']) expect(target, from).toBe(repointed[from.replace(/\/$/, '') + '/'])
    const final = await request.get(target, { maxRedirects: 0 })
    expect(final.status(), `${from} -> ${target}`).toBe(200)
  }
})

test('tips: each article links to /quote/ and a service page; footer links /tips/, header and home body do not', async ({ request }) => {
  for (const url of config.landing.tips.map(t => t.path)) {
    const html = await (await request.get(url)).text()
    expect(html, url).toMatch(/href="\/quote\/"/)
    expect(html, url).toMatch(/href="\/services\/[a-z-]+\/"/)
    expect(html, url).not.toMatch(/noindex/)
  }
  const home = await (await request.get('/')).text()
  expect(home.match(/<header[\s\S]*?<\/header>/)[0]).not.toContain('/tips/')
  expect(home.match(/<main[\s\S]*?<\/main>/)[0]).not.toContain('/tips/')
  const footer = home.match(/<footer[\s\S]*?<\/footer>/)[0]
  expect((footer.match(/href="\/tips\/"/g) || []).length).toBe(1)
})
