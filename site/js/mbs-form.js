/* =============================================================================
 * mbs-form.js: drop-in front-end script that REPLACES the EmailJS browser SDK.
 *
 * Works with plain HTML, Bootstrap, Vue/Vuetify and Knockout pages because it
 * only needs a normal <form> with data attributes. No framework code required.
 *
 * WHAT IT DOES:
 *   - Stamps the hidden started_at field when the page loads (time-trap check).
 *   - Sends the form as JSON to the mbs-forms Worker.
 *   - Shows the success or error message elements inside the form.
 *   - Resets Turnstile so the visitor can send a second request if needed.
 *
 * MARKUP IT EXPECTS (see form-example.html for a full copy-paste form):
 *   <form data-mbs-form data-client="tru-lawns"
 *         data-endpoint="https://forms.madebysadegh.work/submit">
 *     ... inputs named name / email / phone / message ...
 *     <div class="cf-turnstile" data-sitekey="YOUR_SITE_KEY"></div>
 *     <button type="submit">Send</button>
 *     <div data-mbs-success hidden>Thanks! ...</div>
 *     <div data-mbs-error hidden></div>
 *   </form>
 * ========================================================================== */
(function () {
  "use strict";

  var DEFAULT_ENDPOINT = "https://forms.madebysadegh.work/submit";

  function setup(form) {
    // Guard so calling init() twice (e.g. Vue re-mount) doesn't double-submit.
    if (form.__mbsReady) return;
    form.__mbsReady = true;

    // Add the hidden system fields if the page author didn't. Doing it in JS
    // keeps every site's HTML shorter and impossible to get wrong.
    ensureHidden(form, "client_id", form.getAttribute("data-client") || "");
    ensureHidden(form, "started_at", String(Date.now()));
    ensureHoneypot(form);

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      submit(form);
    });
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

    if (button) { button.disabled = true; button.setAttribute("aria-busy", "true"); }

    fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data)
    })
      .then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (body) {
          return { ok: res.ok && body.ok, body: body };
        });
      })
      .then(function (result) {
        if (result.ok) {
          form.reset();
          // New timestamp: a second request from the same page is legit.
          ensureHidden(form, "client_id", form.getAttribute("data-client") || "");
          ensureHidden(form, "started_at", String(Date.now()));
          show(form, "[data-mbs-success]");
          form.dispatchEvent(new CustomEvent("mbs:sent", { bubbles: true }));
        } else {
          show(form, "[data-mbs-error]", result.body.error || "Something went wrong. Please call us instead.");
          form.dispatchEvent(new CustomEvent("mbs:error", { bubbles: true, detail: result.body }));
        }
      })
      .catch(function () {
        // Network failure (visitor offline, etc.).
        show(form, "[data-mbs-error]", "We couldn't send that. Please check your connection or call us.");
      })
      .then(function () {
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
  // (Vue: in mounted(); Knockout: after applyBindings).
  window.MbsForm = { init: init };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () { init(); });
  } else {
    init();
  }
})();
