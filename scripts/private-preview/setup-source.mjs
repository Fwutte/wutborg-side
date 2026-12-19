import { execFileSync } from 'node:child_process';
import { checkSource, sourceRoot } from './runtime.mjs';

await checkSource();
execFileSync(process.execPath, [process.env.npm_execpath, 'ci', '--ignore-scripts'], {
  cwd: sourceRoot,
  stdio: 'inherit',
});
