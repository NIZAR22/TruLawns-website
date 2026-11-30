/**
 * quote-form.js: a quote/contact form that emails through EmailJS, with
 * layered spam protection. No dependencies; works on any static host.
 *
 * Reusable: every client-specific value comes from the form's markup.
 *
 * MARKUP IT EXPECTS
 *   <form data-quote-form
 *         data-emailjs-public-key="…" data-emailjs-service-id="…"
 *         data-emailjs-template-id="…" data-recaptcha-site-key="…"
 *         [data-min-fill-seconds="3"] [data-max-links="2"]
 *         [data-lock-seconds="60"] [data-storage-key="quote-form-sent"]
 *         novalidate>
 *     Fields with name="…" (sent to EmailJS under the same names, so the
 *     EmailJS template uses {{from_name}}, {{phone_number}}, …).
 *     Each field's error message goes in an element with
 *     data-error-for="<field name>" that the field lists in aria-describedby.
 *     data-required-if="contact_method=Call|Text" makes a field required
 *     only when another field has one of those values.
 *     data-prefill lets ?<field name>=<value> in the page URL preselect it.
 *     data-label-field="from_name" names the field holding the visitor's name.
 *
 *     <div data-honeypot> … <input name="website"> … </div>
 *     <div data-captcha></div>               (reCAPTCHA checkbox goes here)
 *     <p data-captcha-error hidden></p>
 *     <div data-status role="status" aria-live="polite"></div>
 *     <button type="submit">…</button>
 *   </form>
 *   <div data-quote-success hidden tabindex="-1">… {name} {method} {contact} …</div>
 *
 * SPAM LAYERS (cheapest first; each stops a different kind of bot)
 *   1. Honeypot: a field people never see.
 *   2. Time trap: a form sent within seconds of the page loading.
 *   3. Content checks: link-stuffed messages, names with no letters.
 *   4. One-submit lock: double clicks and repeat sends from one browser.
 *   5. reCAPTCHA v2, verified by EmailJS on its server. Layers 1-4 run in
 *      the visitor's browser, so a bot that calls the EmailJS API directly
 *      skips them; layer 5 is the one it can't skip. That's why it's required.
 */
