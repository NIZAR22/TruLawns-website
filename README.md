# Tru Lawns website

The website for Tru Lawns, Tim Jackson's lawn-care business in Palm Bay, FL: [trulawnsfl.com](https://trulawnsfl.com).

Plain static HTML built by a small Node script. No framework runs in the browser; only the quote page loads JavaScript (two small files plus Cloudflare Turnstile).

## Pages

| URL | Page |
|---|---|
| `/` | Home: who Tru Lawns is, the two paths (homes / businesses), reviews, service area |
| `/residential/` | Lawn care for homes |
| `/commercial/` | Lawn care for HOAs, businesses and rental properties |
| `/quote/` | Free quote form |
| `/contact/` | Call, text, email, hours |
| `/404.html` | Page not found |

Every page has the call/text/email options (top strip on desktop, a bar at the bottom on phones), links to both service pages and the quote form, and the service-area section.

## Change business details

Almost everything lives in **`site.config.js`**: name, phone, email, towns served, hours, profile links, quote-form settings and old-site redirects. Change something there and it changes on every page, in the footer, the contact bar and the search-engine data.

- **Phone:** set both `e164` (`+13215497011`, used in links) and `display` (`(321) 549-7011`, what people see). It must match the Google Business Profile exactly.
- **Placeholders:** anything still to confirm is written `[TIM: …]`. It shows highlighted in yellow on the page and is left out of the search-engine data. Each build lists all the remaining ones.
- **Services and reviews:** `site/data/services.js` and `site/data/reviews.js`.
- **Page text:** `site/pages/` (one file per page) and `site/partials/` (shared pieces such as the header, footer and quote form).
- **Colors and type:** `site/css/site.css`, following `DESIGN.md`.

## Build and preview

Needs Node.js 20 or newer.

```bash
npm install
npm run serve        # development build, then http://localhost:8080
npm test             # quote-form and build checks
npm run lint
npm run build        # production build into dist/
```

`npm run serve` makes a development build whose robots.txt keeps search engines out. No keys are needed to build.

### Quote form

The quote form sends to the **mbs-forms** Worker (`https://forms.madebysadegh.work/submit`, repo NIZAR22/mbs-forms), which emails the lead to Tim and sends the visitor an auto-reply. There are no keys in this repo: who gets the email, the sender address and the reply promise are in the Worker's `src/config/clients.js` under `tru-lawns`.

- `site/js/mbs-form.js` sends the form. It's copied unchanged from the Worker repo's `frontend/mbs-form.js`; to update it, copy it again.
- `site/js/quote-form.js` checks the fields first (the Call/Text/Email rules, phone format) and shows the thank-you.
- `site.config.js` > `forms.quote`: the endpoint, the client id, the Turnstile site key and the reply promise shown after a send.
- The lead email shows these fields: `name`, `preferred_contact`, `phone`, `email`, `property_type`, `address`, `services`, `message`. The Worker adds the page it came from.
- It only accepts posts from the hostnames listed for `tru-lawns` in the Worker (trulawnsfl.com and www), so it can't be tested from localhost or a preview address until that's set up.

### Quote form spam protection

Handled by the Worker, so a bot can't skip it by posting directly:

1. **Cloudflare Turnstile:** the check box above the send button.
2. **Honeypot:** a hidden field added by `mbs-form.js`.
3. **Time trap:** sends within 3 seconds of the page loading are dropped.
4. **Rate limit:** at most 5 sends a minute per visitor.
5. **Content rules:** link-stuffed messages, spam phrases and bad phone numbers or emails are flagged "[Possible spam]" (still delivered, no auto-reply).

The Worker answers "ok" when it drops a post, so a bot learns nothing. `quote-form.js` therefore won't send before Turnstile has finished or within 3 seconds, and tells the visitor why, so a real request is never silently lost.

## Deploying

- **Hosting:** Cloudflare Pages only. There is no GitHub Pages deploy (the workflow was removed and Pages is switched off in the repo settings), so the only public copy is trulawnsfl.com. Every `*.pages.dev` address sends `X-Robots-Tag: noindex` (see `_headers`) and every page has a canonical link to https://trulawnsfl.com.
- **Cloudflare Pages:** set the build command to `npm run build` and the output folder to `dist` (no environment variables needed). `dist/_redirects` (old-site 301s, with an nginx version in a comment) and `dist/_headers` (caching and security headers) are picked up automatically.

## Project layout

```
site.config.js     business details, keys, redirects (client-specific)
site/              pages, partials, layout, data, CSS, JS, images, icons, fonts
build/             build script, template renderer, schema, placeholders, dev server
tests/             Jest tests: quote form (jsdom) and built output
PRODUCT.md         who the site is for and what it must never claim
DESIGN.md          colors, type, components
TEMPLATE-NOTES.md  what's reusable for other client sites
```

## End-to-end tests for the quote form (run before every merge to main)

Before merging any branch to `main`, push it, wait for its Cloudflare preview, and run:

```
E2E_URL=https://<branch>.trulawns-website.pages.dev npm run test:e2e
```

All cases must pass. `npm run test:e2e` drives the real quote form in Chrome (Playwright) at 375px and 1280px against a **preview** address, never the live site. It covers the entry links, every property type with every contact method, services and odd characters in the message, the 10 blocking validation cases and the spam traps (about 94 cases, a few minutes).

- **Test key:** the preview must be built with Cloudflare's always-pass **test** Turnstile key (`1x00000000000000000000AA`), or the form can't get a token. The build uses it when `E2E_TURNSTILE_TEST_KEY=1` is set, or when Cloudflare builds the `e2e-tests` branch. For other branches, set `E2E_TURNSTILE_TEST_KEY=1` under Cloudflare Pages, Settings, Environment variables, **Preview only** (never Production). The build refuses to use the test key for `main` (or with `NODE_ENV=production`), and the tests refuse to run unless the page carries the test key, so the live form can't be affected either way. A normal `main` build uses the real key.
- **Nothing is emailed:** for preview origins with the test token the mbs-forms Worker answers `{ok: true, dryRun: true, delivered: true|false, blocked: "<reason>", alert: {...}}` and sends nothing. The tests check those replies. The Worker must be the version with dry-run mode, and this site's preview host (`*.trulawns-website.pages.dev`) must be in its client entry.
- The Worker allows 60 dry-run posts a minute, so the suite spaces its posts about 1.2 seconds apart.
