'use strict';

const esc = value => String(value).replace(/[&<>"]/g, ch =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
const link = (url, label) => '<a href="' + esc(url) + '">' + esc(label) + '</a>';
const param = (url, value) => url + (url.includes('?') ? '&' : '?') + value;
const doiLink = p => p.doi ? link('https://doi.org/' + p.doi.split('/').map(encodeURIComponent).join('/'), p.doi) : 'DOI unavailable';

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

  function entry(p, heading = true) {
    let html = (heading ? '<h3>' + link(p.url, p.title) + '</h3>' : '') +
      '<div>' + p.year + ' · ' + esc(p.venue) + ' · ' +
      (p.fieldUrl ? link(p.fieldUrl, p.field) : 'Unassigned') + '</div>' +
      '<div class="authors">' + esc(p.authors.join(', ') || 'Authors unavailable') + '</div>' +
      '<div class="meta">' + doiLink(p) + ' · ' +
      link(p.url + '#references', p.referenceCount + ' references') + ' · ' +
      link(p.url + '#cited-by', p.citedByCount + ' citing papers') + '</div>';
    if (p.id !== p.doi) html += '<strong>Check this record. DOI missing or shared by multiple records.</strong>';
    if (p.sharedReferences) {
      const evidence = (ids, label) => '<details><summary>' + ids.length + ' ' + label + '</summary>' +
        ids.map(id => link('/papers?scope=' + d.scope + '&paper=' + encodeURIComponent(id), id)).join(' · ') + '</details>';
      html += evidence(p.sharedReferences, 'shared references') + evidence(p.coCitedBy, 'papers citing both');
    }
    return html;
  }
  function list(papers, offset = 0) {
    return papers.length ? '<ol start="' + (offset + 1) + '">' + papers.map(p => '<li>' + entry(p) + '</li>').join('') +
      '</ol>' : '<p>No matching records in this corpus.</p>';
  }
  let body = '';
  if (index) {
    body += '<p>' + d.fields.length + ' sub-fields · ' + d.paperCount.toLocaleString('en-US') + ' papers · ' +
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
    body += entry(d.seed, false) + '<p class="tools">' + link(d.relatedUrl, 'Find papers with shared references or co-citations →') + '</p>' +
      '<p>Source totals · ' + d.seed.references + ' references · ' + d.seed.citations + ' citations. The lists below cover direct links in ' + scopeLabel + '.</p>' +
      '<h2 id="references">References (' + d.references.length + ')</h2>' + list(d.references) +
      '<h2 id="cited-by">Cited by (' + d.citedBy.length + ')</h2>' + list(d.citedBy);
  } else {
    if (field) body += '<p>' + esc(d.field.parent) + ' · ' + d.field.count + ' papers · ' + d.field.years.join('–') +
      '</p><p>' + esc(d.field.keywords.join(' · ')) + '</p>';
    if (d.seed) body += '<p>Seed paper · ' + link(d.seed.url, d.seed.title) + '</p><p>' + esc(d.ranking) + '</p>';
    if (field || d.kind === 'search') body += search;
    if (d.query && field) body += link(base + '/' + d.field.slug, 'Clear filter');
    const pages = '<nav aria-label="Results">' + (d.previous ? link(d.previous, '← Previous') : '') +
      '<span>' + (d.count ? (d.offset + 1) + '–' + (d.offset + d.count) + ' of ' : '') + d.total +
      ' papers' + (d.kind === 'related' || d.kind === 'duplicates' ? '' : ' · newest first') + '</span>' +
      (d.next ? link(d.next, 'Next →') : '') + '</nav>';
    body += pages + list(d.papers, d.offset) + (d.count ? pages : '');
  }
  return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">' +
    '<title>' + esc(d.title) + ' · ' + scopeLabel + ' · HCI Research Trails</title>' +
    '<link rel="stylesheet" href="/viewer/reader.css"><link rel="alternate" type="application/json" href="' + esc(json) + '">' +
    '<link rel="icon" href="/favicon.svg"></head><body><header>' + link('/', 'HCI Research Trails') +
    '<nav>' + link('/fields/core', 'Core 29') + link('/fields/all', 'All 36') + link('/llms.txt', 'AI guide') + '</nav></header>' +
    '<main><div class="meta">' + link(base, scopeLabel + ' · Field index') + '</div><h1>' + esc(d.title) + '</h1>' +
    '<nav class="tools">' + tools.join('') + '</nav><p class="note">' + esc(d.coverage) + '</p>' + body +
    '</main><footer>Snapshot ' + d.snapshot + ' · ' + link('https://github.com/mytkymt/paper-lineage/blob/main/docs/lineage.md','Methods and coverage') +
    '</footer></body></html>';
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