(function (root, factory) {
  const api = factory()
  if (typeof module === 'object' && module.exports) module.exports = api
  else {
    root.QuoteForm = api
    // Set up every quote form on the page once the HTML has loaded
    if (typeof document !== 'undefined') {
      const start = () => document.querySelectorAll('form[data-quote-form]').forEach(form => api.init(form))
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start)
      else start()
    }
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict'

  const EMAILJS_URL = 'https://api.emailjs.com/api/v1.0/email/send'
  const RECAPTCHA_URL = 'https://www.google.com/recaptcha/api.js?onload=__quoteFormCaptchaReady&render=explicit'
  const CAPTCHA_LOAD_TIMEOUT = 15000
  const SEND_TIMEOUT = 20000

  // Messages: generic wording. Override any of them with data-msg-<key> on the
  // form, e.g. data-msg-sending="Sending your request…"
  const MESSAGES = {
    required: 'Please fill this in.',
    choose: 'Please choose one.',
    email: 'Please enter an email address like name@example.com.',
    phone: 'Please enter a phone number with area code.',
    nameLetters: 'Please enter your name.',
    tooManyLinks: 'Please take out the links (two at most), or call or text us instead.',
    tooFast: 'That was quick! Please check your details, then press send again.',
    captcha: 'Please tick "I\'m not a robot" first.',
    captchaFailed: 'The spam check didn\'t load, so the form can\'t send right now. Please call, text or email us instead.',
    recentlySent: 'We just got a request from you. To add something, please call, text or email us.',
    sending: 'Sending…',
    sendFailed: 'Sorry, your request didn\'t go through. Please try again, or call, text or email us.',
    fixErrors: 'Please fix the highlighted fields.'
  }

  // -------------------------------------------------------------------------
  // Pure checks (exported for tests)

  /**
   * LAYER 3a. Counts links in a message. Spam is mostly links; real quote
   * requests rarely have more than one or two.
   * @param {string} text
   * @returns {number}
   */
  function countLinks (text) {
    const found = String(text || '').match(/\bhttps?:\/\/|\bwww\.|<a\s|\[url[=\]]/gi)
    return found ? found.length : 0
  }

  /**
   * LAYER 3b. True when a name has at least one letter (any alphabet). Bots
   * often fill names with digits or symbols.
   * @param {string} name
   * @returns {boolean}
   */
  function hasLetter (name) {
    return /\p{L}/u.test(String(name || ''))
  }

  /**
   * LAYER 2. True when the form was sent sooner after the page loaded than a
   * person could fill it in. Bots fill and send in milliseconds.
   * @param {number} renderedAt - ms timestamp when the form appeared
   * @param {number} now - ms timestamp of the send
   * @param {number} minMs - shortest believable fill time
   * @returns {boolean}
   */
  function tooFast (renderedAt, now, minMs) {
    return now - renderedAt < minMs
  }

  /**
   * LAYER 4. True when this browser sent the form within the last lockMs.
   * localStorage can be missing or blocked (private mode, strict settings),
   * so any error counts as "not sent recently" rather than breaking the form.
   * @param {Storage|undefined} storage
   * @param {string} key
   * @param {number} now
   * @param {number} lockMs
   * @returns {boolean}
   */
  function recentlySent (storage, key, now, lockMs) {
    try {
      const last = Number(storage && storage.getItem(key))
      return Boolean(last) && now - last < lockMs
    } catch (e) {
      return false
    }
  }

  /** Records a successful send for the repeat-submit lock (errors ignored, see above) */
  function rememberSent (storage, key, now) {
    try {
      if (storage) storage.setItem(key, String(now))
    } catch (e) { /* storage unavailable: the lock just won't persist */ }
  }

  /**
   * Formats a 10-digit US number as (321) 555-0100; anything else is returned unchanged
   * @param {string} value
   * @returns {string}
   */
  function formatUsPhone (value) {
    const d = digits(value).replace(/^1(?=\d{10}$)/, '')
    return d.length === 10 ? `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}` : value
  }

  /** Digits in a phone number */
  function digits (value) {
    return String(value || '').replace(/\D/g, '')
  }

  // -------------------------------------------------------------------------
  // Field helpers

  function fieldsByName (form, name) {
    return Array.prototype.filter.call(form.elements, el => el.name === name)
  }

  function valueOf (form, name) {
    const fields = fieldsByName(form, name)
    if (!fields.length) return ''
    const first = fields[0]
    if (first.type === 'radio') {
      const checked = fields.find(f => f.checked)
      return checked ? checked.value : ''
    }
    if (first.type === 'checkbox') {
      return fields.filter(f => f.checked).map(f => f.value).join(', ')
    }
    return first.value.trim()
  }

  /** data-required-if="other_field=A|B": required when other_field is A or B */
  function conditionallyRequired (form, field) {
    const rule = field.getAttribute('data-required-if')
    if (!rule) return false
    const [other, values] = rule.split('=')
    const current = valueOf(form, other.trim()).toLowerCase()
    return values.split('|').some(v => v.trim().toLowerCase() === current)
  }

  /**
   * Checks every field and returns the problems, first field first
   * @param {HTMLFormElement} form
   * @param {Object} messages
   * @returns {Array<{ name: string, message: string }>}
   */
  function validate (form, messages) {
    const problems = []
    const done = new Set()
    for (const field of form.elements) {
      const name = field.name
      if (!name || done.has(name) || field.closest('[data-honeypot]') || name === 'g-recaptcha-response') continue
      if (field.type === 'submit' || field.type === 'button' || field.type === 'hidden') continue
      done.add(name)

      const value = valueOf(form, name)
      const group = fieldsByName(form, name)
      const required = group.some(f => f.required) || conditionallyRequired(form, field)
      const custom = key => field.getAttribute(`data-msg-${key}`) || messages[key]

      if (!value) {
        if (required) problems.push({ name, message: (field.type === 'radio' || field.type === 'checkbox') ? custom('choose') : custom('required') })
        continue
      }
      if (field.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
        problems.push({ name, message: custom('email') })
      } else if (field.type === 'tel' && digits(value).replace(/^1(?=\d{10}$)/, '').length !== Number(field.getAttribute('data-digits') || 10)) {
        problems.push({ name, message: custom('phone') })
      } else if (field.maxLength > 0 && value.length > field.maxLength) {
        problems.push({ name, message: custom('required') })
      }
    }
    return problems
  }

  function showFieldErrors (form, problems) {
    const byName = {}
    problems.forEach(p => { if (!byName[p.name]) byName[p.name] = p.message })
    form.querySelectorAll('[data-error-for]').forEach(el => {
      const name = el.getAttribute('data-error-for')
      const message = byName[name]
      el.textContent = message || ''
      el.hidden = !message
      fieldsByName(form, name).forEach(field => {
        if (message) field.setAttribute('aria-invalid', 'true')
        else field.removeAttribute('aria-invalid')
      })
    })
  }

  // -------------------------------------------------------------------------
  // reCAPTCHA v2 (LAYER 5)
  // Loaded only once someone starts using the form, so visitors who never
  // touch it don't download Google's script (faster pages, fewer cookies).

  let captchaScript = null
  const captchaWaiting = []

  function loadRecaptcha () {
    if (captchaScript) return captchaScript
    captchaScript = new Promise((resolve, reject) => {
      win().__quoteFormCaptchaReady = () => {
        resolve(win().grecaptcha)
        captchaWaiting.splice(0).forEach(fn => fn())
      }
      const script = document.createElement('script')
      script.src = RECAPTCHA_URL
      script.async = true
      script.defer = true
      script.onerror = () => { captchaScript = null; reject(new Error('reCAPTCHA failed to load')) }
      document.head.appendChild(script)
    })
    return captchaScript
  }

  function win () { return typeof window !== 'undefined' ? window : {} }

  // -------------------------------------------------------------------------
  // EmailJS
  // Sent straight to EmailJS's REST API (no SDK to download). With
  // "Enable reCAPTCHA V2 verification" switched on in the EmailJS template
  // settings, EmailJS checks the g-recaptcha-response token itself and
  // refuses the email without a valid one.

  /**
   * Builds the EmailJS request body
   * @param {Object} keys - { publicKey, serviceId, templateId }
   * @param {Object<string,string>} params - Template parameters
   * @returns {Object}
   */
  function emailjsPayload (keys, params) {
    return {
      service_id: keys.serviceId,
      template_id: keys.templateId,
      user_id: keys.publicKey,
      template_params: params
    }
  }

  function send (keys, params, fetchImpl) {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null
    const timer = controller && setTimeout(() => controller.abort(), SEND_TIMEOUT)
    return fetchImpl(EMAILJS_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(emailjsPayload(keys, params)),
      signal: controller ? controller.signal : undefined
    }).then(response => {
      if (!response.ok) {
        return response.text().then(text => {
          const error = new Error(`EmailJS ${response.status}: ${text}`)
          error.status = response.status
          throw error
        })
      }
      return response
    }).finally(() => clearTimeout(timer))
  }

  /*
   * TURNSTILE HOOK (hosting on Cloudflare Pages)
   * To swap reCAPTCHA for Cloudflare Turnstile, the token has to be checked
   * on a server: Turnstile has no EmailJS integration. Sketch:
   *   1. Render Turnstile instead of reCAPTCHA (https://challenges.cloudflare.com/turnstile/v0/api.js).
   *   2. POST the fields and the cf-turnstile-response token to a Pages
   *      Function, e.g. /functions/api/quote.js, instead of calling send():
   *        return fetchImpl('/api/quote', { method: 'POST', body: JSON.stringify({ ...params, token }) })
   *   3. In the function: verify the token with
   *      https://challenges.cloudflare.com/turnstile/v0/siteverify using the
   *      secret key (an environment variable, never in this file), and only
   *      then send the email (EmailJS REST API with a private access token,
   *      or any mail API).
   * Layers 1-4 above stay as they are.
   */

  // -------------------------------------------------------------------------

  /**
   * Sets up one form
   * @param {HTMLFormElement} form
   * @param {Object} [options] - Overrides for tests: now, storage, fetch, grecaptcha
   * @returns {Object} Handle with submit() for tests
   */
  function init (form, options = {}) {
    if (form.__quoteForm) return form.__quoteForm
    const data = form.dataset
    const now = options.now || (() => Date.now())
    const storage = 'storage' in options ? options.storage : (function () { try { return window.localStorage } catch (e) { return undefined } })()
    const fetchImpl = options.fetch || (typeof fetch !== 'undefined' ? fetch.bind(win()) : null)
    const messages = Object.assign({}, MESSAGES)
    Object.keys(MESSAGES).forEach(key => {
      const custom = data['msg' + key.charAt(0).toUpperCase() + key.slice(1)]
      if (custom) messages[key] = custom
    })

    const keys = { publicKey: data.emailjsPublicKey, serviceId: data.emailjsServiceId, templateId: data.emailjsTemplateId }
    const minFillMs = Number(data.minFillSeconds || 3) * 1000
    const maxLinks = Number(data.maxLinks || 2)
    const lockMs = Number(data.lockSeconds || 60) * 1000
    const storageKey = data.storageKey || 'quote-form-sent'

    const status = form.querySelector('[data-status]')
    const captchaBox = form.querySelector('[data-captcha]')
    const captchaError = form.querySelector('[data-captcha-error]')
    const button = form.querySelector('[type="submit"]')
    const buttonLabel = button ? button.innerHTML : ''
    const success = form.id ? document.querySelector(`[data-quote-success="${form.id}"]`) : null

    // LAYER 2: the clock starts when the form is ready to use
    const renderedAt = now()
    let sending = false
    // Tests pass a fake grecaptcha that counts as already rendered
    let widgetId = options.grecaptcha ? 0 : null
    let captchaFailed = false
    let captchaTimer = null
    const grecaptchaOverride = options.grecaptcha

    function setStatus (message, isError) {
      if (!status) return
      status.textContent = message || ''
      status.classList.toggle('is-error', Boolean(isError && message))
      // Errors are announced right away; other updates wait their turn
      status.setAttribute('role', isError ? 'alert' : 'status')
    }

    function setCaptchaError (message) {
      if (!captchaError) return
      captchaError.textContent = message || ''
      captchaError.hidden = !message
    }

    function renderCaptcha () {
      if (grecaptchaOverride) { widgetId = 0; return Promise.resolve() }
      if (!captchaBox || widgetId !== null || captchaFailed) return Promise.resolve()
      captchaTimer = setTimeout(() => {
        if (widgetId === null) { captchaFailed = true; setCaptchaError(messages.captchaFailed) }
      }, CAPTCHA_LOAD_TIMEOUT)
      return loadRecaptcha().then(grecaptcha => {
        if (widgetId !== null) return
        clearTimeout(captchaTimer)
        // The normal widget is 304px wide; use the compact one where that doesn't fit
        widgetId = grecaptcha.render(captchaBox, {
          sitekey: data.recaptchaSiteKey,
          size: captchaBox.clientWidth && captchaBox.clientWidth < 304 ? 'compact' : 'normal',
          callback: () => setCaptchaError(''),
          'error-callback': () => setCaptchaError(messages.captchaFailed)
        })
      }).catch(() => {
        clearTimeout(captchaTimer)
        captchaFailed = true
        setCaptchaError(messages.captchaFailed)
      })
    }

    function captchaToken () {
      const g = grecaptchaOverride || win().grecaptcha
      if (!g || widgetId === null) return ''
      try { return g.getResponse(widgetId) } catch (e) { return '' }
    }

    function resetCaptcha () {
      const g = grecaptchaOverride || win().grecaptcha
      try { if (g && widgetId !== null) g.reset(widgetId) } catch (e) { /* widget gone */ }
    }

    // Start loading reCAPTCHA the first time someone touches the form
    const wake = () => {
      ['focusin', 'pointerdown', 'input'].forEach(type => form.removeEventListener(type, wake))
      renderCaptcha()
    }
    ;['focusin', 'pointerdown', 'input'].forEach(type => form.addEventListener(type, wake))

    // ?property_type=Commercial in the link preselects that choice
    try {
      const query = new URLSearchParams(win().location ? win().location.search : '')
      form.querySelectorAll('[data-prefill]').forEach(field => {
        const wanted = query.get(field.name)
        if (!wanted) return
        if (field.type === 'radio' || field.type === 'checkbox') field.checked = field.value.toLowerCase() === wanted.toLowerCase()
        else field.value = wanted
      })
    } catch (e) { /* old browser: no prefill */ }

    // data-format="us-phone": tidy 3215550100 into (321) 555-0100 when the
    // visitor leaves the field (a leading 1 or +1 is dropped)
    form.querySelectorAll('[data-format="us-phone"]').forEach(field => {
      field.addEventListener('blur', () => { field.value = formatUsPhone(field.value) })
    })

    // Fix errors as the visitor goes, once a field has been flagged
    form.addEventListener('change', event => {
      const name = event.target.name
      if (!name || !form.querySelector(`[data-error-for="${name}"]:not([hidden])`)) return
      const problems = validate(form, messages)
      const flagged = Array.prototype.map.call(form.querySelectorAll('[data-error-for]:not([hidden])'), el => el.getAttribute('data-error-for'))
      showFieldErrors(form, problems.filter(p => flagged.includes(p.name)))
    })

    function showSuccess () {
      const name = valueOf(form, data.labelField || 'from_name')
      const method = valueOf(form, data.methodField || 'contact_method')
      const contactField = (method || '').toLowerCase() === 'email' ? (data.emailField || 'reply_to') : (data.phoneField || 'phone_number')
      if (success) {
        const fill = text => text
          .replace(/\{name\}/g, name ? name.split(/\s+/)[0] : 'there')
          .replace(/\{method\}/g, (success.getAttribute(`data-method-${(method || '').toLowerCase()}`) || 'get back to you'))
          .replace(/\{contact\}/g, valueOf(form, contactField) || '')
        success.querySelectorAll('[data-fill]').forEach(el => { el.textContent = fill(el.getAttribute('data-fill')) })
        form.hidden = true
        success.hidden = false
        success.focus()
      } else {
        setStatus('Thanks! Your request was sent.', false)
      }
    }

    async function submit (event) {
      if (event) event.preventDefault()
      // LAYER 4a: one send at a time. Double clicks and impatient re-clicks
      // would otherwise send the same request twice.
      if (sending) return
      setStatus('')

      // LAYER 1: honeypot. People never see this field (it's off-screen and
      // skipped by keyboard and screen readers); bots fill in every field.
      // Pretend it worked: a bot that sees "success" moves on instead of
      // retrying with a different trick.
      const trap = form.querySelector('[data-honeypot] input, [data-honeypot] textarea')
      if (trap && trap.value) {
        showSuccess()
        return
      }

      // LAYER 2: time trap (see tooFast). A person who autofilled very fast
      // just presses send again; by then enough time has passed.
      if (tooFast(renderedAt, now(), minFillMs)) {
        setStatus(messages.tooFast, true)
        return
      }

      const problems = validate(form, messages)

      // LAYER 3: content checks (see countLinks and hasLetter)
      const nameField = data.labelField || 'from_name'
      if (valueOf(form, nameField) && !hasLetter(valueOf(form, nameField))) {
        problems.push({ name: nameField, message: messages.nameLetters })
      }
      const messageField = data.messageField || 'message'
      if (countLinks(valueOf(form, messageField)) > maxLinks) {
        problems.push({ name: messageField, message: messages.tooManyLinks })
      }

      // Report and focus problems in the order the fields appear
      const order = name => Array.prototype.findIndex.call(form.elements, el => el.name === name)
      problems.sort((a, b) => order(a.name) - order(b.name))
      showFieldErrors(form, problems)
      if (problems.length) {
        setStatus(messages.fixErrors, true)
        const first = fieldsByName(form, problems[0].name)[0]
        if (first) first.focus()
        return
      }

      // LAYER 5: reCAPTCHA must be ticked. EmailJS verifies the token on its
      // server, which is what stops bots that skip this page entirely.
      if (captchaFailed) { setCaptchaError(messages.captchaFailed); return }
      const token = captchaToken()
      if (!token) {
        renderCaptcha()
        setCaptchaError(messages.captcha)
        if (captchaBox) captchaBox.scrollIntoView && captchaBox.scrollIntoView({ block: 'center' })
        return
      }

      // LAYER 4b: the same browser can't send again within lockSeconds
      if (recentlySent(storage, storageKey, now(), lockMs)) {
        setStatus(messages.recentlySent, true)
        return
      }

      // Everything the visitor filled in, under the field names
      const params = {}
      const seen = new Set()
      for (const field of form.elements) {
        if (!field.name || seen.has(field.name) || field.closest('[data-honeypot]') || field.name === 'g-recaptcha-response') continue
        seen.add(field.name)
        params[field.name] = valueOf(form, field.name)
      }
      params.page_url = win().location ? win().location.href : ''
      params['g-recaptcha-response'] = token

      sending = true
      if (button) {
        button.disabled = true
        button.setAttribute('aria-disabled', 'true')
        button.textContent = messages.sending
      }
      setStatus(messages.sending, false)

      try {
        if (!fetchImpl) throw new Error('fetch unavailable')
        await send(keys, params, fetchImpl)
        rememberSent(storage, storageKey, now())
        setStatus('')
        showSuccess()
      } catch (error) {
        if (typeof console !== 'undefined') console.error('Quote form:', error) // eslint-disable-line no-console
        setStatus(messages.sendFailed, true)
        // A reCAPTCHA token works once; the next try needs a fresh tick
        resetCaptcha()
      } finally {
        sending = false
        if (button) {
          button.disabled = false
          button.removeAttribute('aria-disabled')
          button.innerHTML = buttonLabel
        }
      }
    }

    form.addEventListener('submit', submit)
    form.__quoteForm = { submit, renderedAt }
    return form.__quoteForm
  }

  return {
    init,
    countLinks,
    hasLetter,
    formatUsPhone,
    tooFast,
    recentlySent,
    rememberSent,
    validate,
    emailjsPayload,
    EMAILJS_URL,
    MESSAGES
  }
})
