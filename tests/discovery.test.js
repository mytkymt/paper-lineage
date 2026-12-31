'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { corpus } = require('../lib/corpus');
const { origin, indexable, shards } = require('../lib/discovery');
const { changed, submit, checkRelease } = require('../tools/indexnow');
const serve = require('../tools/serve');

function get(url) {
  let result;
  serve({ url, method: 'GET' }, { setHeader() {}, end(body) { result = { status: this.statusCode, body }; } });
  return result;
}
function schema(html) {
  return JSON.parse(html.match(/<script type="application\/ld\+json">(.+?)<\/script>/s)[1]);
}

test('the homepage identifies the website and reader pages use the same name', () => {
  const home = fs.readFileSync('viewer/index.html', 'utf8');
  const sites = schema(home)['@graph'].filter(node => node['@type'] === 'WebSite');
  assert.equal(sites.length, 1);
  const site = sites[0];
  assert.equal(site.name, 'HCI Research Trails');
  assert.equal(site.url, origin + '/');
  assert.ok(home.includes('<link rel="canonical" href="' + site.url + '">'));
  assert.ok(home.includes('<h1>' + site.name + '</h1>'));
  const paper = get('/papers?scope=all&paper=10.1145%2F3491102.3501926').body;
  assert.match(paper, /<title>Logic Bonbon: Exploring Food as Computational Artifact · HCI Research Trails<\/title>/);
  assert.match(paper, /<meta name="description" content="Jialin Deng[^"]*CHI 2022/);
  const citations = paper.match(/<section data-nosnippet>(.*?)<\/section>/s)[1];
  assert.ok(citations.includes('id="references"') && citations.includes('id="cited-by"'));
  assert.ok(schema(paper).mainEntity.citation.length);
  for (const html of [paper, get('/fields/all').body, get('/fields/core/playful-food-experiences').body]) {
    assert.equal(schema(html).isPartOf['@id'], site['@id']);
    assert.ok(html.includes('<meta property="og:site_name" content="' + site.name + '">'));
  }
});

test('canonical field and paper pages, filtered results, and crawlable pagination', () => {
  const path = '/fields/core/playful-food-experiences';
  const html = get(path).body;
  assert.ok(html.includes('rel="canonical" href="' + origin + path + '"'));
  assert.equal(schema(html)['@type'], 'CollectionPage');
  assert.match(html, /human-food interaction/i);
  const next = get(path + '?page=2').body;
  assert.equal(schema(next).mainEntity.itemListElement[0].position, 51);
  assert.match(next, /rel="canonical" href="[^"]+\?page=2"/);
  assert.match(get(path + '?q=food').body, /noindex,follow/);
  const url = '/papers?scope=core&paper=10.1145%2F3800645.3812893';
  const article = get(url).body;
  assert.match(article, /rel="canonical" href="[^"]+scope=all&amp;paper=/);
  assert.equal(schema(article).mainEntity['@type'], 'ScholarlyArticle');
  assert.equal(schema(article).mainEntity.citation.length, JSON.parse(get(url+'&format=json').body).references.filter(indexable).length);
  assert.match(get(url + '&related=1').body, /noindex,follow/);
});

test('related papers display the works behind each match and retain IDs in JSON', () => {
  const url = '/papers?scope=all&paper=10.1145%2F1294211.1294238&related=1';
  const html = get(url).body;
  const data = JSON.parse(get(url + '&format=json').body);
  const first = data.papers[0];
  const evidence = first.sharedReferences.concat(first.coCitedBy);
  assert.ok(evidence.length);
  const details = html.match(/<details>.*?<\/details>/s)[0];
  const id = evidence[0];
  const paper = corpus('all').papers[corpus('all').byId.get(id)];
  assert.ok(details.includes(paper.year + ' · '));
  assert.ok(details.includes('paper=' + encodeURIComponent(id)));
  assert.ok(details.includes(paper.title.split(/[&<>"]/)[0]));
  assert.doesNotMatch(html, /<summary>(0 |1 (shared references|papers citing both))/);
});

test('overview counts use only citations from members of this cluster', () => {
  const response = JSON.parse(get('/fields/core/playful-food-experiences?format=json').body);
  const { overview, papers } = response;
  assert.equal(overview.years.reduce((n,x) => n + x.count, 0), papers.length);
  assert.equal(overview.venues.reduce((n,x) => n + x.count, 0), papers.length);
  for (const group of ['within','outside']) {
    assert.ok(overview[group].length);
    for (const ref of overview[group]) {
      assert.equal(papers.filter(p => p.referenceIds.includes(ref.doi)).length, ref.count);
      assert.equal(ref.field === response.title, group === 'within');
    }
  }
  for (const f of overview.linkedFields) assert.equal(get(f.url).status, 200);
});

test('sitemap contains every eligible paper exactly once, with absolute canonical URLs', () => {
  const root = fs.readFileSync('sitemap.xml', 'utf8');
  const locs = xml => [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map(m => m[1].replaceAll('&amp;', '&'));
  const paths = locs(root);
  assert.equal(paths.length, shards + 1);
  const seen = new Set();
  for (const url of paths) {
    assert.ok(url.startsWith(origin + '/'));
    const response = get(url.slice(origin.length));
    assert.equal(response.status, 200);
    assert.ok(Buffer.byteLength(response.body) < 4_500_000);
    assert.doesNotMatch(response.body, /&(?!amp;)/);
    const urls = locs(response.body);
    assert.ok(urls.length && urls.length <= 50000);
    for (const link of urls) {
      assert.ok(link.startsWith(origin + '/'));
      assert.ok(!seen.has(link));
      seen.add(link);
    }
    const page = get(urls.at(-1).slice(origin.length));
    assert.equal(page.status, 200);
    assert.equal(schema(page.body).url, urls.at(-1));
  }
  assert.equal([...seen].filter(x => x.includes('/papers?')).length, corpus('all').papers.filter(indexable).length);
  assert.equal(get('/catalog.xml?part=8').status, 404);
});

test('IndexNow sends only changed live paths in bounded batches and checks acceptance', async () => {
  const key = 'a'.repeat(32);
  const current = { '/': 'same', '/fields/core': 'update', '/papers?scope=all&paper=1': 'new' };
  const previous = { '/': 'same', '/fields/core': 'old', '/removed': 'gone' };
  assert.deepEqual(changed(null, current), ['/', '/fields/core']);
  assert.deepEqual(changed(previous, current), ['/fields/core','/papers?scope=all&paper=1']);
  assert.deepEqual(changed(current, current), []);
  await checkRelease('release', async () => ({ ok: true, json: async () => ({ commit: 'release' }) }));
  const sizes = [];
  await submit(Array.from({length:10001}, (_,i) => '/fields/' + i), key, async (url, args) => {
    assert.equal(url, 'https://api.indexnow.org/indexnow');
    const data = JSON.parse(args.body);
    assert.equal(data.keyLocation, origin + '/' + key + '.txt');
    assert.ok(data.urlList.every(u => u.startsWith(origin + '/')));
    sizes.push(data.urlList.length);
    return { status: 202 };
  });
  assert.deepEqual(sizes, [10000,1]);
  await assert.rejects(submit(['//example.com'], key, () => {}), /Unexpected host/);
  await assert.rejects(submit(['/'], key, async () => ({status:429})), /did not accept/);
});
