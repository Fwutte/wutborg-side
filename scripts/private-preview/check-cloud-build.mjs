import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const repo = fileURLToPath(new URL('../..', import.meta.url));
const root = await fs.mkdtemp(path.join(os.tmpdir(), 'wutborg-cloud-build-check-'));
const source = path.join(root, 'synthetic-source');
const command = ['scripts/prepare-private-preview.mjs', '--online', '--existing-storage'];
const originalFetch = globalThis.fetch;

try {
  const put = async (relative, text) => {
    const file = path.join(source, relative);
    await fs.mkdir(path.dirname(file), { recursive: true });
    await fs.writeFile(file, text);
  };
  await put('package.json', '{"type":"module","private":true}');
  await put('index.html', '<meta name="theme-color" content="#fff"><link href="styles.css"><h1>SYNTHETIC_PROTECTED_ONLY</h1><script src="content.js"></script><script src="app.js"></script>');
  await put('styles.css', '/* SYNTHETIC_CMS_STYLE */');
  await put('app.js', [
    '/* synthetic fixture markers only, never deployed */',
    '/*',
    "fetch('/api/content')",
    '<aside class="article-sidebar" aria-label="Navigation"><div class="toc-links">${nav}</div></aside>',
    "  document.title=page?.documentTitle||'404';",
    'function bindUI(){',
    "  const a=event.target.closest('a');",
    "const link=id=>`?side=${id}${siteConfig?.preview?'&preview=1':''}`;",
    "const id=new URLSearchParams(location.search).get('side')||'';const page=get(id);",
    "a&&a.getAttribute('href')?.startsWith('?')",
    'const get=id=>content.find(p=>p.id===id);',
    '...Object.fromEntries(content.map(p=>[p.id,p.navigationLabel||p.heading]))',
    '<section class="hero">',
    '<section class="section"><div class="container"><div class="age-grid">',
    '<section class="nature">',
    '<section class="section everyday">',
    '<section class="section"><div class="container"><div class="section-heading"><h2>${esc(h.practicalHeading',
    '<section class="visit">',
    '<section class="source-home-content">',
    "${filmCard('vuggestue')}${filmCard('om/mad-og-maaltider')}${filmCard('om/foraeldresamarbejde')}",
    "${['praktisk/venteliste','praktisk/priser','praktisk/aabningstider','praktisk/intranet'].filter(get)",
    '*/',
  ].join('\n'));
  await put('cms/model.mjs', [
    "import { parseHTML } from 'linkedom';",
    "import sanitize from 'sanitize-html';",
    'export const dom = parseHTML, cleanBody = sanitize, esc = String, safeUrl = String;',
    'export const validateModel = value => value, publicContent = value => value;',
    'export async function seedModel(root) { throw new Error("seed not allowed"); }',
    'function insertReference() {}',
    'export class ContentStore {}',
  ].join('\n'));
  for (const [name, body] of [
    ['linkedom', 'export const parseHTML = () => {};'],
    ['sanitize-html', 'export default value => value;'],
  ]) {
    await put(`node_modules/${name}/package.json`, '{"type":"module","main":"index.js"}');
    await put(`node_modules/${name}/index.js`, body);
  }
  for (const args of [command, [...command, repo]]) {
    assert.notEqual(spawnSync(process.execPath, args, { cwd: repo, env: { ...process.env, TMPDIR: root } }).status, 0,
      'The source must be explicit and outside the public checkout');
  }

  const result = JSON.parse(execFileSync(process.execPath, [...command, source], {
    cwd: repo, env: { ...process.env, TMPDIR: root }, encoding: 'utf8',
  }));
  assert.equal(result.existingStorage, true);
  assert.equal(result.deployed, false);
  assert.equal(result.publishedPages, null);
  const output = result.output;
  for (const required of ['index.html', 'minispil.html', 'pips-skybound.html', 'sangquiz.html',
    'madplan/index.html', 'kalender.html', '_headers', '_redirects']) {
    assert.deepEqual(await fs.readFile(path.join(output, 'public', required)), await fs.readFile(path.join(repo, required)));
  }
  for (const required of ['functions/api/highscores/index.js', 'functions/oenskelandet/index.js', 'functions/oenskelandet/[[path]].js']) {
    await fs.access(path.join(output, required));
  }
  for (const excluded of ['public/oenskelandet', 'public/runtime-lib', 'public/data',
    'access-settings.json', 'wrangler.toml', 'cms-initial-state.json', 'cms-initial-public.json']) {
    await assert.rejects(fs.access(path.join(output, excluded)), { code: 'ENOENT' });
  }
  const assets = (await import(pathToFileURL(path.join(output, 'runtime-lib/assets.mjs')))).default;
  assert.ok(assets['index.html'].body.includes('SYNTHETIC_PROTECTED_ONLY'));
  assert.ok(assets['admin/editor.js'].body.length > 10_000);
  assert.ok(assets['app.js'].body.includes("fetch('/oenskelandet/api/content'"));
  assert.equal(assets['content.js'].body, 'window.SITE_CONTENT=[];');
  assert.ok(!Object.keys(assets).some(name => name === 'api/content' || name.startsWith('uploads/')));

  const bundle = path.join(output, 'test-protected-route.mjs');
  await build({ entryPoints: [path.join(output, 'functions/oenskelandet/[[path]].js')], outfile: bundle, bundle: true, format: 'esm', platform: 'node' });
  const { onRequest } = await import(pathToFileURL(bundle));
  const issuer = 'https://cloud-build-fixture.cloudflareaccess.com';
  const env = {
    PRIVATE_PREVIEW_ISSUER: issuer, PRIVATE_PREVIEW_AUDIENCE: 'fixture-audience',
    PRIVATE_PREVIEW_EMAILS: 'viewer@example.com admin@example.com', OENSKELANDET_ADMIN_EMAILS: 'admin@example.com',
  };
  const keypair = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048,
    publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
  const jwk = { ...await crypto.subtle.exportKey('jwk', keypair.publicKey), kid: 'fixture-key' };
  const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url');
  async function token(email) {
    const now = Math.floor(Date.now() / 1000);
    const message = encode({ kid: jwk.kid, alg: 'RS256' }) + '.' +
      encode({ iss: issuer, aud: [env.PRIVATE_PREVIEW_AUDIENCE], email, sub: 'test', type: 'app', iat: now - 1, exp: now + 60 });
    return message + '.' + Buffer.from(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', keypair.privateKey, Buffer.from(message))).toString('base64url');
  }
  const viewer = await token('viewer@example.com');
  const admin = await token('admin@example.com');
  globalThis.fetch = async url => {
    assert.equal(url, issuer + '/cdn-cgi/access/certs', 'No live account calls are allowed in this test');
    return Response.json({ keys: [jwk] });
  };
  const stored = { pages: [{ id: 'fixture-page', active: true }], revision: 73 };
  const fakeDB = { prepare(query) {
    assert.equal(query, 'SELECT public_json FROM oenskelandet_cms_state WHERE id = 1');
    return { async first() { return { public_json: JSON.stringify(stored) }; } };
  } };
  const request = (route, auth, hostname = 'wutborg.dk', bindings = env) => onRequest({
    request: new Request('https://' + hostname + route, { headers: auth ? { 'Cf-Access-Jwt-Assertion': auth } : {} }),
    env: bindings,
  });
  assert.equal((await request('/oenskelandet/')).status, 404);
  assert.equal((await request('/oenskelandet/', admin, 'fake.pages.dev')).status, 404);
  assert.equal((await request('/oenskelandet/admin/', viewer, 'wutborg.dk', { ...env, DB: fakeDB })).status, 403);
  assert.equal((await request('/oenskelandet/api/content', viewer)).status, 503);
  assert.deepEqual(await (await request('/oenskelandet/api/content', viewer, 'wutborg.dk', { ...env, DB: fakeDB })).json(), stored);
  assert.equal((await request('/oenskelandet/fixture-page', viewer, 'wutborg.dk', { ...env, DB: fakeDB })).status, 200);
  assert.equal((await request('/oenskelandet/admin/', admin, 'wutborg.dk', { ...env, DB: fakeDB })).status, 200);
  console.log('Portable build passed: public routes preserved, no snapshot/media bundled, and protected routes use the existing storage binding.');
} finally {
  globalThis.fetch = originalFetch;
  await fs.rm(root, { recursive: true, force: true });
}
