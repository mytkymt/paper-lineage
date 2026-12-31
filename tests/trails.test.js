'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const handler = require('../api/trails');
const { corpus } = require('../lib/corpus');
const { render, bibtex } = require('../lib/reader');

function request(query, method = 'GET', status = 200) {
  const headers = {};
  let result;
  handler({ query, method }, {
    setHeader(k, v) { headers[k] = v; },
    end(body) { result = { status: this.statusCode, body, headers }; }
  });
  assert.equal(result.status, status);
  return result;
}
const json = query => JSON.parse(request({ ...query, format: 'json' }).body);
const food = 'playful-food-experiences';
const chew = '10.1145/3800645.3812893';

for (const scope of ['core', 'all']) {
  test(scope + ' index, every field, and all direct links agree with the corpus', () => {
    const c = corpus(scope);
    const d = json({ scope });
    assert.equal(d.paperCount, c.byId.size);
    const seen = new Set();
    let maxBytes = 0;
    for (const f of d.fields) {
      const { body } = request({ scope, field: f.slug, format: 'json' });
      maxBytes = Math.max(maxBytes, Buffer.byteLength(body));
      const response = JSON.parse(body);
      assert.equal(response.count, f.count);
      assert.equal(response.total, response.count);
      assert.equal(response.next, null);
      assert.equal(response.url, f.url);
      for (const p of response.papers) {
        assert.equal(p.field, f.name);
        assert.ok(!seen.has(p.id));
        seen.add(p.id);
        assert.equal(p.referenceIds.length, p.referenceCount);
        assert.equal(p.citedByIds.length, p.citedByCount);
        for (const id of p.referenceIds) assert.ok(c.citers[c.byId.get(id)].includes(c.byId.get(p.id)));
        for (const id of p.citedByIds) assert.ok(c.refs[c.byId.get(id)].includes(c.byId.get(p.id)));
      }
    }
    assert.ok(maxBytes < 4_500_000, 'Field export exceeds the function payload limit');
    assert.equal(seen.size + d.unassigned, d.paperCount);
    assert.equal(c.refs.reduce((a, b) => a + b.length, 0), d.edgeCount);
    console.log(scope, d.paperCount, 'records,', d.edgeCount, 'edges,', d.fields.length, 'fields, max JSON bytes', maxBytes);
  });
}

test('field listing, paginated JSON, scoped and global search and draft BibTeX', () => {
  const whole = json({ field: food });
  const paged = [];
  for (let page = 1; ; page++) {
    const part = json({ field: food, page: String(page) });
    paged.push(...part.papers.map(p => p.id));
    if (!part.next) break;
    assert.match(part.next, /format=json/);
  }
  assert.deepEqual(paged, whole.papers.map(p => p.id));
  assert.ok(whole.total > 50);
  assert.equal(json({ field: food, q: 'chewtect MIYATAKE' }).papers[0].doi, chew);
  assert.equal(json({ q: chew }).papers[0].slug, food);
  const html = request({ field: food }).body;
  assert.match(html, /ChewTect/);
  assert.match(html, /Next →/);
  assert.equal((request({ field: food, format: 'bib' }).body.match(/@misc\{/g) || []).length, whole.total);
  assert.match(bibtex({ papers: [{id: 'a', title: 'X & Y #1', authors: [], venue: 'C&C'}] }), /X \\& Y \\#1/);
});

test('paper direction and two-step evidence are verifiable, including across fields', () => {
  const seed = json({ paper: chew });
  assert.ok(seed.references.some(p => p.doi === '10.1145/3526113.3545669'));
  const cite = json({ paper: seed.references[0].id });
  assert.ok(cite.citedBy.some(p => p.id === chew));
  for (const source of [seed, cite]) {
    const rel = json({ paper: source.seed.id, related: '1' });
    assert.ok(rel.papers.some(p => p.field !== source.seed.field));
    let previous = Infinity;
    for (const p of rel.papers) {
      assert.notEqual(p.id, source.seed.id);
      const other = json({ paper: p.id });
      const common = key => source[key].filter(a => other[key].some(b => b.id === a.id)).map(a => a.id);
      assert.deepEqual(p.sharedReferences, common('references'));
      assert.deepEqual(p.coCitedBy, common('citedBy'));
      const strength = p.sharedReferences.length + p.coCitedBy.length;
      assert.ok(strength > 0 && strength <= previous);
      previous = strength;
    }
  }
});

test('ambiguous DOI, missing links, bad requests and escaped metadata', () => {
  const c = corpus('core');
  const [doi, indices] = [...c.byDoi].find(([, arr]) => arr.length > 1);
  const dup = json({ paper: doi });
  assert.equal(dup.count, indices.length);
  for (const p of dup.papers) assert.equal(json({ paper: p.id }).seed.id, p.id);
  const isolated = c.papers.find(p => !p.slug);
  assert.equal(json({ paper: isolated.id }).references.length, 0);
  request({ scope: '../' }, 'GET', 400);
  request({ scope: ['all','core'] }, 'GET', 400);
  request({ field: food, page: '0' }, 'GET', 400);
  request({ field: 'unknown' }, 'GET', 404);
  request({ paper: 'unknown' }, 'GET', 404);
  request({}, 'POST', 405);
  assert.equal(request({}, 'HEAD').body, undefined);
  assert.match(request({ sitemap: '1' }).body, /fields\/core\/playful-food-experiences/);
  assert.doesNotMatch(request({ q: '"><script>' }).body, /<script>/);
  const data = json({ paper: chew });
  data.seed.authors.push('<img onerror="x">');
  assert.doesNotMatch(render(data), /<img/);
});

test('route resolution from field index through a paper to related records', () => {
  const serve = require('../tools/serve');
  function get(url) {
    const headers = {};
    let result;
    serve({ url, method: 'GET' }, {
      setHeader(k, v) { headers[k] = v; },
      end(body) {
        assert.equal(this.statusCode, 200, url);
        result = headers['Content-Type'].includes('json') ? JSON.parse(body) : body;
      }
    });
    return result;
  }
  assert.match(get('/catalog.xml'), /fields\/all/);
  const index = get('/fields/core?format=json');
  const f = index.fields.find(f => f.slug === food);
  const field = get(f.json);
  const found = field.papers.find(p => p.id === chew);
  const paper = get(found.json);
  assert.equal(paper.seed.id, chew);
  const related = get(paper.relatedUrl + '&format=json');
  assert.ok(related.papers.length > 0);
  assert.match(get(related.papers[0].url), /Cited by/);
  assert.equal((get('/fields/all?format=json')).scope, 'all');
});
