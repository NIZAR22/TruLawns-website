// End-to-end tests for the quote form against a preview build with the Turnstile
// TEST key. Nothing is emailed: the Worker answers {dryRun:true, alert:{...}}.
const { test, expect, request } = require('@playwright/test')
const { ENDPOINT, PROPERTY_TYPES, METHODS, SERVICES, throttle, openQuote, ready, fillForm, send, VALID } = require('./helpers')

test.beforeAll(() => {
  const url = process.env.E2E_URL || ''
  if (!url) throw new Error('Set E2E_URL to a preview address, e.g. https://e2e-tests.trulawns-website.pages.dev')
  if (/^https?:\/\/(www\.)?trulawnsfl\.com/i.test(url)) throw new Error('Never run the e2e tests against the live site.')
})

const checkedType = page => page.locator('form[data-quote-form] [name="property_type"]:checked')
const success = page => page.locator('[data-mbs-success]')

// ---------------------------------------------------------------------------
test.describe('entry links', () => {
  test('residential "Get a free quote" button preselects Home', async ({ page }) => {
    await page.goto('/residential/')
    await page.locator('.page-hero .btn-gold').click()
    await expect(page).toHaveURL(/\/quote\/\?property_type=Home/)
    await expect(checkedType(page)).toHaveValue('Home')
  })

  test('commercial "Request a commercial quote" button preselects nothing', async ({ page }) => {
    await page.goto('/commercial/')
    await page.locator('.page-hero .btn-gold').click()
    await expect(page).toHaveURL(/\/quote\/?$/)
    await expect(page.locator('form[data-quote-form] [name="property_type"]:checked')).toHaveCount(0)
  })

  const links = [
    ['HOA', 'HOA / common areas'], ['hoa', 'HOA / common areas'], ['Commercial', 'Retail or office'], ['Rental', 'Rental home(s)'],
    ['Apartment complex', 'Apartment complex'], ['Apartment%20complex', 'Apartment complex'], ['Home', 'Home'], ['Other', 'Other'], ['junk', null]
  ]
  for (const [param, expected] of links) {
    test(`?property_type=${param} ${expected ? 'preselects ' + expected : 'preselects nothing'}`, async ({ page }) => {
      await openQuote(page, '?property_type=' + param)
      if (expected) await expect(checkedType(page)).toHaveValue(expected)
      else await expect(page.locator('form[data-quote-form] [name="property_type"]:checked')).toHaveCount(0)
    })
  }
})

// ---------------------------------------------------------------------------
test.describe('every property type x contact method (dry run)', () => {
  for (const type of PROPERTY_TYPES) {
    for (const method of METHODS) {
      test(`${type} / ${method}`, async ({ page }) => {
        await openQuote(page)
        await ready(page)
        const email = 'e2e@example.com'
        await fillForm(page, {
          name: 'E2E Test',
          method,
          type,
          address: '1 Test Way, Palm Bay',
          phone: method === 'Email' ? undefined : '3215550100',
          email: method === 'Email' ? email : undefined,
          services: ['Lawn care and mowing'],
          message: `Dry run: ${type} by ${method}`
        })
        const body = await send(page)
        await expect(success(page)).toBeVisible()
        await expect(success(page)).toContainText('Thanks! We got your request')
        expect(body.ok).toBe(true)
        expect(body.dryRun).toBe(true)
        expect(body.delivered).toBe(true)
        const f = body.alert.fields
        expect(f.property_type).toBe(type)
        expect(f.preferred_contact).toBe(method)
        if (method === 'Email') {
          expect(f.email).toBe(email)
          expect(f.phone || '').toBe('')
          expect(body.alert.replyTo.email).toBe(email)
        } else {
          expect((f.phone || '').replace(/\D/g, '')).toBe('3215550100')
        }
        expect(f.services).toBe('Lawn care and mowing')
        expect(f.message).toBe(`Dry run: ${type} by ${method}`)
        expect(f.address).toBe('1 Test Way, Palm Bay')
        expect(body.alert.subject).toContain('[PREVIEW TEST]')
        expect(body.autoReply.sent).toBe(false)
      })
    }
  }
})

// ---------------------------------------------------------------------------
test.describe('services and message', () => {
  const cases = [['no services', []], ['one service', ['Mulch installation']], ['all 7 services', SERVICES]]
  for (const [label, services] of cases) {
    test(label, async ({ page }) => {
      await openQuote(page)
      await ready(page)
      await fillForm(page, { ...VALID, services })
      const body = await send(page)
      await expect(success(page)).toBeVisible()
      expect(body.ok).toBe(true)
      expect(body.dryRun).toBe(true)
      expect(body.delivered).toBe(true)
      expect((body.alert.fields.services || '')).toBe(services.join(', '))
    })
  }

  test('apostrophes, accents and <b>html</b> come back as plain text', async ({ page }) => {
    const message = 'It\'s Tim\'s yard: café, jalapeño, niño, año <b>html</b> & "quotes" <script>alert(1)</script>'
    await openQuote(page)
    await ready(page)
    await fillForm(page, { ...VALID, name: "Zoë O'Neil", message })
    const body = await send(page)
    await expect(success(page)).toBeVisible()
    expect(body.ok).toBe(true)
    expect(body.dryRun).toBe(true)
    expect(body.delivered).toBe(true)
    expect(body.alert.fields.message).toBe(message)
    expect(body.alert.fields.name).toBe("Zoë O'Neil")
    // The page itself never turns what was typed into markup
    await expect(page.locator('form[data-quote-form] b')).toHaveCount(0)
  })
})

