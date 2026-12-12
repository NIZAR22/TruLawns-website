/**
 * Quote form: the checks in quote-form.js, and what mbs-form.js actually
 * sends to the mbs-forms Worker. Runs in jsdom with the real mbs-form.js and
 * a fake fetch; Turnstile's token is faked with the hidden field it adds.
 */
const fs = require('fs')
const path = require('path')
const QuoteForm = require('../site/js/quote-form')

const ENDPOINT = 'https://forms.madebysadegh.work/submit'

// The form as the build renders it, with the template tags filled in
function formHtml () {
  const partial = fs.readFileSync(path.join(__dirname, '../site/partials/quote-form.html'), 'utf8')
  return partial
    .replace(/<script[\s\S]*?<\/script>/g, '')
    .replace(/\{\{#each data\.services\.residential\}\}[\s\S]*?\{\{\/each\}\}/,
      '<label class="choice"><input type="checkbox" name="services" value="Lawn care and mowing"> Lawn care and mowing</label>' +
      '<label class="choice"><input type="checkbox" name="services" value="Mulch installation"> Mulch installation</label>')
    .replace(/\{\{icon [^}]*\}\}/g, '')
    .replace(/\{\{forms\.quote\.clientId\}\}/, 'tru-lawns')
    .replace(/\{\{forms\.quote\.endpoint\}\}/, ENDPOINT)
    .replace(/\{\{forms\.quote\.turnstileSiteKey\}\}/, 'site_key')
    .replace(/\{\{forms\.quote\.replyPromise\}\}/, 'within 3 business days')
    .replace(/\{\{business\.phone\.display\}\}/g, '(321) 549-7011')
    .replace(/\{\{[^}]*\}\}/g, '')
}

// mbs-form.js is a plain browser script: loading it once defines window.MbsForm
require('../site/js/mbs-form.js')

/**
 * @param {Object} opts
 * @param {string|null} opts.token - Turnstile token (null = Turnstile hasn't finished)
 * @param {number} opts.elapsed - ms since the form appeared
 * @param {Object} opts.response - what the Worker answers
 * @param {boolean} opts.notJson - the Worker answers with something that isn't JSON
 * @param {boolean} opts.networkDown - the request never gets an answer
 */
function setup ({ token = 'turnstile-token', elapsed = 10000, response = { ok: true }, status = 200, notJson = false, networkDown = false, search = '' } = {}) {
  document.body.innerHTML = formHtml()
  const form = document.getElementById('quote-form')
  if (token !== null) {
    const box = form.querySelector('.cf-turnstile')
    box.innerHTML = `<input type="hidden" name="cf-turnstile-response" value="${token}">`
  }
  global.fetch = jest.fn(() => networkDown
    ? Promise.reject(new TypeError('Failed to fetch'))
    : Promise.resolve({ ok: status < 400, json: () => notJson ? Promise.reject(new SyntaxError('Unexpected token <')) : Promise.resolve(response) }))
  window.MbsForm.init()
  // The form "appeared" elapsed ms ago (the Worker's time trap uses this stamp)
  form.querySelector('input[name="started_at"]').value = String(Date.now() - elapsed)
  QuoteForm.init(form, { location: { search } })
  return { form }
}

function fill (form, values) {
  for (const [name, value] of Object.entries(values)) {
    const fields = form.querySelectorAll(`[name="${name}"]`)
    if (fields[0].type === 'radio' || fields[0].type === 'checkbox') {
      fields.forEach(f => { f.checked = [].concat(value).includes(f.value) })
    } else {
      fields[0].value = value
    }
  }
}

async function submit (form) {
  form.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }))
  for (let i = 0; i < 5; i++) await new Promise(resolve => setTimeout(resolve, 0))
}

const sent = () => JSON.parse(global.fetch.mock.calls[0][1].body)
const status = form => form.querySelector('[data-status]').textContent
const errorFor = (form, name) => form.querySelector(`[data-error-for="${name}"]`)

const valid = {
  name: 'Pat Smith',
  preferred_contact: 'Text',
  phone: '(321) 555-0100',
  email: 'pat@example.com',
  property_type: 'Home',
  address: '12 Palm Ct, Palm Bay',
  services: ['Lawn care and mowing', 'Mulch installation'],
  message: 'Front and back yard, every other week.'
}

