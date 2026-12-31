import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';

// Keep all source files in Git. Start with an empty build and select only the
// live site. In particular, do not build either form, split films or read CMS data.
export const pausedRoots = [
  'boligenergi', 'boligenergi.dk', 'nyboligenergi', 'nyboligenergi.dk', 'oenskelandet',
];
const paused = /(?:^|\/)(?:oenskelandet|ønskelandet|(?:ny)?boligenergi)(?:[./_-]|$)/i;
const blocked = /(?:^|\/)(?:previews|private-source|runtime-lib|\.git|\.env(?:\..*)?|\.dev\.vars.*|owner\.json|.*\.(?:key|pem))(?:\/|$)/i;
const weddingFunctions = new Set(['functions/bryllup/upload.js', 'functions/bryllup/album-data.js']);
const required = [
  'public/index.html','public/_headers','public/_redirects','public/madplan/index.html',
  'public/madplan/freezer-model.js','public/madplan/prepper.js','public/minispil.html',
  'public/geometry-dash.html','public/kart-racer.html','public/js/kart-racer.js',
  'public/js/kart-racer-data.js','public/pips-skybound.html','public/js/pips-skybound.js',
  'functions/api/freezer/index.js','functions/api/auth/status.js','functions/api/_middleware.js',
  'functions/api/highscores/index.js','functions/api/plan/index.js',
];
// Explicitly disable the routes for every method, including on Pages aliases.
// Missing static files alone would otherwise fall back to the site's homepage.
export const inactiveHandler = `export function onRequest({request}) {
  return new Response(request.method === 'HEAD' ? null : 'Not found', {
    status: 404,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'private, no-store',
      'X-Robots-Tag': 'noindex, nofollow',
      'Referrer-Policy': 'no-referrer',
      'X-Frame-Options': 'DENY'
    }
  });
}
`;
export async function buildActiveSite(repo, output) {
  assert.deepEqual(await fs.readdir(output), [], 'Use a new empty directory for each build.');
  const files = execFileSync('git', ['ls-files', '-z'], {cwd:repo,encoding:'utf8'}).split('\0').filter(Boolean);
  let copied = 0;
  for (const filename of files) {
    const server = filename.startsWith('functions/api/') || weddingFunctions.has(filename);
    const web = filename === 'bryllup/billeder.html' || filename === 'bryllup/album.html' || /^[^/]+\.html$/.test(filename) || ['_headers','_redirects'].includes(filename) ||
      /^(assets|css|js|madplan)\//.test(filename);
    if ((!server && !web) || paused.test(filename)) continue;
    assert.doesNotMatch(filename, blocked);
    const src = path.join(repo,filename);
    assert.ok((await fs.lstat(src)).isFile(), 'Unexpected site entry: '+filename);
    const dest = path.join(output,server?'':'public',filename);
    await fs.mkdir(path.dirname(dest),{recursive:true});
    if (filename === '_redirects' || filename === '_headers') {
      // Filter the deployment copy only. Preserve the originals for restoration.
      const content = await fs.readFile(src,'utf8');
      const rules = filename === '_redirects' ? content.split(/\r?\n/) : content.split(/\r?\n(?=\S)/);
      const active = rules.filter(rule=>!paused.test(rule)).join('\n').trimEnd()+'\n';
      assert.doesNotMatch(active, /boligenergi|oenskelandet|ønskelandet/i);
      await fs.writeFile(dest,active);
    } else {
      await fs.copyFile(src,dest);
    }
    copied++;
  }
  for (const name of pausedRoots) {
    const dir = path.join(output, 'functions', name);
    await fs.mkdir(dir, {recursive:true});
    for (const handler of ['index.js','[[path]].js']) {
      await fs.writeFile(path.join(dir,handler),inactiveHandler,{flag:'wx'});
    }
  }
  await checkActiveSite(output);
  return {copied,pausedRoutes:pausedRoots.length};
}

export async function checkActiveSite(output) {
  for (const file of required) {
    const stat = await fs.stat(path.join(output,file));
    assert.ok(stat.isFile() && stat.size>0, 'Missing content in '+file);
  }
  const redirects = await fs.readFile(path.join(output,'public/_redirects'),'utf8');
  assert.match(redirects,/^\/admin\s+\/bryllup\/album 301$/m);
  assert.match(redirects,/^\/prepper\s+\/madplan\/\?view=prepper 302$/m);
  const inactive = new Set(pausedRoots.flatMap(name=>['index.js','[[path]].js'].map(file=>'functions/'+name+'/'+file)));
  for (const relative of await fs.readdir(output,{recursive:true})) {
    const file = relative.replaceAll('\\','/');
    const full = path.join(output,file);
    assert.doesNotMatch(file,blocked);
    if ((await fs.lstat(full)).isDirectory()) continue;
    if (inactive.delete(file)) {
      assert.equal(await fs.readFile(full,'utf8'),inactiveHandler,'Unexpected route code at '+file);
      continue;
    }
    if (weddingFunctions.has(file)) continue;
    assert.match(file,/^(public|functions\/api)\//);
    assert.doesNotMatch(file,paused);
    if (/^public\/(?:[^/]+\.html|_headers|_redirects)$/.test(file))
      assert.doesNotMatch(await fs.readFile(full,'utf8'),/\/(?:oenskelandet|ønskelandet|(?:ny)?boligenergi)(?:[./?#"']|$)/i);
  }
  assert.equal(inactive.size,0,'Missing inactive route guard');
}
