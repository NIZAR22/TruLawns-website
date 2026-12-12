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

const HUBS = { locations: 'Locations', services: 'Services', tips: 'Lawn tips' }

/**
 * BreadcrumbList for /locations/... and /services/... pages: Home > hub > page
 * (a hub itself is Home > hub). Other pages get none.
 * @param {Object} config - Site config
 * @param {Object} page - Page front matter (path, crumb)
 * @returns {Object|undefined} The BreadcrumbList node
 */
function breadcrumbs (config, page) {
  const parts = (page.path || '').split('/').filter(Boolean)
  if (!parts.length || !HUBS[parts[0]]) return undefined
  const { url } = config.site
  const trail = [{ name: 'Home', url: `${url}/` }, { name: HUBS[parts[0]], url: `${url}/${parts[0]}/` }]
  if (parts.length > 1) trail.push({ name: page.crumb || page.title, url: `${url}${page.path}` })
  return {
    '@type': 'BreadcrumbList',
    '@id': `${url}${page.path}#breadcrumbs`,
    itemListElement: trail.map((item, index) => ({ '@type': 'ListItem', position: index + 1, name: item.name, item: item.url }))
  }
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

  // Town pages (page.town = "Melbourne, FL"): the same business block, with
  // the service area narrowed to that town
  if (page.town) organization.areaServed = [{ '@type': 'City', name: page.town }]

  const graph = [organization, ...services]

  // Service pages (page.serviceType): one Service entry, offered by the
  // business across every landing-page town
  const landingTowns = ((config.landing && config.landing.towns) || []).map(town => ({ '@type': 'City', name: town.label }))
  if (page.path && page.serviceType) {
    graph.push({
      '@type': 'Service',
      '@id': `${site.url}${page.path}#service`,
      name: page.serviceName || page.serviceType,
      serviceType: page.serviceType,
      description: page.description,
      url: `${site.url}${page.path}`,
      provider: { '@id': businessId },
      areaServed: landingTowns
    })
  }

  // Articles (page.article): the business is both author and publisher
  if (page.path && page.article) {
    graph.push({
      '@type': 'Article',
      '@id': `${site.url}${page.path}#article`,
      headline: page.crumb || page.title,
      description: page.description,
      url: `${site.url}${page.path}`,
      mainEntityOfPage: { '@id': `${site.url}${page.path}#webpage` },
      author: { '@id': businessId },
      publisher: { '@id': businessId },
      datePublished: page.published,
      dateModified: page.modified || page.published
    })
  }

  // Breadcrumbs on every page below a hub (/locations/..., /services/..., /tips/...)
  const crumbs = breadcrumbs(config, page)
  if (crumbs) graph.push(crumbs)

  if (page.path) {
    graph.push({
      '@type': 'WebPage',
      '@id': `${site.url}${page.path}#webpage`,
      url: `${site.url}${page.path}`,
      name: page.title,
      description: page.description,
      about: { '@id': page.service || page.serviceType ? `${site.url}${page.path}#service` : businessId },
      isPartOf: { '@type': 'WebSite', '@id': `${home}#website`, url: home, name: business.name }
    })
  }

  const data = clean({ '@context': 'https://schema.org', '@graph': graph })
  // Escape "<" so no value can close the <script> tag early
  return JSON.stringify(data).replace(/</g, '\\u003c')
}

module.exports = { buildSchema, clean }