// ---------------------------------------------------------------------------
// Each case: what to fill, which fields get an error, and the message shown.
test.describe('validation: nothing is sent', () => {
  const REQUIRED = 'Please fill this in.'
  const CHOOSE = 'Please choose one.'
  const PHONE = 'Please enter a phone number with area code.'
  const EMAIL = 'Please enter an email address like name@example.com.'
  const base = { ...VALID }
  const cases = [
    ['1. empty form', {}, { name: REQUIRED, preferred_contact: CHOOSE, property_type: CHOOSE, address: REQUIRED }],
    ['2. no name', { ...base, name: '' }, { name: REQUIRED }],
    ['3. no contact method', { ...base, method: undefined }, { preferred_contact: CHOOSE }],
    ['4. no property type', { ...base, type: undefined }, { property_type: CHOOSE }],
    ['5. no address', { ...base, address: '' }, { address: REQUIRED }],
    ['6. Call without a phone', { ...base, method: 'Call', phone: '' }, { phone: REQUIRED }],
    ['7. Text without a phone', { ...base, method: 'Text', phone: '' }, { phone: REQUIRED }],
    ['8. short phone number', { ...base, phone: '555-0100' }, { phone: PHONE }],
    ['9. Email without an email', { ...base, method: 'Email', phone: '', email: '' }, { email: REQUIRED }],
    ['10. bad email address', { ...base, method: 'Email', phone: '', email: 'not-an-email' }, { email: EMAIL }]
  ]
  for (const [label, values, errors] of cases) {
    test(label, async ({ page }) => {
      await openQuote(page)
      await ready(page)
      await fillForm(page, values)
      await send(page, { expectPost: false })
      await expect(success(page)).toBeHidden()
      for (const [field, message] of Object.entries(errors)) {
        await expect(page.locator(`[data-error-for="${field}"]`)).toHaveText(message)
        await expect(page.locator(`[data-error-for="${field}"]`)).toBeVisible()
      }
      // Only the expected fields complain
      const shown = await page.locator('[data-error-for]:not([hidden])').evaluateAll(els => els.map(e => e.getAttribute('data-error-for')).sort())
      expect(shown).toEqual(Object.keys(errors).sort())
      await expect(page.locator('[data-status]')).toContainText('Please fix the highlighted fields.')
    })
  }
})

// ---------------------------------------------------------------------------
test.describe('spam traps: not delivered', () => {
  test('honeypot filled in the page: the Worker drops it (no dry-run alert)', async ({ page }) => {
    await openQuote(page)
    await ready(page)
    await fillForm(page, VALID)
    // A person can't see this field; a bot fills it
    await page.locator('form[data-quote-form] [name="website_url"]').evaluate(el => { el.value = 'http://spam.example' })
    const body = await send(page)
    // The page shows "Thanks!" on purpose, so a bot learns nothing
    await expect(success(page)).toBeVisible()
    expect(body.ok).toBe(true)
    expect(body.delivered).toBe(false)
    expect(body.blocked).toBe('honeypot')
    expect(body.alert, 'a blocked post must not produce an alert').toBeUndefined()
  })

  test('submitting faster than the minimum fill time: the page refuses to send', async ({ page }) => {
    await openQuote(page)
    await expect(page.locator('input[name="cf-turnstile-response"]')).toHaveValue(/.+/, { timeout: 30000 })
    await fillForm(page, VALID)
    // The test widget answers quickly; press send before 3 seconds have passed
    const waited = await page.evaluate(() => performance.now())
    test.skip(waited > 2800, 'the page was already open longer than the minimum fill time')
    await send(page, { expectPost: false })
    await expect(success(page)).toBeHidden()
    await expect(page.locator('[data-status]')).toContainText('That was quick!')
  })

  test('the Worker also drops a too-fast post sent without the page', async ({ browserName }, testInfo) => {
    const origin = new URL(process.env.E2E_URL).origin
    const api = await request.newContext()
    await throttle()
    const res = await api.post(ENDPOINT, {
      headers: { Origin: origin, 'Content-Type': 'application/json' },
      data: { client_id: 'tru-lawns', name: 'E2E Fast', phone: '3215550100', preferred_contact: 'Text', property_type: 'Home', address: '1 Test Way', 'cf-turnstile-response': 'XXXX.DUMMY.TOKEN.XXXX', started_at: String(Date.now()), elapsed_ms: '300', website_url: '' }
    })
    const body = await res.json()
    expect(body.ok).toBe(true)
    expect(body.delivered).toBe(false)
    expect(body.blocked).toBe('too_fast')
    expect(body.alert, 'a blocked post must not produce an alert').toBeUndefined()
    testInfo.annotations.push({ type: 'reply', description: JSON.stringify(body) })
    await api.dispose()
  })

  test('control: the same post at a believable speed IS accepted as a dry run', async () => {
    const origin = new URL(process.env.E2E_URL).origin
    const api = await request.newContext()
    await throttle()
    const res = await api.post(ENDPOINT, {
      headers: { Origin: origin, 'Content-Type': 'application/json' },
      data: { client_id: 'tru-lawns', name: 'E2E Control', phone: '3215550100', preferred_contact: 'Text', property_type: 'Home', address: '1 Test Way', 'cf-turnstile-response': 'XXXX.DUMMY.TOKEN.XXXX', started_at: String(Date.now() - 9000), elapsed_ms: '9000', website_url: '' }
    })
    const body = await res.json()
    expect(body.ok).toBe(true)
    expect(body.dryRun).toBe(true)
    expect(body.delivered).toBe(true)
    await api.dispose()
  })
})
