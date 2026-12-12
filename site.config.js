/**
 * Site config: everything about the business in one place. Every page, the
 * header, the footer, the contact bar, the quote form and the search-engine
 * data (schema, sitemap, redirects) read from here. Change a detail here once
 * and it changes everywhere.
 *
 * Placeholders: anything still to confirm is written [TIM: what's needed].
 * It shows highlighted on the page and is kept out of search-engine data;
 * the build lists all of them.
 */

// Old-site path -> new page. Each one is redirected with and without the
// trailing slash (see "redirects" below).
const OLD_URLS = {
  '/about-us/': '/',
  '/services/': '/residential/',
  '/services/lawn-care/': '/residential/',
  '/services/mulch-installation/': '/residential/',
  '/services/hedge-trimming/': '/residential/',
  '/services/yard-cleanups/': '/residential/',
  '/gallery/': '/',
  '/locations/': '/',
  '/locations/palm-bay-fl/': '/',
  '/west-melbourne-fl/': '/',
  '/locations/melbourne-fl/': '/',
  '/locations/bayside-lakes-fl/': '/',
  '/malabar-fl/': '/',
  '/lockmar-fl/': '/',
  '/blog/': '/',
  '/category/lawn-care/': '/',
  '/author/admin2023/': '/',
  '/contact-us/': '/contact/',
  '/finding-residential-lawn-maintenance-near-me-in-brevard-county-fl/': '/residential/',
  '/when-should-you-start-fertilizing-your-florida-lawn/': '/residential/',
  '/florida-summer-lawn-care-how-to-keep-your-grass-green-when-its-95-degrees/': '/residential/',
  '/hurricane-season-lawn-prep-7-steps-to-protect-your-yard-before-the-storm/': '/residential/',
  '/trulawns-professional-mulch-spreading-service/': '/residential/',
  '/yard-cleanup-service-near-me-in-brevard-county/': '/residential/',
  '/good-hedge-plants-for-florida-a-trulawns-guide/': '/residential/',
  '/searching-for-the-best-shrub-trimming-service-near-me/': '/residential/',
  '/find-dependable-grass-cutting-services-near-me-in-palm-bay-fl/': '/residential/',
  '/when-to-mow-new-sod-first-mow-timing-and-tips/': '/residential/',
  '/palm-bay-lawn-service-expert-lawn-care-maintenance/': '/',
  '/professional-hedge-trimming-in-palm-bay-florida/': '/residential/'
}

