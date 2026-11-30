/**
 * Site config: everything about the business in one place. Every page, the
 * header, the footer, the contact bar, the quote form and the search-engine
 * data (schema, sitemap, redirects) read from here. Change a detail here once
 * and it changes everywhere.
 *
 * Placeholders: anything still to confirm is written [TIM: what's needed].
 * It shows highlighted on the page and is kept out of search-engine data;
 * the build lists all of them. Keys start with TODO until set.
 *
 * Keys can also come from environment variables (or a .env file next to this
 * one, which git ignores), so they don't have to be committed:
 *   EMAILJS_PUBLIC_KEY, EMAILJS_SERVICE_ID, EMAILJS_TEMPLATE_ID, RECAPTCHA_SITE_KEY
 */

const env = name => process.env[name] || process.env[`VUE_APP_${name}`]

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
    ogImage: 'og-image.png'
  },

  business: {
    name: 'Tru Lawns',
    owner: 'Tim Jackson',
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
    email: 'trulawnsfl@gmail.com',

    // Service-area business: the site shows "Palm Bay, FL" only.
    // TODO: confirm with Tim whether the street address should ever be
    // public. While publish is false it is not output anywhere: not on the
    // pages, not in the schema.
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

    // Towns served, in the order shown. [TIM: confirm towns] appears next
    // to the list on the site until this list is confirmed; then set
    // areaServedConfirmed to true.
    areaServed: ['Palm Bay', 'West Melbourne', 'Melbourne', 'Bayside Lakes', 'Malabar', 'Lockmar Estates'],
    areaServedConfirmed: false,
    areaServedNote: '[TIM: confirm towns]',

    // Opening hours. Shown on the contact page and given to search engines
    // once set, e.g. { days: ['Monday', …, 'Friday'], opens: '08:00', closes: '17:00', text: 'Mon–Fri, 8 am – 5 pm' }
    hours: { text: '[TIM: business hours]' },
    foundedYear: null,
    yearsNote: '[TIM: years in business]',
    licensedInsured: true,

    // Profiles that are the same business (schema.org sameAs). Placeholders
    // are left out of the schema automatically.
    profiles: {
      googleBusinessProfile: '[TIM: Google Business Profile link]',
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

  nav: [
    { label: 'For your home', url: '/residential/' },
    { label: 'For businesses', url: '/commercial/' },
    { label: 'Contact', url: '/contact/' }
  ],

  forms: {
    quote: {
      // EmailJS (https://dashboard.emailjs.com). These end up in the page
      // anyway (EmailJS public keys are meant to be public).
      emailjs: {
        publicKey: env('EMAILJS_PUBLIC_KEY') || 'TODO_EMAILJS_PUBLIC_KEY',
        serviceId: env('EMAILJS_SERVICE_ID') || 'TODO_EMAILJS_SERVICE_ID',
        templateId: env('EMAILJS_TEMPLATE_ID') || 'TODO_EMAILJS_TEMPLATE_ID'
      },
      // TODO: create a reCAPTCHA v2 "I'm not a robot" checkbox key for
      // trulawnsfl.com at https://www.google.com/recaptcha/admin, put the
      // SITE key here (the secret key goes in EmailJS, never here), and turn
      // on "Enable reCAPTCHA V2 verification" in the EmailJS template
      // settings. Development builds use Google's test key until then.
      recaptchaSiteKey: env('RECAPTCHA_SITE_KEY') || 'TODO_RECAPTCHA_SITE_KEY'
    }
  },

  // Old-site URLs -> new pages, written to _redirects (Cloudflare Pages) with
  // an nginx version in a comment. 301 keeps the old pages' Google ranking.
  // TODO: fill in from the old site's URL list, e.g.
  //   { from: '/services', to: '/residential/' },
  //   { from: '/commercial-services', to: '/commercial/' },
  //   { from: '/contact-us', to: '/contact/' },
  redirects: [],

  build: {
    // Widths each photo is made at (WebP); the browser picks the right one
    imageWidths: [480, 800, 1200],
    // Put the CSS inside each page: fastest first paint for a small site
    inlineCss: true
  }
}
