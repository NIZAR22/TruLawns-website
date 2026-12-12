/**
 * quote-form.js: checks a quote form before mbs-form.js sends it, and shows
 * the visitor what happened. No dependencies; reusable on any static site.
 *
 * WHO DOES WHAT
 *   mbs-form.js (copied from NIZAR22/mbs-forms, don't edit it here) sends the
 *   form to the mbs-forms Worker, adds the hidden client_id, started_at and
 *   website_url (honeypot) fields, and shows [data-mbs-success] or
 *   [data-mbs-error]. The Worker checks Turnstile, the honeypot, the time
 *   trap, the rate limit and the content rules.
 *   This file runs first: it checks the fields and only lets a correct form
 *   through to mbs-form.js. After a send, it hides the fields so the thank-you
 *   is all that's left.
 *
 * WHY THERE ARE CHECKS HERE AT ALL
 *   The Worker answers "ok" to a post it blocks (so bots learn nothing). A
 *   real visitor who sends too fast, or before Turnstile has finished, would
 *   see "Thanks!" and the lead would be lost. So this file refuses to send in
 *   those two cases and tells the visitor what to do instead.
 *
 * MARKUP IT EXPECTS
 *   <form data-quote-form data-mbs-form … novalidate [data-min-fill-seconds="3"]>
 *     <div data-form-body>
 *       Fields with name="…". Each field's error message goes in an element
 *       with data-error-for="<field name>" that the field lists in
 *       aria-describedby.
 *       data-required-if="preferred_contact=Call|Text" makes a field required
 *       only when another field has one of those values.
 *       data-prefill lets ?<field name>=<value> in the page URL preselect it.
 *       data-format="us-phone" tidies a phone number when the visitor leaves it.
 *       <div class="cf-turnstile" …></div>
 *       <div data-status role="status" aria-live="polite"></div>
 *       <div data-mbs-error hidden></div>
 *       <button type="submit">…</button>
 *     </div>
 *     <div data-mbs-success hidden tabindex="-1">…</div>
 *   </form>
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

  // Field names mbs-form.js and Turnstile add; they're not the visitor's
  const SYSTEM_FIELDS = ['client_id', 'started_at', 'website_url', 'cf-turnstile-response']

  // Messages: generic wording. Override any of them with data-msg-<key> on the
  // form, e.g. data-msg-fix-errors="…"
  const MESSAGES = {
    required: 'Please fill this in.',
    choose: 'Please choose one.',
    email: 'Please enter an email address like name@example.com.',
    phone: 'Please enter a phone number with area code.',
    fixErrors: 'Please fix the highlighted fields.',
    tooFast: 'That was quick! Please check your details, then press send again.',
    notVerified: 'Please wait for the security check above the send button to finish, then press send again. If it doesn\'t appear, call or text us instead.'
  }

  // -------------------------------------------------------------------------
  // Pure checks (exported for tests)

  /**
   * True when the form is sent sooner after it appeared than a person could
   * fill it in. The Worker silently drops those, so this stops them first.
   * @param {number} startedAt - ms timestamp when the form appeared
   * @param {number} now - ms timestamp of the send
   * @param {number} minMs - shortest believable fill time
   * @returns {boolean}
   */
  function tooFast (startedAt, now, minMs) {
    return now - startedAt < minMs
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
   * Checks every visitor field and returns the problems in page order
   * @param {HTMLFormElement} form
   * @param {Object} messages
   * @returns {Array<{ name: string, message: string }>}
   */
  function validate (form, messages) {
    const problems = []
    const done = new Set()
    for (const field of form.elements) {
      const name = field.name
      if (!name || done.has(name) || SYSTEM_FIELDS.includes(name)) continue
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

  /**
   * Sets up one form
   * @param {HTMLFormElement} form
   * @param {Object} [options] - Overrides for tests: now, location
   * @returns {Object} Handle with check() for tests
   */
  function init (form, options = {}) {
    if (form.__quoteForm) return form.__quoteForm
    const doc = form.ownerDocument
    const win = doc.defaultView || {}
    const data = form.dataset
    const now = options.now || (() => Date.now())
    const messages = Object.assign({}, MESSAGES)
    Object.keys(MESSAGES).forEach(key => {
      const custom = data['msg' + key.charAt(0).toUpperCase() + key.slice(1)]
      if (custom) messages[key] = custom
    })
    const minFillMs = Number(data.minFillSeconds || 3) * 1000
    const renderedAt = now()

    const body = form.querySelector('[data-form-body]')
    const status = form.querySelector('[data-status]')
    const serverError = form.querySelector('[data-mbs-error]')
    const success = form.querySelector('[data-mbs-success]')
    const button = form.querySelector('[type="submit"]')

    function setStatus (message, isError) {
      if (!status) return
      status.textContent = message || ''
      status.classList.toggle('is-error', Boolean(isError && message))
      // Errors are announced right away; other updates wait their turn
      status.setAttribute('role', isError ? 'alert' : 'status')
    }

    // ?property_type=Home in the link preselects that choice. A field's
    // data-alias="Old1,Old2" also matches, so links using old values still work.
    try {
      const query = new URLSearchParams((options.location || win.location || {}).search || '')
      form.querySelectorAll('[data-prefill]').forEach(field => {
        const wanted = query.get(field.name)
        if (!wanted) return
        const names = [field.value].concat((field.getAttribute('data-alias') || '').split(',')).map(n => n.trim().toLowerCase())
        if (field.type === 'radio' || field.type === 'checkbox') field.checked = names.includes(wanted.toLowerCase())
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

    /**
     * Everything that has to be right before the form may go to the Worker.
     * Returns true when it can be sent; otherwise shows why and returns false.
     */
    function check () {
      // Still sending (mbs-form.js disables the button meanwhile)
      if (button && button.disabled) return false
      setStatus('')
      if (serverError) serverError.hidden = true

      const problems = validate(form, messages)
      showFieldErrors(form, problems)
      if (problems.length) {
        setStatus(messages.fixErrors, true)
        const first = fieldsByName(form, problems[0].name)[0]
        if (first) first.focus()
        return false
      }

      // Same clock the Worker's time trap uses: mbs-form.js's started_at
      const stamp = form.querySelector('input[name="started_at"]')
      const startedAt = Number(stamp && stamp.value) || renderedAt
      if (tooFast(startedAt, now(), minFillMs)) {
        setStatus(messages.tooFast, true)
        return false
      }

      // Turnstile puts its token in a hidden cf-turnstile-response field once
      // it has decided the visitor is a person. No token = the Worker would
      // silently drop the request.
      if (form.querySelector('.cf-turnstile')) {
        const token = form.querySelector('[name="cf-turnstile-response"]')
        if (!token || !token.value) {
          setStatus(messages.notVerified, true)
          return false
        }
      }
      return true
    }

    // Runs before mbs-form.js's own submit listener: a listener on the
    // document in the capture phase always fires before listeners on the form.
    // Stopping the event there means mbs-form.js never sees a bad submit.
    function gate (event) {
      if (event.target !== form) return
      if (!check()) {
        event.preventDefault()
        event.stopImmediatePropagation()
      }
    }
    doc.addEventListener('submit', gate, true)

    // Sent: leave only the thank-you, and move focus to it so screen readers
    // read it and the visitor isn't left looking at an empty form.
    form.addEventListener('mbs:sent', () => {
      setStatus('')
      if (body) body.hidden = true
      if (success) {
        success.hidden = false
        if (success.focus) success.focus()
      }
    })

    form.__quoteForm = { check, renderedAt }
    return form.__quoteForm
  }

  return {
    init,
    formatUsPhone,
    tooFast,
    validate,
    MESSAGES,
    SYSTEM_FIELDS
  }
})
