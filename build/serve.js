#!/usr/bin/env node
/**
 * Serves dist/ on http://localhost:8080 the way a static host would:
 * /residential/ -> residential/index.html, unknown paths -> 404.html.
 *   node build/serve.js [dir] [--port 8080]
 */
const http = require('http')
const fs = require('fs')
const path = require('path')

const args = process.argv.slice(2)
const root = path.resolve(args.find(a => !a.startsWith('--') && args[args.indexOf(a) - 1] !== '--port') || 'dist')
const port = Number(args.includes('--port') ? args[args.indexOf('--port') + 1] : process.env.PORT || 8080)
const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.xml': 'application/xml',
  '.txt': 'text/plain'
}

http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split('?')[0])
  let file = path.join(root, url)
  if (!file.startsWith(root)) { res.writeHead(403); return res.end() }
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html')
  let status = 200
  if (!fs.existsSync(file)) {
    // /residential -> /residential/ like most static hosts
    if (fs.existsSync(path.join(root, url, 'index.html'))) { res.writeHead(301, { Location: url + '/' }); return res.end() }
    file = path.join(root, '404.html')
    status = 404
  }
  res.writeHead(status, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' })
  fs.createReadStream(file).pipe(res)
}).listen(port, () => console.log(`Serving ${path.relative(process.cwd(), root) || '.'} at http://localhost:${port}`)) // eslint-disable-line no-console
