/**
 * Customer reviews, copied word for word from the testimonials on Tru Lawns'
 * previous website (typos included: they're the customers' words). First name
 * and last initial only. "audience" decides which page shows them.
 * Don't add a review unless you have its full, real text. These are not
 * marked up as schema.org reviews or ratings.
 */
const reviews = [
  {
    name: 'Jade Z.',
    audience: 'home',
    text: 'Watched TruLawns mow my neighbors yard for a few months and knew I had to have him! Over the last few months he has done a fantastic job always communicating any issues or conflicts that arise. My lawn is always mowed even with perfect edges. I\'m very pleased with all aspects of the services I have received.'
  },
  {
    name: 'Sean R.',
    // Not shown: it names the owner, who doesn't want to be the face of the
    // business. A customer's words aren't edited, so the review is held back.
    hidden: true,
    audience: 'home',
    text: 'Tim is awesome! He always shows up and cuts the lawn with perfection. If you are looking for a good honest lawn guy, Tim is you dude.'
  },
  {
    name: 'Alyssa L.',
    audience: 'home',
    text: 'Trulawns is a fantastic company. They are ALWAYS on time and do extremely good work. I’m so happy I found them!!'
  },
  {
    name: 'Jake F.',
    audience: 'home',
    text: 'TruLawns does an amazing job each service. Always very polite if I have questions, and they always do a thorough job cleaning up after service. They will go above and beyond to ensure your yard is the best looking yard in the block'
  },
  {
    name: 'Deborah E.',
    audience: 'home',
    text: 'Tru Lawns lawn care always goes an excellent job They always communicate with me and are very punctual .. I would highly recommend them.. I never have to worry about them showing up ...'
  },
  {
    name: 'Tammy L.',
    audience: 'business',
    text: 'TruLawns has done an amazing job for our company. Always very professional, responsive and goes above and beyond. Highly recommend!'
  },
  {
    name: 'Patrick K.',
    audience: 'both',
    text: 'No one else I would trust more than TruLawns. Dependable. High quality. Trustworthy. Everything you could ask for.'
  }
]

const shown = reviews.filter(r => !r.hidden)

module.exports = {
  all: shown,
  // Homes page: everything but the business review
  home: shown.filter(r => r.audience !== 'business'),
  // Businesses page: the business review first, then the general one
  business: shown.filter(r => r.audience !== 'home'),
  // Home page: a short pick (Tammy speaks for a company)
  featured: ['Patrick K.', 'Jade Z.', 'Tammy L.'].map(name => shown.find(r => r.name === name))
}