describe('a correct form', () => {
  test('is sent to the Worker with exactly these fields', async () => {
    const { form } = setup()
    fill(form, valid)
    await submit(form)

    expect(global.fetch).toHaveBeenCalledTimes(1)
    expect(global.fetch.mock.calls[0][0]).toBe(ENDPOINT)
    const body = sent()
    expect(Object.keys(body).sort()).toEqual([
      // The visitor's answers
      'address', 'email', 'message', 'name', 'phone', 'preferred_contact', 'property_type', 'services',
      // Added by mbs-form.js and Turnstile; the Worker strips them from the email
      'cf-turnstile-response', 'client_id', 'elapsed_ms', 'started_at', 'website_url'
    ].sort())
    expect(Number.isInteger(body.elapsed_ms) && body.elapsed_ms >= 0).toBe(true)
    expect(body).toMatchObject({
      name: 'Pat Smith',
      preferred_contact: 'Text', // radio: the picked one only
      phone: '(321) 555-0100',
      property_type: 'Home',
      services: 'Lawn care and mowing, Mulch installation', // checkboxes joined
      client_id: 'tru-lawns',
      website_url: '',
      'cf-turnstile-response': 'turnstile-token'
    })
    expect(body).not.toHaveProperty('page_url')
  })

  test('leaves only the thank-you, with the reply promise and phone, and focuses it', async () => {
    const { form } = setup()
    fill(form, valid)
    await submit(form)
    const success = form.querySelector('[data-mbs-success]')
    expect(form.querySelector('[data-form-body]').hidden).toBe(true)
    expect(success.hidden).toBe(false)
    expect(success.textContent).toContain('Thanks! We got your request and will get back to you within 3 business days.')
    expect(success.textContent).toContain('Need it sooner? Call or text')
    expect(document.activeElement).toBe(success)
  })
})

describe('a failed send keeps the form and shows', () => {
  const PAGE_TEXT = 'Something went wrong. Please call or text (321) 549-7011.'
  const shown = form => form.querySelector('[data-mbs-error]')

  test("the Worker's message when the visitor can fix it", async () => {
    const message = 'Please enter your name and a phone number or email.'
    const { form } = setup({ status: 400, response: { ok: false, validation: true, error: message } })
    fill(form, valid)
    await submit(form)
    expect(shown(form).hidden).toBe(false)
    expect(shown(form).textContent).toBe(message)
    expect(form.querySelector('[data-form-body]').hidden).toBe(false)
  })

  test("the page's own text for anything else", async () => {
    const failures = [
      { status: 403, response: { ok: false, error: 'Origin not allowed' } },
      { status: 500, response: { ok: false, error: 'Server error' } },
      { status: 502, response: { ok: false, error: "We couldn't send your request right now." } },
      { status: 502, notJson: true },
      { networkDown: true }
    ]
    for (const failure of failures) {
      const { form } = setup(failure)
      fill(form, valid)
      await submit(form)
      expect([failure, shown(form).hidden, shown(form).textContent]).toEqual([failure, false, PAGE_TEXT])
      expect(form.querySelector('[data-form-body]').hidden).toBe(false)
    }
  })
})

describe('never sent (would be lost or wrong)', () => {
  test('before Turnstile has finished: asks the visitor to wait', async () => {
    const { form } = setup({ token: null })
    fill(form, valid)
    await submit(form)
    expect(global.fetch).not.toHaveBeenCalled()
    expect(status(form)).toBe(QuoteForm.MESSAGES.notVerified)
  })

  test('within 3 seconds of the form appearing; fine on the next press', async () => {
    const { form } = setup({ elapsed: 1000 })
    fill(form, valid)
    await submit(form)
    expect(global.fetch).not.toHaveBeenCalled()
    expect(status(form)).toBe(QuoteForm.MESSAGES.tooFast)

    form.querySelector('input[name="started_at"]').value = String(Date.now() - 4000)
    await submit(form)
    expect(global.fetch).toHaveBeenCalledTimes(1)
  })

  test('with missing fields: errors shown, focus on the first one in page order', async () => {
    const { form } = setup()
    fill(form, { ...valid, name: '', address: '' })
    await submit(form)
    expect(global.fetch).not.toHaveBeenCalled()
    expect(errorFor(form, 'name').hidden).toBe(false)
    expect(errorFor(form, 'address').hidden).toBe(false)
    expect(document.activeElement.name).toBe('name')
    expect(status(form)).toBe(QuoteForm.MESSAGES.fixErrors)
  })
})

