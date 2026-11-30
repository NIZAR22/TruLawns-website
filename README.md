# Tru Lawns website

The website for Tru Lawns, Tim Jackson's lawn-care business in Palm Bay, FL: [trulawnsfl.com](https://trulawnsfl.com).

Plain static HTML built by a small Node script. No framework runs in the browser; only the quote page loads JavaScript (one 9 KB file).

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

Almost everything lives in **`site.config.js`**: name, phone, email, towns served, hours, profile links, form keys and old-site redirects. Change something there and it changes on every page, in the footer, the contact bar and the search-engine data.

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

`npm run serve` uses Google's test reCAPTCHA key, and its robots.txt keeps search engines out. `npm run build` stops if any form key is still `TODO_…`.

### Form keys

The quote form sends through [EmailJS](https://www.emailjs.com) and checks [reCAPTCHA v2](https://www.google.com/recaptcha/admin). Put the keys in `site.config.js`, or in a `.env` file next to it (git ignores it):

```
EMAILJS_PUBLIC_KEY=...
EMAILJS_SERVICE_ID=...
EMAILJS_TEMPLATE_ID=...
RECAPTCHA_SITE_KEY=...
```

In EmailJS:

- Turn on **"Enable reCAPTCHA V2 verification"** in the template's settings, with the reCAPTCHA **secret** key.
- Make the template use these fields: `{{from_name}}`, `{{contact_method}}`, `{{phone_number}}`, `{{reply_to}}`, `{{property_type}}`, `{{address}}`, `{{services}}`, `{{message}}` and `{{page_url}}`.

### Quote form spam protection

`site/js/quote-form.js` stops spam in five layers. Each is explained in the file.

1. **Honeypot:** a hidden field. If it's filled in, the form fakes a success and sends nothing.
2. **Time trap:** sends within 3 seconds of the page loading are refused.
3. **Content checks:** messages with more than 2 links, and names with no letters, are refused.
4. **Submit lock:** the button is disabled while sending, and the same browser can't send again within 60 seconds.
5. **reCAPTCHA v2:** verified by EmailJS on its server. This is the only layer a bot can't skip by calling EmailJS directly.

## Deploying

- **GitHub Pages:** `.github/workflows/deploy.yml` lints, tests, builds and publishes `dist/` to GitHub Pages on every push to `main`. It currently publishes the preview at [nizar22.github.io/TruLawns-website](https://nizar22.github.io/TruLawns-website/), so it builds with `BASE_PATH=/TruLawns-website/`.
- **Cloudflare Pages:** set the build command to `npm run build`, the output folder to `dist`, and the four keys as environment variables. `dist/_redirects` (old-site 301s, with an nginx version in a comment) and `dist/_headers` (caching and security headers) are picked up automatically.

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
