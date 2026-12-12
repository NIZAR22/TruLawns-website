// Shared helpers for the quote-form e2e tests
const fs = require('fs')
const os = require('os')
const path = require('path')
const { expect } = require('@playwright/test')

const ENDPOINT = 'https://forms.madebysadegh.work/submit'
const TEST_KEY = '1x00000000000000000000AA'

const PROPERTY_TYPES = ['Home', 'HOA / common areas', 'Apartment complex', 'Retail or office', 'Rental home(s)', 'Other']
const METHODS = ['Call', 'Text', 'Email']
// 6 residential services plus the commercial one
const SERVICES = ['Lawn care and mowing', 'Hedge and shrub trimming', 'Tree and palm trimming', 'Mulch installation', 'Yard cleanups and leaf removal', 'Sod installation', 'Recurring commercial maintenance']

// The Worker lets one visitor post 5 times a minute (every post counts, even
// blocked ones), so space posts out a little. The time is kept in a file because
// Playwright may restart its worker process after a failure.
const STAMP = path.join(os.tmpdir(), 'trulawns-e2e-last-post.txt')
const GAP_MS = 1200
async function throttle () {
  let last = 0
  try { last = Number(fs.readFileSync(STAMP, 'utf8')) || 0 } catch (e) { /* first post */ }
  const wait = last + GAP_MS - Date.now()
  if (wait > 0) await new Promise(resolve => setTimeout(resolve, wait))
  fs.writeFileSync(STAMP, String(Date.now()))
}

/** Opens the quote page and refuses to continue unless it is a TEST-key preview build */
async function openQuote (page, search = '') {
  await page.goto('/quote/' + search)
  const key = await page.locator('.cf-turnstile').getAttribute('data-sitekey')
  expect(key, 'This page does not use the Turnstile TEST key. Run the tests only against a preview built with it, never against production.').toBe(TEST_KEY)
  return page.locator('form[data-quote-form]')
}

/** Waits for the (test) Turnstile widget to hand out its token and for the 3-second fill time to pass */
async function ready (page) {
  await expect(page.locator('input[name="cf-turnstile-response"]')).toHaveValue(/.+/, { timeout: 30000 })
  await page.waitForTimeout(3300)
}

async function fillForm (page, v) {
  const form = page.locator('form[data-quote-form]')
  if (v.name !== undefined) await form.locator('[name="name"]').fill(v.name)
  if (v.method) await form.getByRole('radio', { name: v.method, exact: true }).check()
  if (v.phone !== undefined) await form.locator('[name="phone"]').fill(v.phone)
  if (v.email !== undefined) await form.locator('[name="email"]').fill(v.email)
  if (v.type) await form.getByRole('radio', { name: v.type, exact: true }).check()
  if (v.address !== undefined) await form.locator('[name="address"]').fill(v.address)
  for (const s of v.services || []) await form.getByRole('checkbox', { name: s, exact: true }).check()
  if (v.message !== undefined) await form.locator('[name="message"]').fill(v.message)
}

const VALID = { name: 'E2E Test', method: 'Text', phone: '3215550100', type: 'Home', address: '1 Test Way, Palm Bay' }

/** Presses send and returns the Worker's JSON reply (or null if the page never posted) */
async function send (page, { expectPost = true } = {}) {
  const form = page.locator('form[data-quote-form]')
  if (!expectPost) {
    let posted = false
    const watch = req => { if (req.url().startsWith(ENDPOINT)) posted = true }
    page.on('request', watch)
    await form.locator('[type="submit"]').click()
    await page.waitForTimeout(1500)
    page.off('request', watch)
    expect(posted, 'nothing should be sent').toBe(false)
    return null
  }
  await throttle()
  const reply = page.waitForResponse(r => r.url().startsWith(ENDPOINT) && r.request().method() === 'POST')
  await form.locator('[type="submit"]').click()
  const res = await reply
  return res.json()
}

module.exports = { ENDPOINT, TEST_KEY, PROPERTY_TYPES, METHODS, SERVICES, GAP_MS, throttle, openQuote, ready, fillForm, send, VALID }
