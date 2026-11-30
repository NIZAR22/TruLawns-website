/**
 * Placeholders mark facts the client hasn't confirmed yet, written as
 * [WHO: what is needed], e.g. [TIM: business hours]. Keys and IDs that still
 * need setting up start with TODO, e.g. TODO_EMAILJS_PUBLIC_KEY.
 *
 * The build highlights placeholders on the page (so nobody mistakes them for
 * real copy), keeps them out of structured data, and lists every one at the
 * end of the build so they can be filled in before launch.
 */

// [WHO: anything but a closing bracket]; WHO is capitals, e.g. TIM or CLIENT
const PLACEHOLDER = /\[[A-Z][A-Z]*: [^\]]+\]/g
const TODO_KEY = /^TODO/

/**
 * @param {string} value - Any string
 * @returns {boolean} True when it contains a placeholder or is a TODO key
 */
function isPlaceholder (value) {
  PLACEHOLDER.lastIndex = 0
  return TODO_KEY.test(value) || PLACEHOLDER.test(value)
}

/**
 * Lists the placeholders in some text
 * @param {string} text - Any text
 * @returns {string[]} Placeholders in the order they appear
 */
function findPlaceholders (text) {
  return text.match(PLACEHOLDER) || []
}

/**
 * Wraps placeholders that appear in page text in <mark class="placeholder">
 * so they stand out. Text inside tags (attributes) and inside <script>,
 * <style>, <title> and <textarea> is left alone.
 * @param {string} html - A whole HTML document
 * @returns {string} The document with visible placeholders marked
 */
function markPlaceholders (html) {
  const skip = /<(script|style|title|textarea)\b[\s\S]*?<\/\1>|<[^>]+>/gi
  let out = ''
  let last = 0
  let match
  while ((match = skip.exec(html))) {
    out += html.slice(last, match.index).replace(PLACEHOLDER, found => `<mark class="placeholder">${found}</mark>`)
    out += match[0]
    last = skip.lastIndex
  }
  return out + html.slice(last).replace(PLACEHOLDER, found => `<mark class="placeholder">${found}</mark>`)
}

module.exports = { isPlaceholder, findPlaceholders, markPlaceholders, PLACEHOLDER }
