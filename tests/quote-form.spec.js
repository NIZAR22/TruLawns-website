/**
 * Quote form: each spam layer, the contact-method rules, and what's sent to
 * EmailJS. Runs in jsdom with fetch, time, storage and reCAPTCHA faked.
 */
const fs = require('fs')
const path = require('path')
const QuoteForm = require('../site/js/quote-form')

// The form as the build renders it, with the template tags filled in
function formHtml () {
  const partial = fs.readFileSync(path.join(__dirname, '../site/partials/quote-form.html'), 'utf8')
  return partial
    .replace(/\{\{#each data\.services\.residential\}\}[\s\S]*?\{\{\/each\}\}/, '<label class="choice"><input type="checkbox" name="services" value="Lawn care and mowing"> Lawn care and mowing</label>')
    .replace(/\{\{icon [^}]*\}\}/g, '')
    .replace(/\{\{forms\.quote\.emailjs\.publicKey\}\}/, 'pk_test')
    .replace(/\{\{forms\.quote\.emailjs\.serviceId\}\}/, 'service_test')
    .replace(/\{\{forms\.quote\.emailjs\.templateId\}\}/, 'template_test')
    .replace(/\{\{forms\.quote\.recaptchaSiteKey\}\}/, 'site_key')
    .replace(/\{\{[^}]*\}\}/g, '')
}

function setup ({ token = 'captcha-token', storage, elapsed = 10000, fetchResult } = {}) {
  document.body.innerHTML = formHtml()
  const form = document.getElementById('quote-form')
  let clock = 1000000
  const fetch = jest.fn(() => Promise.resolve(fetchResult || { ok: true, status: 200, text: () => Promise.resolve('OK') }))
  const grecaptcha = { getResponse: jest.fn(() => token), reset: jest.fn(), render: jest.fn(() => 0) }
  const store = storage === undefined ? memoryStorage() : storage
  const handle = QuoteForm.init(form, { now: () => clock, fetch, grecaptcha, storage: store })
  clock += elapsed
  return { form, fetch, grecaptcha, handle, store, advance: ms => { clock += ms } }
}

function memoryStorage () {
  const data = {}
  return { getItem: k => (k in data ? data[k] : null), setItem: (k, v) => { data[k] = String(v) } }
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

const valid = {
  from_name: 'Pat Smith',
  contact_method: 'Text',
  phone_number: '(321) 555-0100',
  property_type: 'Home',
  address: '12 Palm Ct, Palm Bay',
  services: ['Lawn care and mowing'],
  message: 'Front and back yard, every other week.'
}

const success = () => document.querySelector('[data-quote-success]')
const status = () => document.querySelector('[data-status]').textContent
const errorFor = name => document.querySelector(`[data-error-for="${name}"]`)

describe('normal submit', () => {
  test('sends the fields, the contact choice and the reCAPTCHA token to EmailJS', async () => {
    const { form, fetch } = setup()
    fill(form, valid)
    await form.__quoteForm.submit()

    expect(fetch).toHaveBeenCalledTimes(1)
    const [url, request] = fetch.mock.calls[0]
    expect(url).toBe('https://api.emailjs.com/api/v1.0/email/send')
    const body = JSON.parse(request.body)
    expect(body).toMatchObject({ service_id: 'service_test', template_id: 'template_test', user_id: 'pk_test' })
    expect(body.template_params).toMatchObject({
      from_name: 'Pat Smith',
      contact_method: 'Text',
      phone_number: '(321) 555-0100',
      property_type: 'Home',
      address: '12 Palm Ct, Palm Bay',
      services: 'Lawn care and mowing',
      'g-recaptcha-response': 'captcha-token'
    })
    // The honeypot is never sent
    expect(body.template_params).not.toHaveProperty('website')
  })

  test('focus goes to the first problem in page order', async () => {
    const { form } = setup()
    fill(form, { ...valid, from_name: '123', contact_method: 'Email', reply_to: '' })
    await form.__quoteForm.submit()
    expect(document.activeElement.name).toBe('from_name')
  })

  test('shows a lasting thank-you that repeats how we will reply', async () => {
    const { form } = setup()
    fill(form, valid)
    await form.__quoteForm.submit()
    expect(form.hidden).toBe(true)
    expect(success().hidden).toBe(false)
    expect(success().textContent).toContain('Thanks, Pat.')
    expect(success().textContent).toContain('text you at (321) 555-0100')
  })

  test('a failed send keeps the form, explains, and offers call/text', async () => {
    const { form, grecaptcha } = setup({ fetchResult: { ok: false, status: 400, text: () => Promise.resolve('bad') } })
    jest.spyOn(console, 'error').mockImplementation(() => {})
    fill(form, valid)
    await form.__quoteForm.submit()
    expect(form.hidden).toBe(false)
    expect(status()).toMatch(/didn't go through/)
    expect(grecaptcha.reset).toHaveBeenCalled()
    expect(form.querySelector('[type=submit]').disabled).toBe(false)
  })
})

describe('layer 1: honeypot', () => {
  test('a filled honeypot shows a fake success and sends nothing', async () => {
    const { form, fetch } = setup()
    fill(form, valid)
    form.querySelector('[name="website"]').value = 'http://spam.example'
    await form.__quoteForm.submit()
    expect(fetch).not.toHaveBeenCalled()
    expect(success().hidden).toBe(false)
  })
})

describe('layer 2: time trap', () => {
  test('a submit within 3 seconds of the form appearing is blocked', async () => {
    const { form, fetch } = setup({ elapsed: 1200 })
    fill(form, valid)
    await form.__quoteForm.submit()
    expect(fetch).not.toHaveBeenCalled()
    expect(status()).toMatch(/quick/)
  })

  test('pressing send again after 3 seconds goes through', async () => {
    const { form, fetch, advance } = setup({ elapsed: 1200 })
    fill(form, valid)
    await form.__quoteForm.submit()
    advance(2500)
    await form.__quoteForm.submit()
    expect(fetch).toHaveBeenCalledTimes(1)
  })
})

describe('layer 3: content checks', () => {
  test('more than 2 links in the message is blocked', async () => {
    const { form, fetch } = setup()
    fill(form, { ...valid, message: 'see http://a.example https://b.example www.c.example' })
    await form.__quoteForm.submit()
    expect(fetch).not.toHaveBeenCalled()
    expect(errorFor('message').hidden).toBe(false)
  })

  test('2 links are allowed', () => {
    expect(QuoteForm.countLinks('http://a.example and https://b.example')).toBe(2)
  })

  test('a name with no letters is blocked; names in any alphabet pass', async () => {
    const { form, fetch } = setup()
    fill(form, { ...valid, from_name: '12345 !!' })
    await form.__quoteForm.submit()
    expect(fetch).not.toHaveBeenCalled()
    expect(errorFor('from_name').textContent).toMatch(/name/)
    expect(QuoteForm.hasLetter('José')).toBe(true)
    expect(QuoteForm.hasLetter('Иван')).toBe(true)
  })
})

describe('layer 4: one-submit lock', () => {
  test('a second send from the same browser within 60 seconds is blocked', async () => {
    const { form, fetch, advance } = setup()
    fill(form, valid)
    await form.__quoteForm.submit()
    // Same browser, new page view
    const store = memoryStorage()
    store.setItem('trulawns-quote-sent', String(Date.now()))
    expect(QuoteForm.recentlySent(store, 'trulawns-quote-sent', Date.now() + 30000, 60000)).toBe(true)
    expect(QuoteForm.recentlySent(store, 'trulawns-quote-sent', Date.now() + 61000, 60000)).toBe(false)
    advance(1000)
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  test('blocked localStorage does not break the form', async () => {
    const broken = { getItem: () => { throw new Error('denied') }, setItem: () => { throw new Error('denied') } }
    const { form, fetch } = setup({ storage: broken })
    fill(form, valid)
    await form.__quoteForm.submit()
    expect(fetch).toHaveBeenCalledTimes(1)
    expect(success().hidden).toBe(false)
  })

  test('double clicks send once', async () => {
    const { form, fetch } = setup()
    fill(form, valid)
    await Promise.all([form.__quoteForm.submit(), form.__quoteForm.submit()])
    expect(fetch).toHaveBeenCalledTimes(1)
  })
})

describe('layer 5: reCAPTCHA', () => {
  test('a submit without ticking the box is blocked', async () => {
    const { form, fetch } = setup({ token: '' })
    fill(form, valid)
    await form.__quoteForm.submit()
    expect(fetch).not.toHaveBeenCalled()
    expect(document.querySelector('[data-captcha-error]').hidden).toBe(false)
  })
})

describe('best way to reach you', () => {
  test('is required', async () => {
    const { form, fetch } = setup()
    fill(form, { ...valid, contact_method: [] })
    await form.__quoteForm.submit()
    expect(fetch).not.toHaveBeenCalled()
    expect(errorFor('contact_method').hidden).toBe(false)
  })

  test('Call or Text needs a phone number; Email needs an email address', async () => {
    const { form, fetch } = setup()
    fill(form, { ...valid, contact_method: 'Call', phone_number: '' })
    await form.__quoteForm.submit()
    expect(errorFor('phone_number').hidden).toBe(false)

    fill(form, { ...valid, contact_method: 'Email', phone_number: '', reply_to: '' })
    await form.__quoteForm.submit()
    expect(errorFor('reply_to').hidden).toBe(false)
    expect(errorFor('phone_number').hidden).toBe(true)

    fill(form, { ...valid, contact_method: 'Email', phone_number: '', reply_to: 'pat@example.com' })
    await form.__quoteForm.submit()
    expect(fetch).toHaveBeenCalledTimes(1)
    expect(success().textContent).toContain('email you at pat@example.com')
  })

  test('phone numbers are tidied to (321) 555-0100', () => {
    expect(QuoteForm.formatUsPhone('3215550100')).toBe('(321) 555-0100')
    expect(QuoteForm.formatUsPhone('+1 321.555.0100')).toBe('(321) 555-0100')
    expect(QuoteForm.formatUsPhone('555-0100')).toBe('555-0100')
  })

  test('phone numbers need 10 digits (a leading 1 is fine)', () => {
    document.body.innerHTML = formHtml()
    const form = document.getElementById('quote-form')
    fill(form, { ...valid, phone_number: '555-0100' })
    expect(QuoteForm.validate(form, QuoteForm.MESSAGES).map(p => p.name)).toContain('phone_number')
    fill(form, { ...valid, phone_number: '+1 321 555 0100' })
    expect(QuoteForm.validate(form, QuoteForm.MESSAGES).map(p => p.name)).not.toContain('phone_number')
  })
})
