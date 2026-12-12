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
  // Pages that now exist (/services/..., /locations/...) are NOT listed here:
  // a redirect would beat the real page on Cloudflare Pages.
  '/about-us/': '/',
  '/gallery/': '/',
  '/blog/': '/',
  '/author/admin2023/': '/',
  '/contact-us/': '/contact/',
  '/category/uncategorized/': '/',
  '/category/lawn-care/': '/services/lawn-care/',
  // Old town pages -> the new town pages
  '/west-melbourne-fl/': '/locations/west-melbourne-fl/',
  '/malabar-fl/': '/locations/malabar-fl/',
  '/lockmar-fl/': '/locations/palm-bay-fl/',
  '/high-quality-lawn-care-melbourne-fl/': '/locations/melbourne-fl/',
  '/how-to-choose-the-best-lawn-service-in-melbourne-fl-compared-10-things-you-should-know/': '/tips/choosing-a-lawn-service/',
  // Old service pages (lowercase "-fl" location pages)
  '/locations/lawn-care-fl/': '/services/lawn-care/',
  '/locations/hedge-trimming-fl/': '/services/hedge-trimming/',
  '/locations/sod-installation-fl/': '/services/sod-installation/',
  '/locations/flower-bed-mulching-fl/': '/services/mulch-installation/',
  // Old blog posts -> the closest service or audience page
  '/sod-installation-in-palm-bay-everything-you-need-to-succeed/': '/tips/new-sod-guide/',
  '/when-to-mow-new-sod-first-mow-timing-and-tips/': '/services/sod-installation/',
  '/native-plants-vs-traditional-landscaping-which-is-better-for-your-palm-bay-property/': '/tips/native-vs-traditional-landscaping/',
  '/10-reasons-your-palm-bay-lawn-isnt-thriving-and-how-professional-mowing-service-fixes-it/': '/tips/why-your-lawn-isnt-thriving/',
  '/finding-residential-lawn-maintenance-near-me-in-brevard-county-fl/': '/services/lawn-care/',
  '/when-should-you-start-fertilizing-your-florida-lawn/': '/tips/when-to-fertilize-florida-lawn/',
  '/florida-summer-lawn-care-how-to-keep-your-grass-green-when-its-95-degrees/': '/tips/florida-summer-lawn-care/',
  '/find-dependable-grass-cutting-services-near-me-in-palm-bay-fl/': '/services/lawn-care/',
  '/palm-bay-lawn-service-expert-lawn-care-maintenance/': '/services/lawn-care/',
  '/hurricane-season-lawn-prep-7-steps-to-protect-your-yard-before-the-storm/': '/tips/hurricane-season-yard-prep/',
  '/trulawns-professional-mulch-spreading-service/': '/services/mulch-installation/',
  '/yard-cleanup-service-near-me-in-brevard-county/': '/services/yard-cleanups/',
  '/good-hedge-plants-for-florida-a-trulawns-guide/': '/tips/florida-hedge-plants/',
  '/searching-for-the-best-shrub-trimming-service-near-me/': '/tips/florida-hedge-plants/',
  '/professional-hedge-trimming-in-palm-bay-florida/': '/services/hedge-trimming/'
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
    ogImageAlt: 'TruLawns Turf and Landscape: Lawn Care in Palm Bay, FL'
  },

  business: {
    name: 'TruLawns',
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
    areaServed: ['Palm Bay', 'West Melbourne', 'Melbourne', 'Eau Gallie', 'Bayside Lakes', 'Malabar', 'Lockmar', 'Indialantic', 'Melbourne Beach'],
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
  credit: { text: 'Designed and cared for by', name: 'Made By Sadegh', url: 'https://madebysadegh.work/', utmSource: 'trulawnsfl' },

  // Landing pages: one page per town and per service (site/pages/locations,
  // site/pages/services). The hubs, footer, "Areas we serve" rows and the
  // schema all read these two lists.
  landing: {
    towns: [
      { slug: 'palm-bay-fl', path: '/locations/palm-bay-fl/', name: 'Palm Bay', label: 'Palm Bay, FL' },
      { slug: 'melbourne-fl', path: '/locations/melbourne-fl/', name: 'Melbourne', label: 'Melbourne, FL' },
      { slug: 'west-melbourne-fl', path: '/locations/west-melbourne-fl/', name: 'West Melbourne', label: 'West Melbourne, FL' },
      { slug: 'malabar-fl', path: '/locations/malabar-fl/', name: 'Malabar', label: 'Malabar, FL' },
      { slug: 'bayside-lakes-fl', path: '/locations/bayside-lakes-fl/', name: 'Bayside Lakes', label: 'Bayside Lakes, Palm Bay, FL', short: 'Bayside Lakes (Palm Bay)' },
      { slug: 'indialantic-fl', path: '/locations/indialantic-fl/', name: 'Indialantic', label: 'Indialantic, FL' },
      { slug: 'melbourne-beach-fl', path: '/locations/melbourne-beach-fl/', name: 'Melbourne Beach', label: 'Melbourne Beach, FL' }
    ],
    tips: [
      { slug: 'florida-hedge-plants', path: '/tips/florida-hedge-plants/', title: 'Best Hedge Plants for Florida Yards', summary: 'Hedge plants that suit Central and East Florida yards, and how to pick one.' },
      { slug: 'when-to-fertilize-florida-lawn', path: '/tips/when-to-fertilize-florida-lawn/', title: 'When to Fertilize Your Lawn in Brevard County', summary: 'Brevard County fertilizer rules, the summer ban and how to find out what your lawn needs.' },
      { slug: 'hurricane-season-yard-prep', path: '/tips/hurricane-season-yard-prep/', title: 'Hurricane Season Yard Prep: 7 Steps', summary: 'Seven simple steps to get your yard ready before the next storm.' },
      { slug: 'florida-summer-lawn-care', path: '/tips/florida-summer-lawn-care/', title: 'Keeping Your Lawn Green in a Florida Summer', summary: 'How to keep grass healthy through heat, rain and the summer fertilizer ban.' },
      { slug: 'native-vs-traditional-landscaping', path: '/tips/native-vs-traditional-landscaping/', title: 'Native vs. Traditional Landscaping in Palm Bay', summary: 'How native plantings and traditional lawns compare, and when a mix makes sense.' },
      { slug: 'new-sod-guide', path: '/tips/new-sod-guide/', title: 'New Sod in Palm Bay: How to Help It Take Root', summary: 'What to do in the first weeks so new sod roots well.' },
      { slug: 'why-your-lawn-isnt-thriving', path: '/tips/why-your-lawn-isnt-thriving/', title: "Why Your Palm Bay Lawn Isn't Thriving", summary: 'Common reasons a lawn struggles, and how to tell which one is yours.' },
      { slug: 'choosing-a-lawn-service', path: '/tips/choosing-a-lawn-service/', title: 'How to Choose a Lawn Service in Melbourne, FL', summary: 'Questions to ask before you hire a lawn service.' }
    ],
    services: [
      { slug: 'lawn-care', path: '/services/lawn-care/', name: 'Lawn care and mowing', short: 'Lawn care', icon: 'mower', serviceType: 'Lawn mowing and care' },
      { slug: 'hedge-trimming', path: '/services/hedge-trimming/', name: 'Hedge and shrub trimming', short: 'Hedge trimming', icon: 'shears', serviceType: 'Hedge and shrub trimming' },
      { slug: 'tree-palm-trimming', path: '/services/tree-palm-trimming/', name: 'Tree and palm trimming', short: 'Tree and palm trimming', icon: 'palm', serviceType: 'Tree and palm trimming' },
      { slug: 'mulch-installation', path: '/services/mulch-installation/', name: 'Mulch installation', short: 'Mulch installation', icon: 'beds', serviceType: 'Mulch installation' },
      { slug: 'sod-installation', path: '/services/sod-installation/', name: 'Sod installation', short: 'Sod installation', icon: 'sod', serviceType: 'Sod installation' },
      { slug: 'yard-cleanups', path: '/services/yard-cleanups/', name: 'Yard cleanups and leaf removal', short: 'Yard cleanups', icon: 'leaf', serviceType: 'Yard cleanup and leaf removal' }
    ]
  },

  nav: [
    { label: 'For your home', url: '/residential/' },
    { label: 'For businesses', url: '/commercial/' },
    { label: 'Services', url: '/services/' },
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
    jpgFallback: ['hero-banner', 'residential', 'commercial', 'commercial_property'],
    // Put the CSS inside each page: fastest first paint for a small site
    inlineCss: true
  }
}
