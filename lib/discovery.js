'use strict';

const origin = 'https://hci-research-trails.vercel.app';
const paperPath = (scope, id) => '/papers?scope=' + scope + '&paper=' + encodeURIComponent(id);
const indexable = p => p.id === p.doi && p.slug && p.title.trim() && p.authors.length > 0;
const shards = 8;
const shardFor = id => [...id].reduce((n, ch) => (n * 31 + ch.codePointAt(0)) >>> 0, 0) % shards;

function paperPaths(c, part) {
  return c.papers.filter(p => indexable(p) && (part === undefined || shardFor(p.id) === part))
    .map(p => paperPath(c.scope, p.id));
}

// Count each citing paper once per target. Neither endpoint's global citation
// count is used. Distinguish work in this field from references to other fields.
function overview(c, si) {
  const members = c.members[si], field = c.fields[si];
  const cited = new Map(), links = new Map(), venues = new Map(), years = new Map();
  const bump = (map, k) => map.set(k, (map.get(k) || 0) + 1);
  const phrases = new Map();
  const stop = /^(?:a|an|the|and|or|for|from|to|of|as|at|on|via|by|in|is|its|into|with|using|through|how|that|this|their|your|are|we|when|can|do|does|what|it|our|toward|towards|between|about|not|without|study|exploring|understanding|designing|international|workshop|conference|proceedings)$/;
  for (const i of members) {
    const p = c.papers[i];
    bump(venues, p.venue);
    bump(years, p.year);
    const seen = new Set();
    for (const run of p.title.toLowerCase().match(/[a-z0-9]+(?:-[a-z0-9]+)*(?: [a-z0-9]+(?:-[a-z0-9]+)*)+/g) || []) {
      const words = run.split(' ');
      for (let j = 0; j < words.length - 1; j++) {
        if (!stop.test(words[j]) && !stop.test(words[j + 1])) seen.add(words[j] + ' ' + words[j + 1]);
      }
    }
    for (const phrase of seen) bump(phrases, phrase);
    for (const ref of c.refs[i]) {
      bump(cited, ref);
      const slug = c.papers[ref].slug;
      if (slug && slug !== field.slug) bump(links, slug);
    }
  }
  const ranked = map => [...map].sort(([a,x], [b,y]) => y - x || (a < b ? -1 : a > b ? 1 : 0));
  function top(inside) {
    return ranked(cited).filter(([i]) => (c.papers[i].slug === field.slug) === inside && indexable(c.papers[i]))
      .slice(0, 5).map(([i, count]) => {
        const p = c.papers[i];
        return { title: p.title, doi: p.doi, year: p.year, field: p.field, url: paperPath(c.scope, p.id), count };
      });
  }
  return {
    venues: ranked(venues).map(([name, count]) => ({ name, count })),
    years: [...years].sort(([a], [b]) => a - b).map(([year, count]) => ({ year, count })),
    phrases: ranked(phrases).filter(([, count]) => count >= 3).slice(0, 5)
      .map(([name, count]) => ({ name, count })),
    within: top(true), outside: top(false),
    linkedFields: ranked(links).slice(0, 5).map(([slug, count]) => ({
      name: c.fields[c.bySlug.get(slug)].name, url: '/fields/' + c.scope + '/' + slug, count
    })),
  };
}

module.exports = { origin, paperPath, indexable, overview, shards, shardFor, paperPaths };
