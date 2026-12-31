'use strict';

const { origin, indexable, paperPath } = require('./discovery');
const { corpus } = require('./corpus');
const siteName = 'HCI Research Trails';
const countLabel = (n, noun) => n + ' ' + noun + (n === 1 ? '' : 's');
const esc = value => String(value).replace(/[&<>"]/g, ch =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
const link = (url, label) => '<a href="' + esc(url) + '">' + esc(label) + '</a>';
const param = (url, value) => url + (url.includes('?') ? '&' : '?') + value;
const doiLink = p => p.doi ? link('https://doi.org/' + p.doi.split('/').map(encodeURIComponent).join('/'), p.doi) : 'DOI unavailable';

function summary(d) {
  const o = d.overview;
  const ranked = (rows, heading) => rows.length ? '<section><h3>' + heading + '</h3><ol>' +
    rows.map(p => '<li>' + link(p.url, p.title) + ' <small>(' + p.year + ') · ' + p.count +
      (p.count === 1 ? ' citing paper' : ' citing papers') + '</small></li>').join('') + '</ol></section>' : '';
  const recent = o.years.slice(-5).map(y => y.year + ' (' + y.count + ')').join(' · ');
  return '<section class="overview" aria-label="Field overview">' +
    '<h2>Research overview</h2><p>This citation cluster contains ' + d.total +
    ' papers across ' + o.venues.length + ' venues. The largest collections are ' +
    o.venues.slice(0, 4).map(v => esc(v.name) + ' (' + v.count + ')').join(', ') + '.</p>' +
    (o.phrases.length ? '<p>Recurring phrases in titles · ' + o.phrases.map(t =>
      link(d.url + '?q=' + encodeURIComponent(t.name), t.name) + ' (' + t.count + ')').join(', ') + '</p>' : '') +
    '<p>Recent publication years · ' + recent + '. Recent coverage may be incomplete.</p>' +
    '<p>' + link('#papers', 'Browse all ' + d.total + ' papers ↓') + '</p>' +
    '<h2>What this field cites</h2><p>Counts show how many papers in this field directly cite each work. ' +
    'The lists show up to five works with unique DOIs per group.</p><div class="ranked">' +
    ranked(o.within, 'Within this field') + ranked(o.outside, 'In other fields') + '</div>' +
    (o.linkedFields.length ? '<h3>Other fields by outgoing citation links</h3><p>' +
      o.linkedFields.map(f => link(f.url, f.name) + ' (' + f.count + ')').join(' · ') + '</p>' : '') + '</section>';
}

function metadata(d, current, scopeLabel) {
  const paged = d.offset ? ' · Page ' + (d.offset / 50 + 1) : '';
  const item = d.kind === 'paper';
  const field = d.kind === 'field';
  const title = (item ? d.title : field ? d.title + ' · HCI papers' :
    d.kind === 'index' ? 'Research fields' : d.title) + paged;
  const byline = item && d.seed.authors.length ? d.seed.authors.slice(0, 3).join(', ') +
    (d.seed.authors.length > 3 ? ' et al.' : '.') + ' ' : '';
  const description = item ? byline + d.seed.venue + ' ' + d.seed.year +
    '. Explore references, citing papers and related work' + (d.seed.field ? ' in ' + d.seed.field : '') + '.' :
    field ? d.total + ' HCI papers on ' + d.title + ' (' + d.field.years.join('–') + '). ' +
      (d.overview?.phrases.length ? 'Title phrases include ' + d.overview.phrases.map(t => t.name).join(', ') + '. ' : '') +
      'Explore references across fields and export BibTeX or JSON.' :
    'Explore human-computer interaction papers by research field, with direct references, citing papers and links to source DOIs.';
  const canonical = item ? d.canonical : d.kind === 'index' || (field && !d.query) ? current : null;
  const scopeSuffix = item && d.scope === 'all' ? '' : ' · ' + scopeLabel;
  let html = '<title>' + esc(title + scopeSuffix + ' · ' + siteName) + '</title>' +
    '<meta property="og:site_name" content="' + siteName + '">' +
    '<meta name="description" content="' + esc(description) + '">';
  if (!canonical) return html + '<meta name="robots" content="noindex,follow">';
  const url = origin + canonical;
  const article = p => ({ '@type': 'ScholarlyArticle', '@id': 'https://doi.org/' + p.doi,
    name: p.title, datePublished: String(p.year), identifier: p.doi });
  const schema = item ? {
    '@type': 'WebPage', mainEntity: { ...article(d.seed),
      author: d.seed.authors.map(name => ({ '@type': 'Person', name })),
      citation: d.references.filter(indexable).map(article) }
  } : {
    '@type': 'CollectionPage', mainEntity: { '@type': 'ItemList',
      itemListElement: (d.fields || d.papers).map((x,i) => ({ '@type': 'ListItem',
        position: (d.offset || 0) + i + 1, url: origin + x.url, name: x.title || x.name })) }
  };
  const data = JSON.stringify({ '@context': 'https://schema.org', ...schema, url: origin + current,
    isPartOf: { '@id': origin + '/#website' },
    name: d.title, description }).replaceAll('<', '\\u003c');
  return html + '<link rel="canonical" href="' + esc(url) + '">' +
    '<meta property="og:title" content="' + esc(title) + '"><meta property="og:url" content="' + esc(url) +
    '"><meta property="og:description" content="' + esc(description) + '">' +
    '<script type="application/ld+json">' + data + '</script>';
}

function render(d, page) {
  const base = '/fields/' + d.scope;
  const field = d.kind === 'field';
  const current = page ? param(d.url, 'page=' + page) : d.url;
  const json = param(current, 'format=json');
  const tools = [link(json, field && !page ? 'Full graph JSON' : 'JSON')];
  if (field && page) tools.push(link(param(d.url, 'format=json'), 'Full graph JSON'));
  if (field || d.kind === 'paper') tools.push(link(param(d.url, 'format=bib'), field ? 'All results · BibTeX' : 'BibTeX'));
  if (d.map) tools.push(link(d.map, 'Open on map'));
  const scopeLabel = d.scope === 'core' ? 'Core 29' : 'All 36';
  const index = d.kind === 'index';
  const search = '<form action="' + (field ? base + '/' + d.field.slug : '/papers') + '" method="get">' +
    (field ? '' : '<input type="hidden" name="scope" value="' + d.scope + '">') +
    '<input name="q" type="search" aria-label="Search title, author, DOI or venue" maxlength="160" placeholder="Title, author, DOI or venue" value="' +
    esc(d.query || '') + '"><button>Search ' + (field ? 'this field' : scopeLabel) + '</button></form>';

  function evidence(ids, label) {
    if (!ids.length) return '';
    const c = corpus(d.scope);
    const rows = ids.map(id => {
      const paper = c.papers[c.byId.get(id)];
      return '<div>' + paper.year + ' · ' + link(paperPath(d.scope, id), paper.title || id) + '</div>';
    });
    return '<details><summary>' + label + '</summary>' + rows.join('') + '</details>';
  }
  function entry(p, heading = true) {
    let html = (heading ? '<h3>' + link(p.url, p.title) + '</h3>' : '') +
      '<div>' + p.year + ' · ' + esc(p.venue) + ' · ' +
      (p.fieldUrl ? link(p.fieldUrl, p.field) : 'Unassigned') + '</div>' +
      '<div class="authors">' + esc(p.authors.join(', ') || 'Authors unavailable') + '</div>' +
      '<div class="meta">' + doiLink(p) + ' · ' +
      link(p.url + '#references', countLabel(p.referenceCount, 'reference')) + ' · ' +
      link(p.url + '#cited-by', countLabel(p.citedByCount, 'citing paper')) + '</div>';
    if (p.id !== p.doi) html += '<strong>Check this record. DOI missing or shared by multiple records.</strong>';
    if (p.sharedReferences) {
      html += evidence(p.sharedReferences, countLabel(p.sharedReferences.length, 'shared reference')) +
        evidence(p.coCitedBy, countLabel(p.coCitedBy.length, 'paper') + ' citing both');
    }
    return html;
  }
  function list(papers, offset = 0) {
    return papers.length ? '<ol start="' + (offset + 1) + '">' + papers.map(p => '<li>' + entry(p) + '</li>').join('') +
      '</ol>' : '<p>No matching records in this corpus.</p>';
  }
  let body = '';
  if (index) {
    body += '<p>Browse human-computer interaction papers from CHI, UIST, DIS and other venues. ' +
      'Follow citation links across fields or export a bibliography for a literature review.</p>' +
      '<p>' + d.fields.length + ' sub-fields · ' + d.paperCount.toLocaleString('en-US') + ' papers · ' +
      d.edgeCount.toLocaleString('en-US') + ' citation links</p>' + search +
      '<p>Search includes ' + d.unassigned.toLocaleString('en-US') + ' papers without a sub-field. Core and All use separate clusters.</p>';
    const groups = new Map();
    for (const f of d.fields) {
      if (!groups.has(f.parent)) groups.set(f.parent, []);
      groups.get(f.parent).push(f);
    }
    for (const [parent, fields] of groups) body += '<section><h2>' + esc(parent) + '</h2><ul>' +
      fields.map(f => '<li>' + link(f.url, f.name) + ' <small>' + f.count + '</small></li>').join('') + '</ul></section>';
  } else if (d.kind === 'paper') {
    body += entry(d.seed, false) +
      '<p class="tools">' + link(d.relatedUrl, 'Find related papers →') + '</p>' +
      '<section data-nosnippet><p class="meta">Showing direct citations in ' + scopeLabel + '. ' +
      (d.canonical && d.url !== d.canonical ? link(d.canonical, 'Include all 36 venues') : '') + '</p>' +
      '<h2 id="references">References (' + d.references.length + ')</h2>' + list(d.references) +
      '<h2 id="cited-by">Cited by (' + d.citedBy.length + ')</h2>' + list(d.citedBy) + '</section>';
  } else {
    if (field) body += '<p>' + esc(d.field.parent) + ' · ' + d.field.count + ' papers · ' + d.field.years.join('–') +
      '</p><p>' + esc(d.field.keywords.join(' · ')) + '</p>';
    if (d.overview) body += summary(d);
    if (field) body += '<h2 id="papers">Papers in ' + esc(d.title) + '</h2>';
    if (d.seed) body += '<p>Related to ' + link(d.seed.url, d.seed.title) + '</p><p>' + esc(d.ranking) + '</p>';
    if (field || d.kind === 'search') body += search;
    if (d.query && field) body += link(base + '/' + d.field.slug, 'Clear filter');
    const pages = '<nav aria-label="Results">' + (d.previous ? link(d.previous, '← Previous') : '') +
      '<span>' + (d.count && d.total > 1 ? (d.offset + 1) + '–' + (d.offset + d.count) + ' of ' : '') +
      countLabel(d.total, 'paper') + (d.kind === 'related' || d.kind === 'duplicates' || d.total < 2 ? '' : ' · newest first') + '</span>' +
      (d.next ? link(d.next, 'Next →') : '') + '</nav>';
    body += pages + list(d.papers, d.offset) + (d.count ? pages : '');
  }
  return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">' +
    metadata(d, page === '1' ? d.url : current, scopeLabel) +
    '<link rel="stylesheet" href="/viewer/reader.css"><link rel="alternate" type="application/json" href="' + esc(json) + '">' +
    '<link rel="icon" href="/favicon.svg"></head><body><header>' + link('/', siteName) +
    '<nav>' + link('/fields/core', 'Core 29') + link('/fields/all', 'All 36') + '</nav></header>' +
    '<main><div class="meta" data-nosnippet>' + link(base, scopeLabel + ' · Field index') + '</div><h1>' + esc(d.title) + '</h1>' +
    '<div data-nosnippet><nav class="tools">' + tools.join('') + '</nav></div>' + body +
    '</main><footer><div data-nosnippet>Publication records from Semantic Scholar and citations from OpenAlex. ' +
    link('https://github.com/mytkymt/paper-lineage/blob/main/docs/lineage.md','Methods and coverage') + ' · ' +
    link('/llms.txt', 'Data access') + '</div></footer></body></html>';
}

function bibtex(data) {
  const tex = text => text.replace(/[\\{}%$&#_~^]/g, c =>
    ({'\\':'\\textbackslash{}','~':'\\textasciitilde{}','^':'\\textasciicircum{}'}[c] || '\\' + c));
  const papers = data.kind === 'paper' ? [data.seed] : data.papers;
  return '% Draft records from HCI Research Trails. Verify titles, authors, venues and DOIs before submission.\n' +
    papers.map(p => {
      const key = 'trails' + Buffer.from(p.id).toString('base64url');
      const fields = { title: '{' + tex(p.title) + '}', author: p.authors.map(tex).join(' and '),
        year: p.year, howpublished: tex(p.venue), doi: p.doi && tex(p.doi) };
      return '@misc{' + key + ',\n' + Object.entries(fields).filter(([, v]) => v)
        .map(([k, v]) => '  ' + k + ' = {' + v + '}').join(',\n') + '\n}\n';
    }).join('\n');
}

module.exports = { render, bibtex };
