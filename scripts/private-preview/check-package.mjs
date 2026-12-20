import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';

export async function checkPackage(repo, output) {
  const web = path.join(output, 'public');
  const required = [
    'public/index.html', 'public/_headers', 'public/madplan/index.html',
    'public/madplan/freezer-model.js', 'functions/api/freezer/index.js',
    'public/kart-racer.html', 'public/js/kart-racer.js', 'public/js/kart-racer-data.js',
    'public/pips-skybound.html', 'public/js/pips-skybound.js',
    'public/boligenergi/index.html', 'public/nyboligenergi/index.html',
    'public/nyboligenergi.dk/prisberegner/index.html',
    'public/nyboligenergi/forespoergsel/index.html', 'functions/nyboligenergi.dk/_mail.js',
    'public/boligenergi/media/2023/08/logo-boligenergi.png',
    'functions/nyboligenergi.dk/_archive.js', 'functions/nyboligenergi.dk/prisforespoergsel.js', 'functions/oenskelandet/index.js',
    'functions/oenskelandet/[[path]].js', 'runtime-lib/cms.mjs',
  ];
  for (const file of required) {
    const stat = await fs.stat(path.join(output, file));
    assert.ok(stat.isFile() && stat.size > 0, 'Missing content in ' + file);
  }
  for (const file of await fs.readdir(web, { recursive: true })) {
    assert.doesNotMatch(file.replaceAll('\\', '/'),
      /(?:^|\/)(?:previews|private-source|oenskelandet(?:-private)?|runtime-lib|\.git|\.env(?:\..*)?|\.dev\.vars.*|owner\.json|Boligenergi-noegle\.txt|.*\.(?:key|pem))$/i);
  }
  const redirects = (await fs.readFile(path.join(web, '_redirects'), 'utf8'))
    .split(/\r?\n/).map(line => line.trim().replace(/\s+/g, ' '));
  for (const site of ['boligenergi', 'nyboligenergi']) {
    assert.ok(redirects.includes('/' + site + '.dk /' + site + '/ 200'), 'Missing route for ' + site);
  }
  // Compare each deployed film with the original, including every generated part.
  for (const name of ['Boligenergi.dk_.mp4', 'Bolig-Energi-Web-Film.webm', 'Header-video-6.mp4',
    'Optimer-din-bolig.mp4', 'Skal-vi-hjaelpe-dig.mp4']) {
    const file = path.join('boligenergi/videos', name);
    const original = await fs.readFile(path.join(repo, file));
    assert.ok(original.length > 0, 'Empty film ' + name);
    if (original.length <= 4 * 1024 * 1024) {
      assert.ok(original.equals(await fs.readFile(path.join(web, file))), 'Incomplete film ' + name);
      continue;
    }
    await fs.access(path.join(output, 'functions', file + '.js'));
    const prefix = name === 'Boligenergi.dk_.mp4' ? 'film' : path.parse(name).name;
    const size = 3 * 1024 * 1024;
    for (let pos = 0; pos < original.length; pos += size) {
      const part = prefix + '-' + String(pos / size).padStart(2, '0') + '.bin';
      const bytes = await fs.readFile(path.join(web, 'boligenergi/videos', part));
      assert.ok(bytes.equals(original.subarray(pos, pos + size)), 'Incomplete film part ' + part);
    }
  }
  console.log('Verified Wutborg pages, games, Madplan, CMS, quote function, routes and five films.');
}
