import { readFileSync, readdirSync, statSync } from 'node:fs';
import { strict as assert } from 'node:assert';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const repo = fileURLToPath(new URL('../', import.meta.url));
const root = '/nyboligenergi.dk';
const origin = 'https://wutborg.dk';

function readPages(prefix) {
  const pages = new Map();
  function insert(url, file) {
    pages.set(url, readFileSync(join(repo, file), 'utf8'));
  }
  insert(prefix, prefix.slice(0, -3) + '/index.html');
  for (const slug of readdirSync(join(repo, prefix))) {
    const path = prefix + '/' + slug + '/';
    insert(path, path + 'index.html');
  }
  return pages;
}
const old = readPages('/boligenergi.dk');
const pages = readPages(root);
assert.equal(pages.size, old.size);
// Keep Boligenergi's primary colour consistent across the two editions.
const originalCSS = readFileSync(join(repo, 'boligenergi/site.css'), 'utf8');
const brandRed = /--theme-primary-color:\s*(#[\da-f]{6});/i.exec(originalCSS)[1];
const style = readFileSync(join(repo, 'nyboligenergi/design.css'), 'utf8');
assert.equal(/--brand-red:\s*(#[\da-f]{6});/i.exec(style)[1], brandRed);
assert.ok(readFileSync(join(repo, 'nyboligenergi/mark.svg'), 'utf8').includes(brandRed));
for (const html of pages.values()) {
  assert.ok(html.includes('name="theme-color" content="' + brandRed + '"'));
}

const reachable = new Set([root]);
const media = new Set();
for (const path of reachable) {
  const page = pages.get(path);
  assert.doesNotMatch(page, /(?:https?:)?\/\/(?:[\w-]+\.)*boligenergi\.(dk|nu)\b|<iframe\b|http-equiv="refresh"/i);
  for (const [, attr, link] of page.matchAll(/\s(href|src|poster|action|srcset|data-film)="([^"]+)"/g)) {
    if (['mailto:boligenergi@mail.dk', 'tel:+4540935300'].includes(link)) continue;
    const entries = attr === 'srcset' ? link.split(',').map(s => s.trim().split(/\s+/)[0]) : [link];
    for (const entry of entries) {
      const {origin: host, pathname, hash} = new URL(entry, origin + path);
      assert.equal(host, origin, entry);
      if (pages.has(pathname)) {
        if (hash) assert.ok(pages.get(pathname).includes('id="' + hash.slice(1) + '"'), entry);
        reachable.add(pathname);
      } else {
        assert.match(pathname, /^\/(?:nyboligenergi\/|boligenergi\/(images|media|videos)\/)/);
        assert.ok(statSync(join(repo, decodeURIComponent(pathname))).isFile(), pathname);
        media.add(pathname);
      }
    }
  }
}
assert.equal(reachable.size, pages.size, 'Unreachable pages');
for (const page of old.values()) {
  for (const [, asset] of page.slice(page.indexOf('<body')).matchAll(/(?:src|href)="(\/boligenergi\/(?:images|media|videos)\/[^"]+)"/g)) {
    assert.ok(media.has(asset), 'Source material missing from redesigned site: ' + asset);
  }
}
console.log(pages.size + ' pages reachable. All original content images and films retained. All links local.');
