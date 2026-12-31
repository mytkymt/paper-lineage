'use strict';

const { corpus, scopes } = require('../lib/corpus');
const { render, bibtex } = require('../lib/reader');

const { origin, overview, paperPath, paperPaths, shards, indexable } = require('../lib/discovery');
const limit = 50;
const coverage = 'Direct links only within the selected time-ordered corpus. Some references, venues and recent citations are missing. Clusters are inferred. Verify metadata and claims at the source DOI.';

function catalog(part) {
  const paths = [];
  if (part !== undefined) {
    paths.push(...paperPaths(corpus('all'), Number(part)));
  } else {
    paths.push('/');
    for (const scope of scopes.keys()) {
      paths.push('/fields/' + scope);
      for (const f of corpus(scope).fields) paths.push('/fields/' + scope + '/' + f.slug);
    }
  }
  return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    paths.map(p => '<url><loc>' + origin + p.replaceAll('&', '&amp;') + '</loc></url>').join('\n') + '\n</urlset>\n';
}

function query(params) {
  const { scope = 'core', field, paper, related, q = '', page, format = 'html' } = params;
  const bad = (message, status = 400) => ({ status, error: message, index: '/fields' });
  if (!scopes.has(scope) || !['html','json','bib'].includes(format)) return bad('Invalid scope or format');
  if (q.length > 160 || (page !== undefined && !/^[1-9]\d{0,5}$/.test(page))) return bad('Invalid page or query');
  if (paper !== undefined && (field !== undefined || q) || related !== undefined && (!paper || related !== '1'))
    return bad('Use a paper or a field/search query separately');
  const c = corpus(scope);
  const prefix = '/fields/' + scope;
  const info = { scope, snapshot: c.snapshot, coverage };

  function record(i) {
    const p = c.papers[i];
    const url = paperPath(scope, p.id);
    return { ...p, url, json: url + '&format=json', fieldUrl: p.slug && prefix + '/' + p.slug,
      referenceCount: c.refs[i].length, citedByCount: c.citers[i].length };
  }
  const ids = list => list.map(i => c.papers[i].id);
  function paginate(list, url, full = false) {
    const start = (Number(page || 1) - 1) * limit;
    const end = full && !page && format !== 'html' ? list.length : Math.min(start + limit, list.length);
    if (start && start >= list.length) return bad('Page out of range', 404);
    const link = n => url + (url.includes('?') ? '&' : '?') + 'page=' + n +
      (format === 'html' ? '' : '&format=' + format);
    return { total: list.length, offset: start, count: end - start, url,
      previous: start ? link(Number(page) - 1) : null, next: end < list.length ? link(Number(page || 1) + 1) : null,
      papers: list.slice(start, end).map(item => {
        if (typeof item === 'object') {
          const { i, ...evidence } = item;
          return { ...record(i), ...evidence };
        }
        const p = record(item);
        if (full && format === 'json') {
          p.referenceIds = ids(c.refs[item]);
          p.citedByIds = ids(c.citers[item]);
        }
        return p;
      }) };
  }

  if (paper !== undefined) {
    const key = paper.trim().toLowerCase().replace(/^https?:\/\/(?:dx\.)?doi\.org\//, '');
    const i = c.byId.get(key);
    if (i === undefined) {
      const hits = c.byDoi.get(key);
      if (!hits) return bad('Paper not found in this corpus', 404);
      return { ...info, kind: 'duplicates', title: 'Multiple records for this DOI', ...paginate(hits, paperPath(scope, key)) };
    }
    const seed = record(i);
    const relatedUrl = seed.url + '&related=1';
    if (related) return { ...info, kind: 'related', title: 'Related papers', seed,
      ranking: 'Papers are ranked by the number of references they share with this paper plus the number of studies that cite both. Newer papers appear first in a tie.',
      ...paginate(c.related(i), relatedUrl) };
    if (page) return bad('Direct links are returned together. Omit page.');
    const all = corpus('all');
    const preferred = all.papers[all.byId.get(seed.id)];
    const canonical = preferred && indexable(preferred) ? paperPath('all', seed.id) : null;
    return { ...info, kind: 'paper', title: seed.title, url: seed.url, seed, relatedUrl, canonical,
      map: '/?' + new URLSearchParams({ venues: scope, paper: seed.id === seed.doi ? seed.doi : 'i' + i }),
      references: c.refs[i].map(record), citedBy: c.citers[i].map(record) };
  }

  const si = c.bySlug.get(field);
  if (field !== undefined && si === undefined) return bad('Unknown sub-field. Check the index for this scope.', 404);
  const sub = c.fields[si];
  if (sub || q.trim()) {
    const terms = q.trim().toLowerCase().split(/\s+/);
    let list = sub ? c.members[si] : c.all;
    let url = sub ? prefix + '/' + field : '/papers?scope=' + scope;
    if (q.trim()) {
      list = list.filter(i => terms.every(t => c.searchable[i].includes(t)));
      url += (sub ? '?' : '&') + 'q=' + encodeURIComponent(q.trim());
    }
    return { ...info, kind: sub ? 'field' : 'search', title: sub?.name || 'Search results',
      overview: sub && !q.trim() && (!page || page === '1') && format !== 'bib' ? overview(c, si) : undefined,
      field: sub, query: q.trim(), map: sub && '/?' + new URLSearchParams({ venues: scope, sub: sub.name }),
      ...paginate(list, url, !!sub) };
  }
  if (page || format === 'bib') return bad('Select a field or a paper first');
  return { ...info, kind: 'index', title: 'Research fields', url: prefix,
    paperCount: c.papers.length, edgeCount: c.edgeCount,
    unassigned: c.papers.length - c.fields.reduce((n, f) => n + f.count, 0),
    fields: c.fields.map(f => ({ ...f, url: prefix + '/' + f.slug, json: prefix + '/' + f.slug + '?format=json' })) };
}

function handler(req, res) {
  const send = (status, type, body) => {
    res.statusCode = status;
    res.setHeader('Content-Type', type + '; charset=utf-8');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Cache-Control', status === 200 && !req.query.q
      ? 'public, max-age=0, s-maxage=3600, stale-while-revalidate=60' : 'no-store');
    res.end(req.method === 'HEAD' ? undefined : body);
  };
  if (!['GET', 'HEAD'].includes(req.method)) {
    res.setHeader('Allow', 'GET, HEAD');
    return send(405, 'text/plain', 'Read-only. Use GET or HEAD.');
  }
  const p = req.query;
  if (Object.values(p).some(v => typeof v !== 'string') ||
      Object.keys(p).some(k => !['scope','field','paper','q','related','page','format','sitemap','part','release'].includes(k)))
    return send(400, 'application/json', JSON.stringify({ error: 'Unknown or repeated parameter' }));
  if (p.release === '1') {
    res.setHeader('Vercel-CDN-Cache-Control', 'no-store');
    return send(200, 'application/json', JSON.stringify({ commit: process.env.VERCEL_GIT_COMMIT_SHA || null }));
  }
  if (p.part !== undefined && (p.sitemap !== '1' || !/^\d$/.test(p.part) || Number(p.part) >= shards))
    return send(404, 'text/plain', 'Unknown sitemap part');
  if (p.sitemap === '1') return send(200, 'application/xml', catalog(p.part));
  const data = query(p);
  if (p.format && p.format !== 'html') res.setHeader('X-Robots-Tag', 'noindex');
  if (data.error || p.format === 'json') return send(data.status || 200, 'application/json', JSON.stringify(data));
  if (p.format === 'bib') {
    res.setHeader('Content-Disposition', 'attachment; filename="trails-' + data.scope + '.bib"');
    return send(200, 'application/x-bibtex', bibtex(data));
  }
  return send(200, 'text/html', render(data, p.page));
}

module.exports = handler;
