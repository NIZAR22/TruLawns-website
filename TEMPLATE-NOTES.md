# Template notes

What can move into nizar-starter-site as-is, and what belongs to Tru Lawns.

## Reusable as-is (no client names or values inside)

| File | What it does |
|---|---|
| `build/build.js` | Builds `site/` into `dist/`: pages from front matter, WebP images at several widths, hashed and minified JS, inlined CSS, sitemap, robots.txt, `_redirects` (with an nginx copy), `_headers`, CNAME and `.nojekyll`. Lists the placeholders still on the pages. Needs no keys. Supports `BASE_PATH` for sub-folder hosting. |
| `build/render.js` | Template renderer: `{{value}}`, `{{{raw}}}`, `{{> partial}}`, `{{#each}}`, `{{#if}}`/`{{else}}`, `{{#unless}}` and helpers. |
| `build/schema.js` | JSON-LD from the config: a schema.org type (default `LocalBusiness`), one `Service` per `business.services` entry, and a `WebPage`. Never outputs the street address unless `address.publish` is true. Drops placeholders and has no ratings. |
| `build/placeholders.js` | Finds `[WHO: …]` placeholders and `TODO…` keys, and highlights placeholders on the page. |
| `build/serve.js` | Local static server with clean URLs and 404 handling. |
| `site/js/quote-form.js` | Checks a form before `mbs-form.js` sends it: conditional required fields (`data-required-if`), US phone formatting (`data-format="us-phone"`), prefill from the URL (`data-prefill`), and no send before Turnstile has finished or within 3 seconds. Hides the fields after a send so only the thank-you shows. Messages can be overridden with `data-msg-*`. |
| `site/js/mbs-form.js` | Copied unchanged from NIZAR22/mbs-forms (`frontend/mbs-form.js`). Sends the form to the Worker. Update it by copying it again, never by editing it here. |
| `tests/quote-form.spec.js` | Runs the real `mbs-form.js` with a fake fetch: checks the exact fields sent, the contact-method rules, and that nothing is sent before Turnstile or within 3 seconds. Reads the markup from `site/partials/quote-form.html`; the expected client id and field names are the client's. |
| `site/icons/*.svg` | 24px icon set with a 2px stroke. |
| `playwright.config.js`, `e2e/helpers.js`, `e2e/quote-form.spec.js`, `npm run test:e2e`, `applyE2eTurnstileKey` in `build/build.js`, the "Turnstile test key" tests in `tests/build.spec.js` | Automated end-to-end tests for the quote form (Playwright, 375px and 1280px) against a Cloudflare preview. The build swaps in Cloudflare's always-pass TEST Turnstile key (`1x00000000000000000000AA`) when `E2E_TURNSTILE_TEST_KEY=1`, and refuses to for `main`; the mbs-forms Worker then answers preview-origin posts as a **dry run** (`{ok, dryRun, delivered, blocked, alert}`) and emails nothing. For a new client: (1) add the client's preview host and suffix to `previewHosts`/`previewSuffixes` in the mbs-forms `clients.js`, (2) set `E2E_TURNSTILE_TEST_KEY=1` for Preview builds only, (3) change the expected labels, field names and `client_id` in the spec to the client's form (the option list, validation messages and services are Tru Lawns'; the helpers, throttle and spam-trap cases carry over), (4) keep the branch-name trigger (`e2e-tests`) or drop it. Run it against a branch preview before every merge to main. |
| Footer credit (`credit` in `site.config.js`, `.site-footer__credit` in `site.css`, `utmUrl` helper in `build/build.js`, credit block in `site/partials/footer.html`) | The "Designed and cared for by Made By Sadegh" line. Carry it to every client site and change only the config: `credit: { text, name, url, utmSource }` (`utmSource` is the client's, e.g. `trulawnsfl`). The link gets `utm_source`, `utm_medium=footer` and `utm_campaign=credit`, `rel="noopener nofollow"` and a hidden "(opens in a new tab)". Set `credit` to `null` or remove it to render nothing. On phones the footer's bottom padding clears the fixed contact bar via `--bar-height`, so keep that variable. The test is "the footer credit links out…" in `tests/build.spec.js`. |
| `.eslintrc.js`, the `package.json` scripts, `.github/workflows/deploy.yml` | Tooling; the workflow names the preview folder and repository variables. |

## Client-specific (replace for each client)

| File | Tru Lawns content |
|---|---|
| `site.config.js` | The config's **shape** is the template's contract (site, business, nav, forms, redirects, build). Its **values** are Tru Lawns'. |
| `site/pages/*` | All page copy. |
| `site/partials/*` | Markup is reusable. Copy is client-specific: header and footer wording, the closing call to action, the quote form's fields and thank-you text, and the service-area wording. |
| `site/layouts/base.html` | Mostly reusable; it preloads the client's font file. |
| `site/data/*` | Services and reviews. |
| `site/css/site.css` | The structure and components carry over. The `:root` tokens and `@font-face` rules are the client's. |
| `site/img/*`, `site/static/*`, `site/fonts/*` | Photos, logos, favicon, og-image and font. |
| `tests/build.spec.js` | Checks Tru Lawns facts (phone, towns, street address). Keep the checks and change the expected values. |
| `PRODUCT.md`, `DESIGN.md` | Per client. |

## Moving to a new client

1. Copy everything, then delete `site/pages`, `site/data`, `site/img` and `site/static`.
2. Fill in `site.config.js` and use `[CLIENT: …]` placeholders for unknowns. Any `[CAPS: …]` pattern is recognized.
3. Check the schema type exists at `https://schema.org/<Type>` before using a more specific one.
4. Run `npm run serve`, then `npm test`.

## Quote form: EmailJS → mbs-forms (plain-HTML version)

Done on the `mbs-forms` branch, December 2026. madebysadegh.work has the Vue version of the same change. To port it to nizar-starter-site:

**Removed**
- The EmailJS REST call, the reCAPTCHA v2 widget and its lazy loader, and the Turnstile "hook" comment from `quote-form.js`.
- The client-side honeypot (`website` field), the 60-second repeat lock (localStorage) and the link/name content checks. The Worker does all of these, and the lock could block a real second request.
- `forms.quote.emailjs.*` and `recaptchaSiteKey` from `site.config.js`, the `env()` helper that read them from `.env` or `VUE_APP_*`, and the env vars in `.github/workflows/deploy.yml`.
- From `build/build.js`: `resolveForms`, the "keys still need setting" refusal, `--allow-todo` and the reCAPTCHA test key.

**Added**
- `site/js/mbs-form.js`, copied as-is, and ignored by ESLint (`.eslintrc.js` `ignorePatterns`) so it can stay identical.
- `forms.quote` in the config: `endpoint`, `clientId`, `turnstileSiteKey` (the shared "MBS client forms" widget) and `replyPromise`. The partial reads all four from there.
- The form tag: `data-mbs-form data-client="{{forms.quote.clientId}}" data-endpoint="{{forms.quote.endpoint}}"`.
- Fields wrapped in `<div data-form-body>`, so the thank-you can replace them. The CSS grid rule covers both `.quote-form` and `[data-form-body]`.
- `<div class="cf-turnstile turnstile" data-sitekey="…" data-theme="light">` above the button, with `.turnstile { min-height: 65px }` so nothing jumps.
- `[data-mbs-error]` (styled `.form-status.is-error`, with a call/text default) and `[data-mbs-success]` (the old `.quote-success` look, now inside the form).
- `<script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer>` at the end of the partial, so only pages with the form load it. The page front matter is `scripts: quote-form, mbs-form`.

**Changed**
- Field names: `from_name`→`name`, `reply_to`→`email`, `phone_number`→`phone`, `contact_method`→`preferred_contact`. `page_url` is no longer sent (the Worker takes it from the request).
- `quote-form.js` is now a check-and-display layer. It listens for `submit` on the document in the capture phase, which runs before `mbs-form.js`'s listener on the form, and stops the event when something's wrong. It listens for `mbs:sent` to show the thank-you.

**Why the two remaining client checks:** the Worker answers `{ ok: true }` when it drops a post (missing Turnstile token, or under 3 seconds), so `mbs-form.js` would show "Thanks!" while the lead disappears. Checking both in the browser first turns a silent loss into a "please wait / press send again" message.

**For each new client:** a `clients.js` entry in the Worker, their hostname on the Turnstile widget, and `forms.quote.clientId` / `replyPromise` in the site config.
