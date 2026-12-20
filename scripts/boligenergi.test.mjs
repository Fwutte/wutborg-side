import { readFileSync, readdirSync, statSync } from 'node:fs';
import { strict as assert } from 'node:assert';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const repo = fileURLToPath(new URL('../', import.meta.url));
const root = '/boligenergi.dk';
const origin = 'https://wutborg.dk';
const pages = new Map([[root, read('boligenergi/index.html')]]);
function read(path) { return readFileSync(join(repo, path), 'utf8'); }
for (const slug of readdirSync(join(repo, root))) {
  const path = root + '/' + slug + '/';
  pages.set(path, read(path + 'index.html'));
}
const found = new Set([root]);
function check(link, path) {
  if (['mailto:boligenergi@mail.dk', 'tel:+4540935300'].includes(link)) return;
  const { origin: host, pathname, hash } = new URL(link, origin + path);
  assert.equal(host, origin, path + ' links to ' + link);
  if (pages.has(pathname)) {
    if (hash) assert.ok(pages.get(pathname).includes('id="' + hash.slice(1) + '"'), link);
    found.add(pathname);
  } else {
    assert.ok(pathname.startsWith('/boligenergi/') ||
      (path === root + '/prisberegner/' && pathname === '/nyboligenergi/notification.js'), link);
    assert.ok(statSync(join(repo, decodeURIComponent(pathname))).isFile(), link);
  }
}
for (const [path, page] of pages) {
  assert.doesNotMatch(page, /(?:https?:)?\/\/(?:[\w-]+\.)*boligenergi\.(dk|nu)\b|<iframe\b|http-equiv="refresh"/i);
  for (const [, attr, link] of page.matchAll(/\s(href|src|poster|action|srcset)="([^"]+)"/g)) {
    if (attr === 'srcset') {
      for (const entry of link.split(',')) check(entry.trim().split(/\s+/)[0], path);
    } else check(link, path);
  }
}
assert.equal(pages.size, 12);
assert.equal(found.size, pages.size);
console.log('Boligenergi navigation and assets passed for ' + pages.size + ' pages.');

const calculator = pages.get(root + '/prisberegner/');
assert.match(calculator, /connect-src 'self' https:\/\/api\.web3forms\.com\/submit;/);
assert.match(calculator, /id="kontaktfelter" hidden/);
for (const name of ['mm', 'finish', 'area', 'fullName', 'phone', 'email']) {
  assert.match(calculator, new RegExp('<(?:select|input) [^>]*name="' + name + '"[^>]* required'));
}
assert.match(calculator, /type="submit" value="OK" disabled/);
assert.match(calculator, /<output [^>]* hidden>/);
assert.doesNotMatch(calculator, /Vi modtager ingen oplysninger/);
assert.match(pages.get(root + '/cookies-og-persondatapolitik/'), /Web3Forms/);
