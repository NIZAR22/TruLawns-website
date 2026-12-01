/* =============================================================================
 * mbs-form.js: drop-in front-end script that REPLACES the EmailJS browser SDK.
 *
 * Works with plain HTML, Bootstrap, Vue/Vuetify and Knockout pages because it
 * only needs a normal <form> with data attributes. No framework code required.
 *
 * WHAT IT DOES:
 *   - Notes when the form is ready, and sends how long it was open
 *     (elapsed_ms) for the Worker's time trap. Also sends started_at, the
 *     older clock-based stamp, so older Workers keep working.
 *   - Sends the form as JSON to the mbs-forms Worker.
 *   - Shows the success or error message elements inside the form.
 *   - Resets Turnstile so the visitor can send a second request if needed.
 *
 * ERROR MESSAGES:
 *   The Worker's own message is shown only when it says the visitor can fix
 *   the problem ({ validation: true }, e.g. no name). For anything else
 *   (origin not allowed, server error, network failure, timeout, a reply
 *   that isn't JSON) the visitor sees the page's own text: whatever is
 *   written inside the data-mbs-error element in the HTML. Put a
 *   "please call us at ..." line there.
 *
 * MARKUP IT EXPECTS (see form-example.html for a full copy-paste form):
 *   <form data-mbs-form data-client="tru-lawns"
 *         data-endpoint="https://forms.madebysadegh.work/submit">
 *     ... inputs named name / email / phone / message ...
 *     <div class="cf-turnstile" data-sitekey="YOUR_SITE_KEY"></div>
 *     <button type="submit">Send</button>
 *     <div data-mbs-success hidden>Thanks! ...</div>
 *     <div data-mbs-error hidden>Something went wrong. Please call ...</div>
 *   </form>
 * ========================================================================== */
