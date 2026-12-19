import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import http from 'node:http';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const windows = process.platform === 'win32';
export function useEnvironmentProxy() {
  if (process.env.HTTPS_PROXY || process.env.https_proxy) http.setGlobalProxyFromEnv?.();
}

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');
const localWrangler = path.join(here, 'node_modules/wrangler/bin/wrangler.js');
const windowsWrangler = 'C:/Users/lotte/AppData/Local/npm-cache/_npx/32026684e21afda6/node_modules/wrangler/bin/wrangler.js';

export const wrangler = process.env.PRIVATE_PREVIEW_WRANGLER ||
  (windows && !existsSync(localWrangler) ? windowsWrangler : localWrangler);
export const tooling = createRequire(path.resolve(wrangler));
export const python = process.env.PRIVATE_PREVIEW_PYTHON ||
  (windows ? 'C:/Users/lotte/.cache/codex-runtimes/codex-primary-runtime/dependencies/python/python.exe' : 'python3');

export const sourceRoot = path.resolve(process.env.OENSKELANDET_SOURCE ||
  (windows ? 'C:/Codex/oenskelandet' : path.join(root, '../oenskelandet-private')));
export const sourceRequire = createRequire(path.join(sourceRoot, 'package.json'));

export async function checkSource(directory = sourceRoot) {
  const source = await fs.realpath(directory).catch(() => {
    throw new Error('Missing private checkout. Mount oenskelandet-private beside wutborg-side or set OENSKELANDET_SOURCE.');
  });
  const relative = path.relative(await fs.realpath(root), source);
  if (!path.isAbsolute(relative) && relative.split(path.sep)[0] !== '..') {
    throw new Error('The private checkout must be outside wutborg-side.');
  }
  for (const file of ['index.html', 'app.js', 'styles.css', 'cms/model.mjs', 'data/content-state.json', 'package.json']) {
    await fs.access(path.join(source, file));
  }
}

export async function cloudflareToken() {
  if (process.env.CLOUDFLARE_API_TOKEN) return process.env.CLOUDFLARE_API_TOKEN;
  if (windows) {
    const config = await fs.readFile('C:/Users/lotte/AppData/Roaming/xdg.config/.wrangler/config/default.toml', 'utf8');
    const token = config.match(/^oauth_token\s*=\s*"([^"\r\n]+)"/m)?.[1];
    if (token) return token;
  }
  throw new Error('Configure CLOUDFLARE_API_TOKEN in the deployment environment.');
}
