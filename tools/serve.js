'use strict';

// Local preview of the static map and the read-only routes in vercel.json.
const http = require('node:http');
const fs = require('node:fs');
const handler = require('../api/trails');
const { rewrites } = require('../vercel.json');
const types = { html: 'text/html', json: 'application/json', js: 'text/javascript',
  css: 'text/css', svg: 'image/svg+xml', txt: 'text/plain', xml: 'application/xml', mp4: 'video/mp4' };

function serve(req, res) {
  const url = new URL(req.url, 'http://localhost');
  let path = url.pathname;
  for (const rule of rewrites) {
    const parts = path.split('/');
    const pattern = rule.source.split('/');
    if (pattern.length !== parts.length ||
        pattern.some((key, i) => !key.startsWith(':') && key !== parts[i])) continue;
    let target = rule.destination;
    pattern.forEach((key, i) => { if (key.startsWith(':')) target = target.replace(key, parts[i]); });
    const dest = new URL(target, url.origin);
    path = dest.pathname;
    for (const [k,v] of dest.searchParams) url.searchParams.set(k,v);
    break;
  }
  if (path === '/api/trails') {
    req.query = Object.fromEntries(url.searchParams);
    return handler(req, res);
  }
  if (!/^\/(viewer\/[\w.-]+|data\/viz(?:-ext)?\/[\w.-]+|docs\/media\/[\w.-]+|favicon\.svg|robots\.txt|llms\.txt|sitemap\.xml)$/.test(path)) {
    res.writeHead(404).end();
    return;
  }
  res.setHeader('Content-Type', types[path.split('.').pop()] || 'application/octet-stream');
  fs.createReadStream('.' + path).on('error', () => res.writeHead(404).end()).pipe(res);
}

if (require.main === module) {
  const port = Number(process.argv[2] || 8137);
  http.createServer(serve).listen(port, '127.0.0.1', () => console.log('http://127.0.0.1:' + port));
}
module.exports = serve;
