'use strict';

// Runs after a production deployment. Store content fingerprints in Actions
// cache, separately from the weekly corpus and the published website.
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { corpus, scopes } = require('../lib/corpus');
const { origin, indexable, paperPath } = require('../lib/discovery');

const digest = value => createHash('sha256').update(JSON.stringify(value)).digest('hex').slice(0, 24);
const record = p => digest([p.title, p.authors, p.year, p.venue, p.id, p.slug, p.field]);

function fingerprints() {
  const data = { '/': digest(fs.readFileSync('viewer/index.html','utf8')) };
  for (const scope of scopes.keys()) {
    const c = corpus(scope);
    const base = '/fields/' + scope;
    data[base] = digest([c.fields, c.edgeCount, c.papers.length]);
    const records = c.papers.map(record);
    const evidence = list => list.map(i => records[i]).sort();
    c.fields.forEach((f, si) => {
      const list = c.members[si].map(i => [
        records[i], c.refs[i].length, c.citers[i].length, evidence(c.refs[i])
      ]);
      data[base + '/' + f.slug] = digest([f, list]);
    });
    if (scope === 'all') c.papers.forEach((p, i) => {
      if (indexable(p)) data[paperPath(scope,p.id)] = digest([
        records[i], p.citations, p.references, evidence(c.refs[i]), evidence(c.citers[i])
      ]);
    });
  }
  return data;
}

function changed(previous, current) {
  // First deployment updates the field guides. Do not bulk-submit the entire
  // historical paper collection on initial setup. A missing cache is reconstructed from the parent commit.
  return Object.keys(current).filter(url => previous ? current[url] !== previous[url] : !url.startsWith('/papers?'));
}

async function checkRelease(sha, get) {
  for (let attempt = 0; attempt < 30; attempt++) {
    try {
      const response = await get(origin + '/api/trails?release=1', { cache: 'no-store', signal: AbortSignal.timeout(10000) });
      if (response.ok && (await response.json()).commit === sha) return;
    } catch { /* Cold start or temporary connection failure. */ }
    await new Promise(resolve => setTimeout(resolve, 10000));
  }
  throw Error('Production does not match this commit. No URLs sent.');
}

async function submit(paths, key, post) {
  const host = new URL(origin).host;
  if (!/^[0-9a-f]{32}$/.test(key)) throw Error('Invalid IndexNow ownership file');
  if (paths.some(p => !p.startsWith('/') || new URL(p, origin).origin !== origin)) throw Error('Unexpected host');
  for (let start = 0; start < paths.length; start += 10000) {
    const urlList = paths.slice(start, start + 10000).map(p => origin + p);
    const response = await post('https://api.indexnow.org/indexnow', {
      method: 'POST', headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({ host, key, keyLocation: origin + '/' + key + '.txt', urlList }), signal: AbortSignal.timeout(30000)
    });
    if (post === fetch) console.log('IndexNow HTTP %d for %d URLs', response.status, urlList.length);
    if (![200,202].includes(response.status)) {
      const detail = response.text ? (await response.text()).replaceAll(key,'[redacted]').replace(/\s+/g,' ').slice(0,350) : '';
      throw Error('IndexNow did not accept this batch. HTTP ' + response.status + ' ' + detail);
    }
  }
}

async function run() {
  const cache = '.cache/indexnow/state.json';
  const previous = fs.existsSync(cache) ? JSON.parse(fs.readFileSync(cache,'utf8')) : null;
  const current = fingerprints();
  const paths = changed(previous, current);
  console.log('%d public paths, %d changed or newly published', Object.keys(current).length, paths.length);
  if (!process.argv.includes('--submit')) return;
  const sha = process.env.RELEASE_SHA;
  if (!/^[a-f0-9]{40}$/.test(sha || '')) throw Error('Expected release SHA');
  await checkRelease(sha, fetch);
  const keyFile = fs.readdirSync('.').find(f => /^[a-f0-9]{32}\.txt$/.test(f));
  if (!keyFile) throw Error('Missing ownership file');
  const key = keyFile.slice(0,-4);
  const proof = await fetch(origin + '/' + keyFile, { signal: AbortSignal.timeout(15000) });
  if (!proof.ok || (await proof.text()).trim() !== key) throw Error('Ownership proof is not live');
  for (const scope of scopes.keys()) {
    const response = await fetch(origin + '/fields/' + scope + '?format=json', { signal: AbortSignal.timeout(20000) });
    if (!response.ok || (await response.json()).snapshot !== corpus(scope).snapshot)
      throw Error('Live index has a different corpus');
  }
  await submit(paths, key, fetch);
  fs.mkdirSync(path.dirname(cache), { recursive: true });
  fs.writeFileSync(cache, JSON.stringify(current));
}

if (require.main === module) run().catch(err => { console.error(err.message); process.exitCode = 1; });
module.exports = { fingerprints, changed, submit, checkRelease };