describe('best way to reach you', () => {
  test('is required', async () => {
    const { form } = setup()
    fill(form, { ...valid, preferred_contact: [] })
    await submit(form)
    expect(global.fetch).not.toHaveBeenCalled()
    expect(errorFor(form, 'preferred_contact').textContent).toBe(QuoteForm.MESSAGES.choose)
  })

  test('Call or Text needs a phone number; Email needs an email address', async () => {
    for (const method of ['Call', 'Text']) {
      const { form } = setup()
      fill(form, { ...valid, preferred_contact: method, phone: '', email: '' })
      await submit(form)
      expect(global.fetch).not.toHaveBeenCalled()
      expect(errorFor(form, 'phone').hidden).toBe(false)
      expect(errorFor(form, 'email').hidden).toBe(true)
    }

    const { form } = setup()
    fill(form, { ...valid, preferred_contact: 'Email', phone: '', email: '' })
    await submit(form)
    expect(global.fetch).not.toHaveBeenCalled()
    expect(errorFor(form, 'email').hidden).toBe(false)
    expect(errorFor(form, 'phone').hidden).toBe(true)

    fill(form, { email: 'pat@example.com' })
    await submit(form)
    expect(global.fetch).toHaveBeenCalledTimes(1)
    expect(sent()).toMatchObject({ preferred_contact: 'Email', email: 'pat@example.com', phone: '' })
  })

  test('phone numbers are tidied to (321) 555-0100', () => {
    expect(QuoteForm.formatUsPhone('3215550100')).toBe('(321) 555-0100')
    expect(QuoteForm.formatUsPhone('+1 321.555.0100')).toBe('(321) 555-0100')
    expect(QuoteForm.formatUsPhone('555')).toBe('555')
  })

  test('phone numbers need 10 digits (a leading 1 is fine)', async () => {
    const { form } = setup()
    fill(form, { ...valid, phone: '555-0100' })
    await submit(form)
    expect(errorFor(form, 'phone').textContent).toBe(QuoteForm.MESSAGES.phone)

    fill(form, { phone: '1 321 555 0100' })
    await submit(form)
    expect(global.fetch).toHaveBeenCalledTimes(1)
  })
})

test('property type options are in the agreed order, with the new ones', () => {
  const { form } = setup()
  const labels = [...form.querySelectorAll('[name="property_type"]')].map(i => [i.value, i.parentElement.textContent.trim()])
  expect(labels).toEqual([
    ['Home', 'Home'],
    ['HOA / common areas', 'HOA / common areas'],
    ['Apartment complex', 'Apartment complex'],
    ['Retail or office', 'Retail or office'],
    ['Rental home(s)', 'Rental home(s)'],
    ['Other', 'Other']
  ])
  // The first option carries required
  expect(form.querySelector('[name="property_type"]').required).toBe(true)
  expect(form.querySelectorAll('[name="property_type"][required]')).toHaveLength(1)
})

test('the email gets the visible label text for every option', async () => {
  for (const type of ['Home', 'HOA / common areas', 'Apartment complex', 'Retail or office', 'Rental home(s)', 'Other']) {
    const { form } = setup()
    fill(form, { ...valid, property_type: type })
    await submit(form)
    expect(sent().property_type).toBe(type)
  }
})

test.each([
  ['Home', 'Home'], ['HOA', 'HOA / common areas'], ['Commercial', 'Retail or office'], ['Rental', 'Rental home(s)'],
  ['commercial', 'Retail or office'], ['Apartment complex', 'Apartment complex']
])('old link ?property_type=%s preselects %s', (query, expected) => {
  const { form } = setup({ search: '?property_type=' + query })
  expect(form.querySelector('[name="property_type"]:checked').value).toBe(expected)
})

test('?property_type=Home preselects Home', () => {
  const { form } = setup({ search: '?property_type=Home' })
  expect(form.querySelector('[name="property_type"]:checked').value).toBe('Home')
})

test('Apartment complex and Rental home(s) reach the Worker as property_type', async () => {
  for (const type of ['Apartment complex', 'Rental home(s)']) {
    const { form } = setup()
    fill(form, { ...valid, property_type: type })
    await submit(form)
    expect(sent().property_type).toBe(type)
  }
})

test('tooFast compares against the fill time', () => {
  expect(QuoteForm.tooFast(1000, 3999, 3000)).toBe(true)
  expect(QuoteForm.tooFast(1000, 4000, 3000)).toBe(false)
})
