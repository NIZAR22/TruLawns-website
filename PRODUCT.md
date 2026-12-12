# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Two audiences, both in Palm Bay and nearby Brevard County, FL:

- **Homeowners.** They want the lawn handled without having to think about it. They're looking for someone who shows up, does it right and is easy to reach. Their job on the site: decide whether Tru Lawns is trustworthy, then get a quote quickly, often on a phone, often by calling or texting instead of filling in a form.
- **Commercial property and facility managers.** They look after HOA common areas, retail and office lots, and rental properties. They want reliability, a consistent recurring schedule, proof of insurance and professionalism, and one point of contact who answers. Their job on the site: confirm Tru Lawns can handle their property on a regular schedule, then start a conversation or request a quote.

## Product Purpose

The website of Tru Lawns, a hands-on lawn-care business owned and run by Tim Jackson in Palm Bay, FL. It started as a demo/proposal site; Tim has signed on and it is now the production site for trulawnsfl.com.

Success means it ranks at the top of Google for local residential searches ("lawn care Palm Bay FL", "lawn mowing service Palm Bay") and commercial searches ("commercial lawn care Palm Bay", "commercial landscaping maintenance Brevard County"), and turns visitors into calls, texts, emails and quote requests.

## Positioning

A local team that sells communication, consistency and on-site management. The client does not want to be the face of the business: no owner name, "owner" or founder anywhere on the site, and no absolute promises (same crew every time, every job inspected, guaranteed). Residential and commercial work are both core, not one bolted onto the other.

## Operating Context

- Visitors arrive mostly from Google search and Google Maps on phones.
- Leads arrive by phone call, text message, email, or the quote form (sent through the mbs-forms Cloudflare Worker to Tim's inbox). The quote form asks how the visitor wants to be contacted (call, text or email).
- Tim is in the field during the day; a text or a callback is normal.
- Deploys are handled by Moira, not by this repo's maintainer. Hosting may move from GitHub Pages to Cloudflare Pages.
- trulawnsfl.com currently points to an older site built by another developer; its URLs need 301 redirects to the new pages.

## Capabilities and Constraints

- Business name: **Tru Lawns** (the logo reads "Tru Lawns Turf and Landscape"). Domain: **trulawnsfl.com**.
- Phone **(321) 549-7011** and email **info@trulawnsfl.com** are confirmed. The phone number must be written identically everywhere and match the Google Business Profile.
- **Service-area business:** show "Palm Bay, FL" only. The street address is Tim's home: no street address and no map on the site or in structured data.
- Services listed today: lawn care (mowing, edging, trimming, blowing), mulch installation, hedge trimming, yard cleanups, tree trimming (small trees and palms), sod installation.
- Service area (confirmed): Palm Bay, West Melbourne, Melbourne, Eau Gallie, Bayside Lakes, Malabar, Lockmar.
- Hours (confirmed): Monday–Friday, 7:00 AM–5:00 PM; closed Saturday and Sunday.
- Founded 2018 (confirmed). Write "since 2018", never a number of years.
- Residential mowing (confirmed): every other week in the growing season, once a month in the slow season.
- Commercial: schedules are set around each property. Don't state a visit frequency, and don't mention contracts or agreements.
- Google Business Profile: https://maps.google.com/?cid=520029233792735978 (confirmed; used for the reviews links and schema sameAs). No placeholders remain on the site. The reply time after a quote request is "within 3 business days" (Nizar's decision, also set in the mbs-forms Worker). The certificate-of-insurance offer on the Commercial page is confirmed by Tim.
- Out of scope, never to appear: an AI receptionist, 24/7 AI answering, Facebook posting.
- Quote form spam protection runs in the mbs-forms Worker (Cloudflare Turnstile, honeypot, time trap, rate limit, content rules), so it works on any static host.
- Must score 90+ on Lighthouse mobile in performance, accessibility, best practices and SEO.

## Brand Commitments

- Name, logo (TL mark with the sun and grass, "Turf and Landscape" wordmark) and the green-and-gold palette taken from it.
- Voice: plain, confident, short. Written the way a hands-on lawn guy would talk to a neighbor or a property manager. No hype, no filler.
- Must read as a real local business, not an AI template.

## Evidence on Hand

- **Insured:** confirmed; state "Insured" only. The business is licensed but the client does not want licensing marketed.
- **Reviews:** 7 five-star customer reviews copied word for word from Tru Lawns' previous website (`src/config/reviews.js`). Show them as written. Do not add an aggregateRating or a review count to structured data.
- **Photos:** a crew photo (three crew members in red shirts on a lawn with an Oak Grove HOA Yard of the Month sign, `src/assets/services.jpg`), a front-lawn photo (`src/assets/hero.jpg`), a logo banner (`src/assets/hero-banner.jpg`), logos (`src/assets/logo*.png|jpg`).
- **Absent, never to be invented:** number of customers, awards or certifications, named commercial clients, pricing, response-time guarantees. Use `[TIM: ...]` placeholders.

## Product Principles

1. **Contact is one tap away.** Call, text and email are visible on every page, and the number is the same everywhere.
2. **Two clear doors.** A homeowner and a property manager each see their own path within the first screen.
3. **Only true things.** Every claim on the page is one Tim has confirmed; anything unknown is a visible placeholder, not a guess.
4. **Local first.** Palm Bay and the Brevard towns Tim serves are named plainly; one strong page beats many thin ones.
5. **Light and fast.** Works well on a mid-range phone on a weak signal.

## Accessibility & Inclusion

WCAG 2.2 AA: text contrast, visible focus, labels on every field, tap targets 44px or larger. Many homeowners in the area are older, so the incumbent site's large, readable type is deliberate.