(function () {
  "use strict";

  var DEFAULT_ENDPOINT = "https://forms.madebysadegh.work/submit";
  // Used only if the page left its data-mbs-error element empty.
  var FALLBACK_ERROR = "Something went wrong. Please call us instead.";
  // Give up waiting for the Worker after this long (it normally answers in ~1s).
  var TIMEOUT_MS = 20000;

  // performance.now() counts from page load and never jumps when the
  // computer's clock is changed, so elapsed time is right even on a machine
  // whose clock is wrong. Date.now() only for very old browsers.
  function clock() {
    return window.performance && typeof window.performance.now === "function"
      ? window.performance.now()
      : Date.now();
  }

  /**
   * Whole milliseconds the form has been ready.
   * @param {number} readyAt - clock() when the form was set up
   * @param {number} now - clock() now
   */
  function elapsedMs(readyAt, now) {
    return Math.max(0, Math.round(now - readyAt));
  }

  /**
   * Which text to show for a failed send.
   * @param {object} body - the Worker's JSON reply ({} if it wasn't JSON or never came)
   * @param {string} pageText - the data-mbs-error element's text as written in the HTML
   * @returns {string}
   */
  function errorMessage(body, pageText) {
    if (body && body.validation === true && typeof body.error === "string" && body.error) {
      return body.error;
    }
    return pageText || FALLBACK_ERROR;
  }

  function setup(form) {
    // Guard so calling init() twice (e.g. Vue re-mount) doesn't double-submit.
    if (form.__mbsReady) return;
    form.__mbsReady = true;

    // Remember the page's own error text before anything overwrites it.
    var errorEl = form.querySelector("[data-mbs-error]");
    form.__mbsErrorText = errorEl ? errorEl.textContent.trim() : "";

    // Add the hidden system fields if the page author didn't. Doing it in JS
    // keeps every site's HTML shorter and impossible to get wrong.
    ensureHidden(form, "client_id", form.getAttribute("data-client") || "");
    stamp(form);
    ensureHoneypot(form);

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      submit(form);
    });
  }

  // Start the time-trap clock (on setup, and again after a successful send).
  function stamp(form) {
    form.__mbsReadyAt = clock();
    ensureHidden(form, "started_at", String(Date.now()));
  }

  function ensureHidden(form, name, value) {
    var input = form.querySelector('input[name="' + name + '"]');
    if (!input) {
      input = document.createElement("input");
      input.type = "hidden";
      input.name = name;
      form.appendChild(input);
    }
    input.value = value;
  }

  // Honeypot: a field real people never see. Hidden by moving it off-screen
  // rather than display:none, because some bots skip display:none fields.
  // tabindex=-1 and autocomplete=off stop keyboard users and browser autofill
  // from filling it by accident (which would block a real customer).
  function ensureHoneypot(form) {
    if (form.querySelector('input[name="website_url"]')) return;
    var wrap = document.createElement("div");
    wrap.setAttribute("aria-hidden", "true");
    wrap.style.cssText = "position:absolute;left:-10000px;top:auto;width:1px;height:1px;overflow:hidden;";
    wrap.innerHTML = '<label>Leave this empty<input type="text" name="website_url" tabindex="-1" autocomplete="off"></label>';
    form.appendChild(wrap);
  }

  function show(form, selector, text) {
    var el = form.querySelector(selector);
    if (!el) return;
    if (text) el.textContent = text;
    el.hidden = false;
  }
  function hide(form, selector) {
    var el = form.querySelector(selector);
    if (el) el.hidden = true;
  }

  function submit(form) {
    var button = form.querySelector('[type="submit"]');
    var endpoint = form.getAttribute("data-endpoint") || DEFAULT_ENDPOINT;
    hide(form, "[data-mbs-success]");
    hide(form, "[data-mbs-error]");

    // Collect every named field into a flat object. Checkbox groups are
    // joined with ", " so the business owner reads "Mowing, Edging".
    var data = {};
    new FormData(form).forEach(function (value, key) {
      if (typeof value !== "string") return;
      data[key] = key in data ? data[key] + ", " + value : value;
    });
    data.elapsed_ms = elapsedMs(form.__mbsReadyAt, clock());

    if (button) { button.disabled = true; button.setAttribute("aria-busy", "true"); }

    var controller = typeof AbortController === "function" ? new AbortController() : null;
    var timer = controller ? setTimeout(function () { controller.abort(); }, TIMEOUT_MS) : null;

    fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
      signal: controller ? controller.signal : undefined
    })
      .then(function (res) {
        // A reply that isn't JSON (e.g. an HTML error page) counts as {}.
        return res.json().catch(function () { return {}; }).then(function (body) {
          return { ok: res.ok && body.ok === true, body: body || {} };
        });
      })
      .catch(function () {
        // Network failure or timeout (visitor offline, Worker unreachable...).
        return { ok: false, body: {} };
      })
      .then(function (result) {
        if (timer) clearTimeout(timer);
        if (result.ok) {
          form.reset();
          // New stamp: a second request from the same page is legit.
          ensureHidden(form, "client_id", form.getAttribute("data-client") || "");
          stamp(form);
          show(form, "[data-mbs-success]");
          form.dispatchEvent(new CustomEvent("mbs:sent", { bubbles: true }));
        } else {
          show(form, "[data-mbs-error]", errorMessage(result.body, form.__mbsErrorText));
          form.dispatchEvent(new CustomEvent("mbs:error", { bubbles: true, detail: result.body }));
        }
        if (button) { button.disabled = false; button.removeAttribute("aria-busy"); }
        // Turnstile tokens are single-use, so get a fresh one for any retry.
        var widget = form.querySelector(".cf-turnstile");
        if (window.turnstile && widget) { try { window.turnstile.reset(widget); } catch (e) {} }
      });
  }

  function init(root) {
    var forms = (root || document).querySelectorAll("form[data-mbs-form]");
    for (var i = 0; i < forms.length; i++) setup(forms[i]);
  }

  // Expose for Vue/Knockout: call window.MbsForm.init() after the form renders
  // (Vue: in mounted(); Knockout: after applyBindings). errorMessage and
  // elapsedMs are exposed for tests.
  window.MbsForm = { init: init, errorMessage: errorMessage, elapsedMs: elapsedMs };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () { init(); });
  } else {
    init();
  }
})();
