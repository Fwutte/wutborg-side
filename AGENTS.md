# Production publishing

Use the latest GitHub main of Fwutte/wutborg-side as the shared baseline.
Before editing, inspect git status, fetch origin/main and integrate it safely.
Preserve pending work and other branches. Keep both Boligenergi sites, the
quote function, games and Madplan in the combined package. Files under
previews/ are standalone archives and must stay outside the production web root.

Only tracked site files are packaged. Review and commit intended changes,
run npm run deploy:check, and sync approved changes to GitHub main before
production publication. Never force-push. Keep secrets, private keys, live
customer data and the separate private checkout outside the public repository.

The live Pages project includes a protected online CMS at `/oenskelandet`.
Ordinary Git/root deployments omit that application and replace its bindings.
Automatic GitHub production deployments are disabled to prevent recurrence.

For every production update use `npm run deploy` from this checkout. It builds
the public site and protected CMS together, preserves existing bindings and
online content, tests authentication and the CMS, and guards against automatic
GitHub production deployments. `npm run deploy:check` performs validation only.
Never deploy the repository root directly, re-enable automatic production
deployments, or roll back the public site alone while this workflow is in use.

Read `scripts/private-preview/README.md` before changing or deploying the CMS.
Keep email login and the exact allowlist. Never copy or commit the confidential
source project at `C:/Codex/oenskelandet` into this repository or public assets.
The authoritative content is online in D1; never overwrite it with local seeds.
