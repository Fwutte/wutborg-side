import { cloudflareToken, python, useEnvironmentProxy, wrangler } from './runtime.mjs';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { buildActiveSite } from './active-site.mjs';
import { protectProductionDeployments } from './deployment-guard.mjs';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const publish = process.argv.includes('--publish');
const issuer = 'https://super-shadow-c7e6.cloudflareaccess.com';
const audience = '5ba625328a13cdb9e9bde5b76debbea6948d2a5b9ae7672fb62c7a93947f6900';
function run(command, args, cwd = repo, quiet = false) {
  const result = spawnSync(command, args, { cwd, encoding: 'utf8', timeout: 240000, env: { ...process.env, WRANGLER_SEND_METRICS: 'false', CI: 'true' }, maxBuffer: 10 * 1024 * 1024 });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    // Config downloads are captured, since existing settings may contain private values.
    if (!quiet) process.stderr.write(result.stdout + result.stderr);
    throw new Error(`Command failed: ${path.basename(command)} ${args.slice(0, 3).join(' ')}`);
  }
  if (!quiet) process.stdout.write(result.stdout);
  return result.stdout;
}
function checkPublishedSource(startingHead) {
  const head = run('git', ['rev-parse', 'HEAD'], repo, true).trim();
  const main = run('git', ['ls-remote', '--exit-code', 'origin', 'refs/heads/main'], repo, true).split(/\s/)[0];
  const pending = run('git', ['status', '--porcelain', '--untracked-files=no'], repo, true);
  const untracked = run('git', ['ls-files', '--others', '--exclude-standard', '-z'], repo, true)
    .split('\0').some(file => /^(?:[^/]+\.html$|_headers$|_redirects$|(?:assets|css|js|madplan|functions|(?:ny)?boligenergi(?:\.dk)?)\/)/.test(file));
  if (head !== main || (startingHead && head !== startingHead) || pending || untracked) {
    throw new Error('Production requires a clean site checkout at the latest GitHub main. Preserve changes and sync before publishing.');
  }
  return head;
}
const startingHead = publish && checkPublishedSource();
await fs.access(wrangler);
await cloudflareToken();
useEnvironmentProxy();
const account = '98a6d302d1e0fdbc93ac71aeb0d6606c';
if (process.env.CLOUDFLARE_ACCOUNT_ID && process.env.CLOUDFLARE_ACCOUNT_ID !== account) {
  throw new Error('Unexpected Cloudflare account.');
}
process.env.CLOUDFLARE_ACCOUNT_ID = account;

// Confirm that the correct Access application protects every presentation endpoint.
for (const pathname of ['/oenskelandet', '/oenskelandet/', '/oenskelandet/app.js', '/oenskelandet/api/content']) {
  const response = await fetch('https://wutborg.dk' + pathname, { redirect: 'manual', signal: AbortSignal.timeout(15000) });
  const login = new URL(response.headers.get('location') || 'https://invalid.example');
  await response.body?.cancel();
  if (response.status !== 302 || login.origin !== issuer || login.searchParams.get('kid') !== audience) throw new Error('Expected Cloudflare Access protection is missing for ' + pathname);
}
const home = await fetch('https://wutborg.dk/', { redirect: 'manual', signal: AbortSignal.timeout(15000) });
await home.body?.cancel();
if (home.status !== 200) throw new Error('The public homepage is not available.');
console.log('Correct Access application protects the presentation endpoints.');

const downloaded = await fs.mkdtemp(path.join(os.tmpdir(), 'wutborg-live-config-'));
const output = await fs.mkdtemp(path.join(os.tmpdir(), 'wutborg-active-'));
try {
  const {copied,pausedRoutes} = await buildActiveSite(repo,output);
  console.log('Verified Wutborg active package with '+copied+' files and '+pausedRoutes+' inactive path prefixes.');
  run(process.execPath, [wrangler, 'pages', 'download', 'config', 'wutborg-side'], downloaded, true);
  const settings = JSON.parse(run(python, ['-c', 'import json,tomllib,sys; print(json.dumps(tomllib.load(open(sys.argv[1], "rb"))))', path.join(downloaded, 'wrangler.toml')], downloaded, true));
  if (settings.name !== 'wutborg-side') throw new Error('Unexpected Pages project.');
  // Pages may export an empty [env.production.placement] table. Wrangler
  // requires a mode when the table exists. Inherit the existing "off"
  // default only for that empty override. Preserve all explicit settings.
  const placement = settings.env?.production?.placement;
  if (settings.placement?.mode === 'off' && placement && typeof placement === 'object' &&
      !Array.isArray(placement) && Object.keys(placement).length === 0) {
    delete settings.env.production.placement;
  }
  const production = { ...settings, ...settings.env?.production };
  if (!production.d1_databases?.some(db => db.binding === 'DB' && db.database_id === '24fdff5f-cf6a-4cfb-a5c3-534cbde42592')) throw new Error('Existing database binding differs; deployment stopped.');
  // Keep existing configuration and secret bindings intact. No migrations,
  // database initialization, uploads to R2 or private checkout are required.
  settings.pages_build_output_dir = './public';
  // Reuse the downloaded allowlists verbatim. Never introduce a fallback user.
  if (!production.vars?.PRIVATE_PREVIEW_EMAILS || !production.vars?.OENSKELANDET_ADMIN_EMAILS ||
      production.vars.PRIVATE_PREVIEW_ISSUER !== issuer || production.vars.PRIVATE_PREVIEW_AUDIENCE !== audience) {
    throw new Error('Production Access settings missing or changed.');
  }
  settings.env ||= {};
  settings.env.production ||= {};
  settings.env.production.vars = { ...production.vars };
  settings.compatibility_flags = [...new Set([...(settings.compatibility_flags || []), 'nodejs_compat'])];
  for (const scope of [settings, settings.env.production, settings.env.preview].filter(Boolean)) {
    scope.compatibility_flags = [...new Set([...(scope.compatibility_flags || settings.compatibility_flags), 'nodejs_compat'])];
    scope.r2_buckets = [...(scope.r2_buckets || settings.r2_buckets || []).filter(item => item.binding !== 'OENSKELANDET_MEDIA'), { binding: 'OENSKELANDET_MEDIA', bucket_name: 'oenskelandet-cms' }];
  }
  await fs.writeFile(path.join(output, 'wrangler.json'), JSON.stringify(settings, null, 2));
  run(process.execPath, [wrangler, 'pages', 'functions', 'build', 'functions', '--outdir', './compiled-check', '--build-output-directory', './public'], output);
  console.log(JSON.stringify({ pausedRoutes, copied, activeSiteOnly: true, productionVariablesPreserved: Object.keys(production.vars || {}).length, databasePreserved: true, readyToPublish: true }));
  if (publish) {
    checkPublishedSource(startingHead);
    await protectProductionDeployments();
    const deployed = run(process.execPath, [wrangler, 'pages', 'deploy', './public', '--project-name', 'wutborg-side', '--branch', 'main', '--commit-hash', startingHead, '--commit-dirty=false', '--commit-message', 'Publish active Wutborg site only'], output);
    const deployment = deployed.match(/https:\/\/[a-f0-9]+\.wutborg-side\.pages\.dev\b/)?.[0];
    if (!deployment) throw new Error('Deployment finished without a verifiable deployment URL.');
    run(process.execPath, ['scripts/private-preview/verify.mjs', deployment]);
  } else console.log('Validation only: nothing published.');
} finally {
  for (const temp of [downloaded,output]) await fs.rm(temp,{recursive:true,force:true});
}
