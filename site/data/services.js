/**
 * Services, as listed on the current site. "residential" is the list on the
 * homes page and the quote form's checkboxes; "commercial" is the property
 * types on the businesses page. Don't add a service Tim hasn't confirmed.
 */
module.exports = {
  residential: [
    {
      name: 'Lawn care and mowing',
      href: '/services/lawn-care/',
      icon: 'mower',
      text: 'Mowing, edging, string trimming and blowing off walks and drives, on a regular schedule.'
    },
    {
      name: 'Hedge and shrub trimming',
      href: '/services/hedge-trimming/',
      icon: 'shears',
      text: 'Hedges and shrubs shaped and kept neat.'
    },
    {
      name: 'Tree and palm trimming',
      href: '/services/tree-palm-trimming/',
      icon: 'palm',
      text: 'Small trees and palms trimmed and kept clear of the house.'
    },
    {
      name: 'Mulch installation',
      href: '/services/mulch-installation/',
      icon: 'beds',
      text: 'Fresh mulch spread in garden beds and planting areas.'
    },
    {
      name: 'Yard cleanups and leaf removal',
      href: '/services/yard-cleanups/',
      icon: 'leaf',
      text: 'Leaves raked and hauled off, debris cleared, and overgrown yards brought back into shape.'
    },
    {
      name: 'Sod installation',
      href: '/services/sod-installation/',
      icon: 'sod',
      text: 'New sod laid where a lawn is bare or damaged.'
    }
  ],

  commercial: [
    {
      name: 'HOA common areas',
      icon: 'community',
      text: 'Common-area lawns, entrances and shared green space, kept to a consistent standard.'
    },
    {
      name: 'Retail and office properties',
      icon: 'storefront',
      text: 'Lawns, beds and edges around storefronts and offices, so the property looks cared for.'
    },
    {
      name: 'Rental properties',
      icon: 'keys',
      text: 'Rental homes kept mowed and tidy on a set schedule, whether or not a tenant is in.'
    }
  ]
}
