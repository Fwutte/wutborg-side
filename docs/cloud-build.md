# Cloud build rehearsal (no deployment)

This build prepares the complete site, including protected runtime routes, without
calling the Cloudflare API or reading, initializing, or migrating its live data.
The existing production publishing command is unchanged.

## Before the preparation

Install with `npm ci` in the public checkout and
`npm ci --prefix scripts/private-preview/editor`. Provide a private source
folder *outside* that checkout with:

- `index.html`, `styles.css`, `app.js` and `cms/model.mjs`;
- the private package manifest and lockfile, with dependencies installed (the
  legacy model requires `linkedom` and `sanitize-html`).

Do **not** copy the content database, drafts, uploads, environment files, or
cookies into the public repo. This mode does not need `data/content-state.json`
or `data/uploads`: the deployed protected routes read the existing D1 and R2
bindings. A private source can be mounted read-only. Use an ephemeral build
runner, clean up the temporary output afterward, and do not publish its
protected runtime or debug artifacts to a public preview or static host.

## Build and rehearse

```sh
npm run test:build:site:cloud
npm run --silent build:site:cloud -- /absolute/path/to/private-source
```

The first command uses generated synthetic source and stubbed storage; it
checks that the public route files survive the build, storage content is not
bundled, anonymous/alternate-host access remains denied, and the protected API
reads the existing rendering through its binding. The second command produces
static assets under `public/` and protected Functions beside them in a temporary
directory. It does not initialize anything. The output intentionally omits
deployment credentials, project settings, private data snapshots and an
upload command. **Never send the output root as a static asset directory.**

## Still required before the first production release

1. Rehearse with the actual private code in the cloud. Bundle the complete
   Functions output with pinned Wrangler; exercise the real private app with
   synthetic content and nonproduction bindings. Run the existing public
   tests, and verify both public routes and protected login/media/admin routes.
2. Verify the Cloudflare account, project, production branch, Access policies,
   and current D1/R2 binding identities through authorized read-only access;
   preserve other bindings and settings. The existing CMS database must
   already be initialized and compatible. If changes are needed, treat setup
   or migration as a separate, explicitly authorized operation.
3. Use a private release runner with credentials from its secret store. Upload
   only the verified complete package to the existing Pages project; leave
   automatic root deployments off. Retain the current production deployment
   for rollback. Recheck public routes, login protection, and alternate-host
   isolation after release, and do not report success until they pass.
