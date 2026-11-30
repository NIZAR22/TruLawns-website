# Template notes

What can move into nizar-starter-site as-is, and what belongs to Tru Lawns.

## Reusable as-is (no client names or values inside)

| File | What it does |
|---|---|
| `build/build.js` | Builds `site/` into `dist/`: pages from front matter, WebP images at several widths, hashed and minified JS, inlined CSS, sitemap, robots.txt, `_redirects` (with an nginx copy), `_headers`, CNAME and `.nojekyll`. Lists placeholders and TODO keys. Refuses a production build while form keys are TODO. Supports `BASE_PATH` for sub-folder hosting. |
| `build/render.js` | Template renderer: `{{value}}`, `{{{raw}}}`, `{{> partial}}`, `{{#each}}`, `{{#if}}`/`{{else}}`, `{{#unless}}` and helpers. |
| `build/schema.js` | JSON-LD from the config: a schema.org type (default `LocalBusiness`), one `Service` per `business.services` entry, and a `WebPage`. Never outputs the street address unless `address.publish` is true. Drops placeholders and has no ratings. |
| `build/placeholders.js` | Finds `[WHO: …]` placeholders and `TODO…` keys, and highlights placeholders on the page. |
| `build/serve.js` | Local static server with clean URLs and 404 handling. |
| `site/js/quote-form.js` | EmailJS form with five spam layers, conditional required fields (`data-required-if`), US phone formatting (`data-format="us-phone"`), prefill from the URL (`data-prefill`), a thank-you panel and a Turnstile hook. Everything comes from data attributes; messages can be overridden with `data-msg-*`. |
| `tests/quote-form.spec.js` | Tests every spam layer and the contact-method rules. It reads the form markup from `site/partials/quote-form.html`, so it works with any form that uses the same attributes. |
| `site/icons/*.svg` | 24px icon set with a 2px stroke. |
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
