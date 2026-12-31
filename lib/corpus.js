'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');

const scopes = new Map([['core', 'viz'], ['all', 'viz-ext']]);
const cache = new Map();
const venueNames = { pacmhci: 'PACM HCI', ubicomp: 'UbiComp', chiplay: 'CHI PLAY',
  mobilehci: 'MobileHCI', cc: 'C&C', autoui: 'AutoUI', recsys: 'RecSys', ieeevr: 'IEEE VR', toh: 'ToH' };

function plainTitle(text) {
  return text.replace(/<\/?(?:i|b|sub|sup|em|strong)>/gi, '')
    .replace(/&(amp|lt|gt|quot|apos|#39);/g, (_, key) =>
      ({amp:'&', lt:'<', gt:'>', quot:'"', apos:"'", '#39':"'"}[key]));
}

function corpus(scope) {
  if (!scopes.has(scope)) throw new RangeError('Unknown corpus');
  if (cache.has(scope)) return cache.get(scope);
  const dir = path.join(process.cwd(), 'data', scopes.get(scope));
  const raw = fs.readFileSync(path.join(dir, 'meta.json'));
  const edges = fs.readFileSync(path.join(dir, 'edges.bin'));
  const snapshot = createHash('sha256').update(raw).update(edges).digest('hex').slice(0, 16);
  const { nodes, authors, bands, subbands, node_count, edge_count } = JSON.parse(raw);
  if (nodes.length !== node_count || edges.length !== edge_count * 8) throw Error('Inconsistent corpus');

  const fields = subbands.map(s => ({
    name: s.name, parent: bands[s.band].name, keywords: s.keywords, years: s.years,
    count: s.papers, slug: s.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
  }));
  const bySlug = new Map(fields.map((f, i) => [f.slug, i]));
  if (bySlug.size !== fields.length || bySlug.has('')) throw Error('Ambiguous sub-field slug');
  const members = fields.map(() => []);
  const byDoi = new Map();
  const byId = new Map();
  const papers = nodes.map((n, i) => {
    const doi = n.d?.toLowerCase() || null;
    if (doi) {
      if (!byDoi.has(doi)) byDoi.set(doi, []);
      byDoi.get(doi).push(i);
    }
    if (n.s >= 0) members[n.s].push(i);
    return { doi, title: plainTitle(n.t), year: n.y, venue: venueNames[n.v] || n.v.toUpperCase(),
      authors: n.a.map(a => authors[a]), citations: n.c, references: n.r,
      field: fields[n.s]?.name ?? null, slug: fields[n.s]?.slug ?? null };
  });
  // A few source records share a DOI. Preserve each graph node and flag these for review.
  const searchable = papers.map((p, i) => {
    p.id = p.doi && byDoi.get(p.doi).length === 1 ? p.doi : 'record-' + snapshot + '-' + i;
    byId.set(p.id, i);
    return [p.title, p.doi, p.venue, ...p.authors].join(' ').toLowerCase();
  });
  const refs = nodes.map(() => []), citers = nodes.map(() => []);
  // The binary map stores edges in time order: cited work first, citing work second.
  for (let pos = 0; pos < edges.length; pos += 8) {
    const cited = edges.readUInt32LE(pos), citing = edges.readUInt32LE(pos + 4);
    if (cited >= citing || citing >= papers.length) throw Error('Invalid citation edge');
    refs[citing].push(cited);
    citers[cited].push(citing);
  }
  const newest = (a, b) => papers[b].year - papers[a].year || papers[b].citations - papers[a].citations || a - b;
  const all = papers.map((_, i) => i).sort(newest);
  for (const ids of [...members, ...refs, ...citers]) ids.sort(newest);
  if (members.some((ids, i) => ids.length !== fields[i].count)) throw Error('Field count mismatch');

  // Two-step paths with a change of direction. Keep the intermediate papers as evidence.
  function related(seed) {
    const matches = new Map();
    function add(i, via, kind) {
      if (i === seed) return;
      if (!matches.has(i)) matches.set(i, { i, sharedReferences: [], coCitedBy: [] });
      matches.get(i)[kind].push(papers[via].id);
    }
    for (const r of refs[seed]) for (const i of citers[r]) add(i, r, 'sharedReferences');
    for (const c of citers[seed]) for (const i of refs[c]) add(i, c, 'coCitedBy');
    const strength = m => m.sharedReferences.length + m.coCitedBy.length;
    return [...matches.values()].sort((a, b) => strength(b) - strength(a) || newest(a.i, b.i));
  }
  const result = { scope, snapshot, fields, bySlug, members, papers, byId, byDoi, searchable,
    refs, citers, all, related, edgeCount: edge_count };
  cache.set(scope, result);
  return result;
}

module.exports = { corpus, scopes };
