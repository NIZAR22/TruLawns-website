/**
 * Schema.org structured data (JSON-LD) for a local service business, built
 * only from the site config. Nothing here is specific to one client.
 *
 * Rules it follows:
 * - Type comes from config (default LocalBusiness). Use only real schema.org
 *   types: check https://schema.org/<Type> before changing it.
 * - The street address is never output. Service-area businesses list the town
 *   and region only; set business.address.publish to true to add the street.
 * - Values still holding a placeholder ("[TIM: …]", "TODO…") are left out, so
 *   search engines never see one.
 * - No aggregateRating or review counts: only add those when the reviews are
 *   real, current and shown on the same page.
 */

const { isPlaceholder } = require('./placeholders')

/**
 * Removes empty values and placeholders from an object, recursively
 * @param {*} value - Any JSON value
 * @returns {*} The cleaned value, or undefined when nothing is left
 */
function clean (value) {
  if (Array.isArray(value)) {
    const items = value.map(clean).filter(item => item !== undefined)
    return items.length ? items : undefined
  }
  if (value && typeof value === 'object') {
    const out = {}
    for (const [key, item] of Object.entries(value)) {
      const cleaned = clean(item)
      if (cleaned !== undefined) out[key] = cleaned
    }
    return Object.keys(out).length ? out : undefined
  }
  if (value === null || value === undefined || value === '') return undefined
  if (typeof value === 'string' && isPlaceholder(value)) return undefined
  return value
}

/**
 * Builds the JSON-LD graph for one page
 * @param {Object} config - Site config (site.config.js)
 * @param {Object} page - Page front matter; page.service names a service id
 *   from business.services to describe on this page
 * @param {Object} assets - { logo: absolute URL, image: absolute URL }
 * @returns {string} JSON for a <script type="application/ld+json"> block
 */
function buildSchema (config, page, assets) {
  const { site, business } = config
  const home = `${site.url}/`
  const businessId = `${home}#business`

  const areaServed = (business.areaServed || []).map(town => ({
    '@type': 'City',
    name: `${town}, ${business.address.region}`
  }))

  const address = {
    '@type': 'PostalAddress',
    addressLocality: business.address.city,
    addressRegion: business.address.region,
    addressCountry: business.address.country
  }
  if (business.address.publish) {
    address.streetAddress = business.address.street
    address.postalCode = business.address.postalCode
  }

  const hours = business.hours
  const services = (business.services || []).map(service => ({
    '@type': 'Service',
    '@id': `${site.url}${service.path}#service`,
    name: service.name,
    serviceType: service.serviceType,
    description: service.description,
    url: `${site.url}${service.path}`,
    provider: { '@id': businessId },
    areaServed
  }))

  const organization = {
    '@type': business.schemaType || 'LocalBusiness',
    '@id': businessId,
    name: business.name,
    url: home,
    telephone: business.phone.e164,
    email: business.email,
    logo: assets.logo,
    image: assets.image,
    description: business.description,
    address,
    areaServed,
    openingHoursSpecification: hours && hours.days && hours.days.length
      ? [{ '@type': 'OpeningHoursSpecification', dayOfWeek: hours.days, opens: hours.opens, closes: hours.closes }]
      : undefined,
    foundingDate: business.foundedYear ? String(business.foundedYear) : undefined,
    sameAs: Object.values(business.profiles || {}),
    hasOfferCatalog: services.length
      ? {
          '@type': 'OfferCatalog',
          name: `${business.name} services`,
          itemListElement: services.map(service => ({
            '@type': 'Offer',
            itemOffered: { '@id': service['@id'] }
          }))
        }
      : undefined
  }

  const graph = [organization, ...services]
  if (page.path) {
    graph.push({
      '@type': 'WebPage',
      '@id': `${site.url}${page.path}#webpage`,
      url: `${site.url}${page.path}`,
      name: page.title,
      description: page.description,
      about: { '@id': page.service ? `${site.url}${page.path}#service` : businessId },
      isPartOf: { '@type': 'WebSite', '@id': `${home}#website`, url: home, name: business.name }
    })
  }

  const data = clean({ '@context': 'https://schema.org', '@graph': graph })
  // Escape "<" so no value can close the <script> tag early
  return JSON.stringify(data).replace(/</g, '\\u003c')
}

module.exports = { buildSchema, clean }
