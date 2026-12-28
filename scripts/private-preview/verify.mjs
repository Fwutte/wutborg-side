import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { useEnvironmentProxy } from './runtime.mjs';

useEnvironmentProxy();
const issuer = 'https://super-shadow-c7e6.cloudflareaccess.com';
const audience = '5ba625328a13cdb9e9bde5b76debbea6948d2a5b9ae7672fb62c7a93947f6900';
const deployment = process.argv.find(arg => /^https:\/\/[a-f0-9]+\.wutborg-side\.pages\.dev$/.test(arg));
assert.match(deployment || '', /^https:\/\/[a-f0-9]+\.wutborg-side\.pages\.dev$/);
let checks = 0;
for (const suffix of ['', '/', '/vuggestue', '/boernehave', '/praktisk/aabningstider', '/vuggestue?preview=1', '/index.html', '/styles.css', '/app.js', '/content.js', '/api/content', '/data/content-state.json', '/admin', '/admin/', '/admin/admin.js', '/admin/admin.css', '/admin/editor.js', '/admin/frame.css', '/api/admin/media-info', '/api/admin/media-update', '/api/admin/media-import', '/api/admin/media-trash', '/api/admin/media-purge', '/api/admin/session', '/api/admin/state', '/api/admin/usage', '/api/admin/upload']) {
  const url = 'https://wutborg.dk/oenskelandet' + suffix;
  const response = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(15000) });
  assert.equal(response.status, 302, url);
  const login = new URL(response.headers.get('location'), url);
  assert.equal(login.origin, issuer, url);
  assert.equal(login.searchParams.get('kid'), audience, url);
  await response.body?.cancel();
  checks++;
}
for (const host of [deployment, 'https://wutborg-side.pages.dev']) {
  for (const suffix of ['/', '/vuggestue', '/boernehave', '/praktisk/aabningstider', '/app.js', '/api/content', '/admin/', '/admin/frame.css', '/api/admin/state', '/uploads/missing.png']) {
    const response = await fetch(host + '/oenskelandet' + suffix, { redirect: 'manual', signal: AbortSignal.timeout(15000) });
    assert.equal(response.status, 404, host + suffix);
    assert.equal(response.headers.get('referrer-policy'), 'no-referrer');
    assert.ok(response.headers.get('cache-control').includes('no-store'));
    assert.ok(response.headers.get('x-robots-tag').includes('noindex'));
    assert.equal(await response.text(), 'Not found');
    checks++;
  }
}
// Check the production URL, default alias and this specific release. Access
// still challenges /oenskelandet on the custom domain before reaching Pages.
const inactivePaths = [
  '/boligenergi','/boligenergi/','/boligenergi/index.html','/boligenergi/site.css',
  '/boligenergi/videos/film-00.bin','/boligenergi/videos/Boligenergi.dk_.mp4',
  '/boligenergi.dk','/boligenergi.dk/','/boligenergi.dk/prisberegner/','/boligenergi.dk/kontakt/',
  '/nyboligenergi','/nyboligenergi/','/nyboligenergi/site.js','/nyboligenergi/forespoergsel/',
  '/nyboligenergi.dk','/nyboligenergi.dk/','/nyboligenergi.dk/prisberegner/',
  '/nyboligenergi.dk/forespoergsel/','/nyboligenergi.dk/prisforespoergsel'
];
for (const host of ['https://wutborg.dk',deployment,'https://wutborg-side.pages.dev']) {
  const routes = [...inactivePaths];
  if (host !== 'https://wutborg.dk') routes.push('/oenskelandet','/oenskelandet/admin','/oenskelandet/api/admin/upload');
  for (let i=0;i<routes.length;i+=6) {
    await Promise.all(routes.slice(i,i+6).map(async pathname=>{
      const response=await fetch(host+pathname,{redirect:'manual',signal:AbortSignal.timeout(15000)});
      try {
        assert.equal(response.status,404,host+pathname);
        assert.equal(response.headers.get('referrer-policy'),'no-referrer',pathname);
        assert.ok(response.headers.get('cache-control')?.includes('no-store'),pathname);
        assert.ok(response.headers.get('x-robots-tag')?.includes('noindex'),pathname);
        assert.ok(await response.text()==='Not found',pathname);
        checks++;
      } finally { if (!response.bodyUsed) await response.body?.cancel(); }
    }));
  }
}
const home = await fetch('https://wutborg.dk/', { redirect: 'manual', signal: AbortSignal.timeout(15000) });
assert.equal(home.status, 200);
const html = await home.text();
assert.equal(/oenskeland|ønskeland|boligenergi/i.test(html), false);
const hash = value => createHash('sha256').update(value).digest('hex');
// Cloudflare rewrites existing mailto links and inserts its email decoder in transit.
const email = encoded => {
  const bytes = Buffer.from(encoded, 'hex');
  return Buffer.from(bytes.subarray(1).map(byte => byte ^ bytes[0])).toString('utf8');
};
const normalize = text => text
  .replace(/\/cdn-cgi\/l\/email-protection#([a-f0-9]+)/gi, (_, value) => 'mailto:' + email(value))
  .replace(/<span class="__cf_email__" data-cfemail="([a-f0-9]+)">[\s\S]*?<\/span>/gi, (_, value) => email(value))
  .replace(/<script\b[^>]*src="\/cdn-cgi\/scripts\/[^\"]+\/cloudflare-static\/email-decode\.min\.js"[^>]*><\/script>/g, '');
const expected = await fs.readFile(new URL('../../index.html', import.meta.url), 'utf8');
assert.equal(hash(normalize(html)), hash(expected));
checks++;
console.log(JSON.stringify({ liveChecksPassed: checks, emailLoginRequired: true, projectsInactive: true, alternateHostsBlocked: true, noReferenceOnHomepage: true }));
