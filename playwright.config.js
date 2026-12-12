// End-to-end tests for the quote form. They run against a PREVIEW build made
// with the Cloudflare Turnstile TEST key, e.g.
//   E2E_URL=https://e2e-tests.trulawns-website.pages.dev npm run test:e2e
// and never against trulawnsfl.com (the spec refuses). Nothing is emailed: the
// mbs-forms Worker answers {dryRun:true, alert:{...}} for preview origins.
const { defineConfig } = require('@playwright/test')

module.exports = defineConfig({
  testDir: './e2e',
  // One at a time: the Worker allows 5 posts a minute per visitor (see e2e/helpers.js)
  workers: 1,
  fullyParallel: false,
  timeout: 90000,
  expect: { timeout: 15000 },
  reporter: [['list'], ['json', { outputFile: 'test-results/e2e.json' }]],
  use: {
    baseURL: process.env.E2E_URL,
    // Use the installed Chrome so no browser download is needed
    channel: process.env.E2E_CHANNEL || 'chrome',
    trace: 'retain-on-failure'
  },
  projects: [
    { name: 'phone-375', use: { viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true } },
    { name: 'desktop-1280', use: { viewport: { width: 1280, height: 800 } } }
  ]
})
