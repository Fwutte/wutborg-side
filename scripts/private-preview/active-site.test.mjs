import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {buildActiveSite,checkActiveSite,pausedRoots} from './active-site.mjs';

const tmp=await fs.mkdtemp(path.join(os.tmpdir(),'wutborg-paused-test-'));
try {
  const repo=path.join(tmp,'repo'),out=path.join(tmp,'build');
  await fs.mkdir(repo);
  await fs.mkdir(out);
  const git=(...args)=>execFileSync('git',args,{cwd:repo,encoding:'utf8'});
  git('init','-q');
  const files=[
    'index.html','minispil.html','kart-racer.html','js/kart-racer.js','js/kart-racer-data.js',
    'pips-skybound.html','js/pips-skybound.js','geometry-dash.html','madplan/index.html',
    'madplan/freezer-model.js','madplan/prepper.js','functions/api/freezer/index.js',
    'functions/api/auth/status.js','functions/api/_middleware.js','functions/api/highscores/index.js',
    'functions/api/plan/index.js','assets/home/icon.svg','previews/test.html',
    'bryllup/album.html','bryllup/billeder.html','functions/bryllup/upload.js','functions/bryllup/album-data.js','bryllup/private.txt','private-source/index.html','scripts/private-preview/admin/index.html',
    'functions/nyboligenergi.dk/prisforespoergsel.js','functions/oenskelandet/index.js',
    'boligenergi/videos/film-00.bin','nyboligenergi/forespoergsel/owner.js',
    ...pausedRoots.map(n=>n+'/index.html'),
  ];
  for (const name of files) {
    await fs.mkdir(path.dirname(path.join(repo,name)),{recursive:true});
    await fs.writeFile(path.join(repo,name),name);
  }
  for(const name of ['_redirects','_headers']) await fs.copyFile(new URL('../../'+name,import.meta.url),path.join(repo,name));
  git('add','.');
  await buildActiveSite(repo,out);
  assert.equal(git('diff','--name-only'),'');
  for (const file of files) {
    const active=['bryllup/album.html','bryllup/billeder.html','functions/bryllup/upload.js','functions/bryllup/album-data.js'].includes(file) || /^(?:index|kart-racer|minispil|geometry-dash|pips-skybound)\.html$|^(?:assets|madplan|js|functions\/api)\//.test(file);
    const dest=path.join(out,file.startsWith('functions/')?'':'public',file);
    if(active) assert.equal(await fs.readFile(dest,'utf8'),file);
    else if (file!=='functions/oenskelandet/index.js') await assert.rejects(fs.access(dest),{code:'ENOENT'});
  }
  assert.match(await fs.readFile(path.join(out,'public/_headers'),'utf8'),/\/madplan\/sw\.js/);
  let checks=0;
  for (const root of pausedRoots) for (const name of ['index.js','[[path]].js']) {
    const {onRequest}=await import(pathToFileURL(path.join(out,'functions',root,name)));
    for (const method of ['GET','HEAD','POST','PUT','PATCH','DELETE','OPTIONS']) {
      const r=await onRequest({request:new Request('https://example.invalid/'+root,{method})});
      assert.equal(r.status,404);
      assert.equal(await r.text(),method==='HEAD'?'':'Not found');
      assert.match(r.headers.get('cache-control'),/no-store/);
      assert.match(r.headers.get('x-robots-tag'),/noindex/);
      assert.equal(r.headers.get('referrer-policy'),'no-referrer');
      checks++;
    }
  }
  await fs.writeFile(path.join(out,'functions/nyboligenergi.dk/prisforespoergsel.js'),'unexpected');
  await assert.rejects(checkActiveSite(out));
  await assert.rejects(buildActiveSite(repo,out));
  console.log(checks+' inactive route checks passed; preserved sources, public site and APIs confirmed.');
} finally {
  await fs.rm(tmp,{recursive:true,force:true});
}