module.exports = {
  site: {
    // Production address: https, no trailing slash. Canonical links, the
    // sitemap and link previews use it.
    url: 'https://trulawnsfl.com',
    language: 'en-US',
    locale: 'en_US',
    // Browser address-bar color on phones (the header green)
    themeColor: '#0F4A30',
    // Image in site/img used as the logo in search-engine data
    logoImage: 'logo',
    // Link-preview image in site/static (1200x630)
    ogImage: 'og-image.png',
    ogImageAlt: 'Tru Lawns Turf and Landscape: Lawn Care in Palm Bay, FL'
  },

  business: {
    name: 'Tru Lawns',
    // schema.org type. LandscapingBusiness is NOT a schema.org type
    // (schema.org/LandscapingBusiness is a 404), so this is LocalBusiness.
    schemaType: 'LocalBusiness',
    description: 'Lawn care and landscape maintenance for homes and commercial properties in Palm Bay and Brevard County, FL.',

    // Written exactly like this everywhere. It must match the Google
    // Business Profile character for character.
    phone: {
      e164: '+13215497011', // for tel: and sms: links and search engines
      display: '(321) 549-7011' // what people see
    },
    email: 'info@trulawnsfl.com',

    // Service-area business: the site shows "Palm Bay, FL" only. The street
    // address is Tim's home, so it stays private: while publish is false it
    // is not output anywhere (not on the pages, not in the schema).
    address: {
      street: '256 Wavecrest Ave NE',
      city: 'Palm Bay',
      region: 'FL',
      regionName: 'Florida',
      postalCode: '32907',
      country: 'US',
      publish: false
    },
    county: 'Brevard County',

    // Towns served, in the order shown (confirmed by Tim). If
    // areaServedConfirmed is false, areaServedNote shows next to the list.
    areaServed: ['Palm Bay', 'West Melbourne', 'Melbourne', 'Eau Gallie', 'Bayside Lakes', 'Malabar', 'Lockmar', 'Indialantic', 'Melbourne Beach', 'Satellite Beach', 'Indian Harbour Beach'],
    areaServedConfirmed: true,
    // e.g. '[CLIENT: confirm towns]'; empty here because the list is confirmed
    areaServedNote: '',

    // Opening hours. dayRange, timeRange and closed are shown in the footer
    // and on the contact page (the time range never breaks across lines);
    // text is the same in one sentence. days/opens/closes go to search
    // engines (openingHoursSpecification).
    hours: {
      days: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
      opens: '07:00',
      closes: '17:00',
      dayRange: 'Monday–Friday',
      timeRange: '7:00 AM–5:00 PM',
      closed: 'Closed Saturday and Sunday',
      text: 'Monday–Friday, 7:00 AM–5:00 PM. Closed Saturday and Sunday.'
    },
    // Shown as "since 2018" (never a number of years, which goes out of date)
    foundedYear: 2018,
    // Shown as "Insured". Licensing is deliberately not advertised.
    insured: true,

    // Profiles that are the same business (schema.org sameAs). Placeholders
    // are left out of the schema automatically.
    profiles: {
      googleBusinessProfile: 'https://maps.google.com/?cid=520029233792735978',
      facebook: 'https://www.facebook.com/p/TruLawns-Turf-And-Landscape-100054260558104/'
    },

    // One schema.org Service per audience page
    services: [
      {
        id: 'residential',
        name: 'Residential lawn care',
        serviceType: 'Lawn care',
        path: '/residential/',
        description: 'Lawn mowing, edging, trimming, hedge and tree trimming, mulch, sod and yard cleanups for homes in Palm Bay and Brevard County.'
      },
      {
        id: 'commercial',
        name: 'Commercial lawn care',
        serviceType: 'Commercial landscape maintenance',
        path: '/commercial/',
        description: 'Recurring grounds maintenance for HOA common areas, retail and office properties and rental properties in Palm Bay and Brevard County.'
      }
    ]
  },

  // "Website by" line at the bottom of the footer. Delete it (or set it to null) to hide the line.
  // The link gets ?utm_source=<utmSource>&utm_medium=footer&utm_campaign=credit.
  credit: { text: 'Designed and cared for by', name: 'Made By Sadegh', url: 'https://madebysadegh.work/', location: 'Palm Bay, FL', utmSource: 'trulawnsfl' },

  nav: [
    { label: 'For your home', url: '/residential/' },
    { label: 'For businesses', url: '/commercial/' },
    { label: 'Contact', url: '/contact/' }
  ],

  forms: {
    quote: {
      // Sent through the mbs-forms Worker (NIZAR22/mbs-forms). Who gets the
      // lead email, the sender address and the auto-reply are set there, in
      // src/config/clients.js under this clientId. Nothing here is secret.
      endpoint: 'https://forms.madebysadegh.work/submit',
      clientId: 'tru-lawns',
      // Cloudflare Turnstile site key: the shared "MBS client forms" widget.
      // The site's hostname must be on that widget's hostname list.
      turnstileSiteKey: '0x4AAAAAAGaQnJap5qecygwR',
      // Shown after a send; keep it the same as replyPromise in clients.js
      replyPromise: 'within 3 business days'
    }
  },

  // Old-site URLs -> new pages, written to _redirects (Cloudflare Pages) with
  // an nginx version in a comment. 301 keeps the old pages' Google ranking.
  redirects: Object.entries(OLD_URLS).flatMap(([from, to]) => [
    { from, to, status: 301 },
    { from: from.replace(/\/$/, ''), to, status: 301 }
  ]),

  build: {
    // Widths each photo is made at (WebP); the browser picks the right one.
    // A photo is never made wider than it is, so 1600 only adds a full-size
    // copy of photos wider than 1200 (the home banner, 1376px).
    imageWidths: [480, 800, 1200, 1600],
    // Images in site/img that also get a JPG copy for browsers without WebP
    jpgFallback: ['hero-banner', 'residential', 'commercial'],
    // Put the CSS inside each page: fastest first paint for a small site
    inlineCss: true
  }
}
