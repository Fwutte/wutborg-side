# Production publishing

Use the latest GitHub main of Fwutte/wutborg-side as the shared baseline.
Before editing, inspect git status, fetch origin/main and integrate it safely.
Preserve pending work and other branches. Keep games, Madplan and the
active public APIs in the production package. Files under
previews/ are standalone archives and must stay outside the production web root.

Only tracked site files are packaged. Review and commit intended changes,
run npm run deploy:check, and sync approved changes to GitHub main before
production publication. Never force-push. Keep secrets, private keys, live
customer data and the separate private checkout outside the public repository.

Ønskelandet and both Boligenergi demos are paused by the owner's request.
Keep their sources, forms, rules, films, database, image storage, secrets and
Cloudflare Access settings. Do not include them in a release or reactivate any
project unless the owner explicitly requests it. Keep the private source out
of this repository. Do not initialize D1 or replace online content with seeds.

Use `npm run deploy:setup`, `node scripts/private-preview/active-site.test.mjs`,
`npm run deploy:check` and the guarded `npm run deploy` for approved releases.
The active publisher uses scripts/private-preview/active-site.mjs. Never deploy
the repository root or enable automatic Git production deployments. Check that
inactive URLs remain blocked and Cloudflare bindings stay unchanged.

For restoration, consult README.md and the archived notes in
scripts/private-preview/README.md. Keep email login and the exact allowlist.
Restore only the requested project on top of current main.
