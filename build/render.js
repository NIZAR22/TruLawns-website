/**
 * A very small template language for static pages. It knows nothing about any
 * particular business; pages, partials and data supply all of that.
 *
 *   {{ path.to.value }}            value, HTML-escaped
 *   {{{ path.to.value }}}          value, inserted as-is (trusted HTML only)
 *   {{> partial-name }}            another template from the partials folder
 *   {{#each list}} … {{/each}}     repeat for each item; inside, {{this}},
 *                                  {{this.name}} and {{@index}} (0-based)
 *   {{#if path}} … {{else}} … {{/if}}
 *   {{#unless path}} … {{/unless}}
 *   {{helper arg key="value"}}     call a helper registered by the build
 *
 * Paths are looked up in the innermost {{#each}} item first, then in the
 * page's data. A missing value renders as an empty string, so the build
 * checks for missing required values separately rather than here.
 */

const TAG = /\{\{\{\s*([\s\S]+?)\s*\}\}\}|\{\{\s*([\s\S]+?)\s*\}\}/g

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }

/**
 * Escapes text for use in HTML content and attribute values
 * @param {*} value - Anything; null and undefined become ''
 * @returns {string} Escaped text
 */
function escapeHtml (value) {
  if (value === null || value === undefined) return ''
  return String(value).replace(/[&<>"']/g, ch => ESCAPES[ch])
}

/**
 * Splits a helper call into its name, positional arguments and key="value"
 * pairs. Quoted strings may contain spaces.
 * @param {string} source - e.g. img crew alt="Three people" sizes="100vw"
 * @returns {{ name: string, args: string[], hash: Object<string,string> }}
 */
function parseCall (source) {
  const parts = source.match(/(\w[\w-]*)="([^"]*)"|"([^"]*)"|(\S+)/g) || []
  const [name, ...rest] = parts
  const args = []
  const hash = {}
  for (const part of rest) {
    const pair = part.match(/^(\w[\w-]*)="([^"]*)"$/)
    if (pair) hash[pair[1]] = pair[2]
    // "quoted" is always literal text; bare words are looked up as data
    // first and used as text when there's no such value ({{icon phone}})
    else if (part.startsWith('"')) args.push({ literal: part.slice(1, -1) })
    else args.push({ path: part })
  }
  return { name, args, hash }
}

/**
 * Turns template source into a tree of text, values, blocks, partials and
 * helper calls
 * @param {string} source - Template source
 * @returns {Array<Object>} Nodes
 */
function parse (source) {
  const root = { children: [] }
  const stack = [root]
  let last = 0
  let match
  TAG.lastIndex = 0

  while ((match = TAG.exec(source))) {
    const current = stack[stack.length - 1]
    if (match.index > last) current.children.push({ type: 'text', value: source.slice(last, match.index) })
    last = TAG.lastIndex

    if (match[1] !== undefined) {
      current.children.push({ type: 'value', path: match[1], raw: true })
      continue
    }

    const tag = match[2]
    if (tag.startsWith('!')) continue // {{! comment }}

    if (tag.startsWith('>')) {
      current.children.push({ type: 'partial', name: tag.slice(1).trim() })
    } else if (tag.startsWith('#')) {
      const [kind, ...rest] = tag.slice(1).trim().split(/\s+/)
      const block = { type: 'block', kind, path: rest.join(' '), children: [], otherwise: [] }
      current.children.push(block)
      stack.push(block)
    } else if (tag === 'else') {
      if (stack.length === 1) throw new Error('{{else}} outside a block')
      // Children added from here to {{/…}} are the else branch; split at the close
      current.inElse = true
      current.elseStart = current.children.length
    } else if (tag.startsWith('/')) {
      const kind = tag.slice(1).trim()
      const block = stack.pop()
      if (!block || block.kind !== kind) throw new Error(`Unexpected {{/${kind}}}`)
      if (block.inElse) {
        block.otherwise = block.children.slice(block.elseStart)
        block.children = block.children.slice(0, block.elseStart)
      }
    } else if (/\s/.test(tag)) {
      current.children.push({ type: 'helper', call: parseCall(tag) })
    } else {
      current.children.push({ type: 'value', path: tag, raw: false })
    }
  }

  if (stack.length > 1) throw new Error(`Unclosed {{#${stack[stack.length - 1].kind}}}`)
  if (last < source.length) root.children.push({ type: 'text', value: source.slice(last) })
  return root.children
}

/**
 * Looks a dotted path up in the scopes, innermost first
 * @param {string} path - e.g. business.phone.display, this.name, @index
 * @param {Array<Object>} scopes - Innermost last
 * @returns {*} The value, or undefined
 */
function lookup (path, scopes) {
  if (path === 'this') return scopes[scopes.length - 1].this
  if (path === '@index') return scopes[scopes.length - 1]['@index']

  const keys = path.replace(/^this\./, '').split('.')
  const fromItem = path.startsWith('this.')
  for (let i = scopes.length - 1; i >= 0; i--) {
    let value = fromItem ? scopes[i].this : scopes[i]
    if (value === undefined || value === null) continue
    let found = true
    for (const key of keys) {
      if (value !== null && typeof value === 'object' && key in value) value = value[key]
      else { found = false; break }
    }
    if (found) return value
    if (fromItem) return undefined
  }
  return undefined
}

/**
 * True for values a template should treat as "present"; empty arrays count
 * as absent so {{#if list}} hides a section with nothing in it
 * @param {*} value - Any value
 * @returns {boolean} True when present
 */
function truthy (value) {
  return Array.isArray(value) ? value.length > 0 : Boolean(value)
}

/**
 * Renders template source
 * @param {string} source - Template source
 * @param {Object} data - Values the template can use
 * @param {Object} [options]
 * @param {Object<string,string>} [options.partials] - Partial templates by name
 * @param {Object<string,Function>} [options.helpers] - (args, hash, data) => HTML string
 * @returns {string} HTML
 */
function render (source, data, options = {}) {
  const partials = options.partials || {}
  const helpers = options.helpers || {}

  function run (nodes, scopes, depth) {
    if (depth > 20) throw new Error('Partials nested more than 20 deep (a partial may include itself)')
    let out = ''
    for (const node of nodes) {
      if (node.type === 'text') {
        out += node.value
      } else if (node.type === 'value') {
        let value = lookup(node.path, scopes)
        // A bare name that isn't a value may be a helper with no arguments, e.g. {{year}}
        if (value === undefined && helpers[node.path]) value = helpers[node.path]([], {}, scopes[0])
        out += node.raw ? (value === undefined || value === null ? '' : String(value)) : escapeHtml(value)
      } else if (node.type === 'partial') {
        if (!(node.name in partials)) throw new Error(`Unknown partial "${node.name}"`)
        out += run(parse(partials[node.name]), scopes, depth + 1)
      } else if (node.type === 'helper') {
        const helper = helpers[node.call.name]
        if (!helper) throw new Error(`Unknown helper "${node.call.name}"`)
        const args = node.call.args.map(arg => {
          if ('literal' in arg) return arg.literal
          const value = lookup(arg.path, scopes)
          return value === undefined || typeof value === 'object' ? arg.path : value
        })
        out += helper(args, node.call.hash, scopes[0])
      } else if (node.type === 'block') {
        const value = lookup(node.path, scopes)
        if (node.kind === 'each') {
          const items = Array.isArray(value) ? value : []
          if (!items.length) out += run(node.otherwise, scopes, depth)
          items.forEach((item, index) => {
            out += run(node.children, scopes.concat({ this: item, '@index': index }), depth)
          })
        } else if (node.kind === 'if' || node.kind === 'unless') {
          const show = node.kind === 'if' ? truthy(value) : !truthy(value)
          out += run(show ? node.children : node.otherwise, scopes, depth)
        } else {
          throw new Error(`Unknown block {{#${node.kind}}}`)
        }
      }
    }
    return out
  }

  return run(parse(source), [data], 0)
}

module.exports = { render, escapeHtml, parse }
