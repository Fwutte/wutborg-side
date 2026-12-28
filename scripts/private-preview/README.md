# Protected presentation preview

> **Archived instructions for restoring the combined site.** Ønskelandet and both Boligenergi demos are paused. Current releases use [the active site workflow](../../README.md). Keep all archived sources and Cloudflare data in place. The former combined publisher and tests are in [the last combined version](https://github.com/Fwutte/wutborg-side/tree/68754af3af64a7686789fd4ebed4f5e5f6d855a0/scripts/private-preview). Do not run setup, migrations or initialization from this historical guide against production.

## Codex Cloud publishing

Use a trusted checkout of `wutborg-side` and a separate, access-restricted
`oenskelandet-private` checkout beside it. Set `OENSKELANDET_SOURCE` to an
absolute path if the private project has a different location. Keep both
checkouts outside each other. The Windows defaults still support the original
PC. The private checkout needs the original `index.html`, `app.js`, `styles.css`,
`cms/model.mjs` and its local imports, npm manifest and lockfile, the migration
fixture `data/content-state.json` and referenced files under `data/uploads/`.
Keep credentials, unrelated drafts, backups, history and local sessions out
of the private export. Live D1 remains authoritative.

Use Node 24.22 or later, Python 3.11+ with tomllib and Git. Run
`npm run deploy:setup` from the website checkout to install locked packages
for Wrangler, the editor and the private source. The setup needs the npm
registry. Use a dedicated Codex environment for trusted deployment tasks.

Bind `CLOUDFLARE_API_TOKEN` through the environment's secret settings for
`api.cloudflare.com`. Scope the token to the Wutborg account with Cloudflare
Pages Edit and D1 Edit. The script selects the existing account and checks
the database binding. Keep the token out of files and chat. Retain the package
manager preset and allow HTTPS to `api.cloudflare.com`, `wutborg.dk`,
`wutborg-side.pages.dev` and `*.wutborg-side.pages.dev` for verification.

Run `npm run deploy:check` to verify access, packaging and CMS behavior.
On an authorized production release run `npm run deploy` and check its final
live verification. The Pages upload includes the tracked web files in the
current checkout. Save changes to the intended Git branch before using a new
Cloud task so that task can load the same code.

Image sizing: selecting an image inside the rich-text editor exposes Lille (25%),
Mellem (50%), Stor (75%) and Fuld bredde (100%) in the sticky editor footer.
Automatisk clears the explicit sizing. Tiptap serializes the selected size as a
validated enum class while preserving the source, alt text and other classes;
switching sizes removes the previous size class. Intrinsic width/height overrides
are cleared on an explicit size change. `image-sizes.css` is shared by the admin
and presentation so images keep their aspect ratio and relative width on mobile.
Standalone image blocks expose the same sizes. Existing images remain unchanged
until edited. Model/API tests verify sanitization, draft isolation and publication.

Published image controls: `https://38ab1364.wutborg-side.pages.dev`. Passed 942
presentation/isolation checks, Workers login verification, 130 CMS/client checks,
109 model/media checks and 48 live checks; online revision 9 was retained.
Browser verification covered the user's Venteliste image, changing sizes and
reopening the editor, publication, aspect ratio and layouts at 320/390/1280 px.
Medium measured 167.5 of 335 px on mobile and 434.5 of 869 px on desktop.

Visual administration rebuild (2026-10-31): `admin/index.html`, `admin/admin.js`
and `admin/admin.css` are a standalone client, replacing the original generated
admin and the previous extension layers. The data model and protected backend
are retained. The default view shows the actual website in a same-origin,
administrator-only draft frame. Edit buttons map visible sections to their
authoritative fields. Homepage teaser headings, text and images can be edited
from the homepage, including text sourced from other pages. Editing an excerpt
preserves all subsequent source paragraphs. A searchable content list offers
another way to find text without knowing where it is stored.

`admin/frame.css` is protected by the administrator role and loaded only into
the editor's draft frame. No edit controls or styles are included in public
rendering. The frame intercepts internal navigation so page selection remains
visible in the editor. Native dialogs provide focused editors on desktop and
mobile. People, documents, media, navigation, shared information, page creation,
aliases, sorting, file lifecycle, usage, history and backup remain accessible.

Drafts save after 2.5 seconds of inactivity, retaining the active editor and newer
edits during slow requests. Gem og luk waits for persistence; Udgiv reviews and
publishes changes separately. Fortryd denne rettelse restores the fields of the
active editor, including changes already autosaved. Network failures, revision
conflicts and expired login retain local edits. `check-admin-client.mjs` tests
the actual new client against the isolated Workers API. Visual review uses
`preview-admin.mjs --live-content` with isolated D1/R2, never production writes.

Published visual editor: `https://c3eaab60.wutborg-side.pages.dev`. Passed 942
presentation/isolation checks, Workers login verification, 130 CMS/client checks,
84 model/media checks and 48 live checks. Online revision 6 was retained and no
content was seeded. Browser checks at 320, 390 and 1280 px covered the exact
homepage nature excerpt, line breaks, draft rendering, publication, media
selection, people, PDFs, modal scroll position and absence of horizontal overflow.
Homepage excerpts use a single paragraph with hard line breaks so every line
entered in the editor is shown by the existing first-paragraph presentation.

The original project is in `C:/Codex/oenskelandet`. Never copy that directory into the public website, commit its content, or deploy it as static assets.

Current user instruction: retain email login. The request to remove email control was revoked on 2026-10-25. Keep Cloudflare Access enabled for `wutborg.dk/oenskelandet` and every descendant, with an exact-email Allow policy and One-time PIN. The approved address is `Frederik.wutborg@live.dk`. Do not add a Bypass/Everyone policy or remove the Access application. The retired remove-edge-login.mjs helper is disabled.

The runtime independently verifies the signed Access application JWT, issuer, audience, expiry and exact email allowlist. It accepts either the Cf-Access-Jwt-Assertion header or CF_Authorization cookie and rejects missing or invalid credentials. Configuration uses PRIVATE_PREVIEW_ISSUER, PRIVATE_PREVIEW_AUDIENCE and PRIVATE_PREVIEW_EMAILS. The audience is 5ba625328a13cdb9e9bde5b76debbea6948d2a5b9ae7672fb62c7a93947f6900 and the issuer is https://super-shadow-c7e6.cloudflareaccess.com.

All presentation responses disable caching and indexing, suppress referrers and framing, and reject alternate Pages hostnames. Do not put the preview into menus, public search, a sitemap, shared frontend bundles, or robots.txt. The rest of the public site remains open.

The authoritative content now lives online in D1, in tables prefixed `oenskelandet_cms_` in the existing DB binding. The website reads the published rendering from D1; the administrator edits a separate draft. Public rendering is cached in D1 at publication to avoid repeatedly parsing all pages on Workers Free. Saving, publishing and restoring use atomic compare-and-swap revisions and retain the most recent 50 history entries. Initial import uses INSERT OR IGNORE and must never overwrite subsequent online edits.

The administration URL is `https://wutborg.dk/oenskelandet/admin/`. Only `OENSKELANDET_ADMIN_EMAILS` may access admin assets, APIs or draft preview, independently of the viewer allowlist. Administrative writes also require a durable per-device session, an exact Origin and a CSRF token. There is no shared password. Logout clears the app session and visits Cloudflare Access logout. Protected draft preview allows same-origin framing; normal pages and the administration itself deny framing.

Uploads are streamed to the private Standard R2 bucket `oenskelandet-cms`, bound as `OENSKELANDET_MEDIA`. Only signed-in administrators can upload. Non-administrator viewers can retrieve files only when referenced by published content. New files are checked by signature, capped at 100 MB, and not exposed on an R2 public domain. Byte ranges are supported.

User constraint: warn before exceeding included free quotas and do not introduce paid upgrades. Application safety caps are 1,000,000,000 stored bytes, 50,000 conservatively counted write operations/month (reserve five per upload), 500,000 file reads/month and 1,000 content changes/day. Atomic counters stop requests at these caps; the admin overview warns at 80%. These are deliberately below R2 Standard's included 10 GB-month, 1M Class A and 10M Class B monthly quotas, verified on 2026-10-25. The meter covers this solution only, not other Cloudflare usage. Keep storage reservations for failed deletes and never raise caps without discussing costs. Cloudflare Workers/D1 plans have not been upgraded.

`node scripts/prepare-private-preview.mjs --online` builds server-only modules, the protected admin assets and initial migration fixtures in a temporary directory. The pure validation/rendering functions are adapted from the original local model, without filesystem persistence. Node.js compatibility is enabled for the existing sanitizer/DOM dependencies. No original content or drafts are copied to public static files. Without --online the command still prepares an offline snapshot for isolated rendering checks; do not deploy that as the production online CMS.

The original local project remains as a backup. Its default `Start administration.cmd` now opens the online URL, and `Start administration lokalt.cmd` preserves the original local launcher. Local edits do not automatically overwrite online content.

`node scripts/private-preview/check.mjs <output-directory>` tests authentication, resource isolation and rendering of all exported pages. Temporary directories can be sandbox-session-specific; prepare and test in the same shell session.

`node scripts/private-preview/check-worker.mjs` uses Miniflare/workerd with synthetic signed tokens and identities to confirm that header and cookie login work while anonymous, invalid and disallowed identities fail. Keep this check in publication: Node fetch supports redirect:error, but Workers does not. Signing-key requests must use redirect:manual and reject non-success responses.

`node scripts/private-preview/check-cms-worker.mjs` tests the real online admin interface and API with isolated D1/R2 and synthetic identities: shared state, draft isolation, publication, history/restore, concurrent-save conflicts, role separation, CSRF/Origin checks, upload signature checks, streaming/ranges, unpublished-file isolation and quota warnings/stops. It never changes live content.

`node scripts/private-preview/publish.mjs` checks that the expected Access application protects the live endpoints, downloads existing Pages settings to temporary storage, preserves other applications' production bindings/variables, configures the admin allowlist/R2/nodejs_compat, tests and compiles the online CMS. With --publish it idempotently initializes the namespaced schema/content and deploys. Existing online state is preserved. It needs the existing authorized Wrangler connection and network access. Existing secret bindings are retained by Pages without downloading or logging their values.

The generated deployment includes the existing public website and API Functions. It is a snapshot of the entire Pages project. A normal Git/root deployment replaces the snapshot; use this workflow to keep the preview available. Retain the previous deployment for rollback.

Recovery on 2026-10-28: the 2026-10-27 GitHub push replaced the protected CMS deployment and its configuration. Production auto-deployments from GitHub are now disabled; preview branch settings stay unchanged. Every production update must use `npm run deploy`, which publishes the complete current website and protected online CMS together. `npm run deploy:check` validates without publishing. The publishing script verifies this deployment guard before touching storage or publishing. Do not re-enable automatic production deployments until the remote Git build can include the complete protected application safely. Online revision 4 was retained during recovery.

Restored production deployment: `https://100b7b1b.wutborg-side.pages.dev`. Confirmed as the canonical deployment on 2026-10-28, with all five CMS configuration/binding checks and 29 live protection/homepage checks passing. Online revision 4, stored content lengths and existing session count remained unchanged. Publication passed 119 rendering/isolation checks, the Workers login integration, and 51 CMS integration checks. Subsequent `npm run deploy` runs automatically execute live verification after upload.

Mobile presentation update (2026-10-28): packaging applies `mobile-presentation.mjs` and the accompanying CSS to the protected frontend. At widths up to 650 px, body text is 16 px, supporting text is 14 px, primary controls have at least 44 px touch targets, and article navigation is a native collapsed details menu. The summary is “På denne side” for section anchors and “Flere sider” for related pages. Section selection closes the menu; moving to desktop opens the existing sidebar and hides the summary. The original confidential source and all online content remain untouched. `preview-mobile.mjs` serves a read-only loopback preview for visual checks; stop it after testing. Verified at 320, 390, 650, 651 and 1280 px, including narrow-screen overflow, actual computed text/target sizes, menu interaction and breakpoint changes. The presentation integration check now exercises all 19 pages in desktop and mobile modes.

Published mobile update: `https://71329c53.wutborg-side.pages.dev`. Passed 424 presentation/authentication/mobile integration checks, Workers login verification, 51 isolated CMS integration checks and 29 live checks. Existing online revision 4 was retained (`seededNow: false`). Production auto-deployments remain disabled.

Clean page URLs (2026-10-28): `clean-routes.mjs` adapts the protected presentation to `/oenskelandet/<page-id>`, including nested IDs such as `praktisk/aabningstider`. The handler serves the presentation only for an existing published page; administrators can preview draft-only pages with `?preview=1`. Assets use absolute protected paths, so nested-page refreshes work. Navigation, search, footer and administration previews generate clean links. Legacy `?side=...` links redirect within the protected prefix and preserve other query parameters; browsers retain fragments. The existing Access application still protects all pages. No content or page IDs are changed. Tests cover every page with both URL forms on mobile and desktop, real Workers routing/authentication, unpublished-page isolation, redirects, HEAD, admin previews, browser navigation/back and mobile nested-page refreshes.

Published clean URL deployment: `https://9f192744.wutborg-side.pages.dev`. Passed 938 presentation/authentication checks, Workers login verification, 83 CMS/routing integration checks and 39 live checks. Online revision 5, including the user's published “Rundvisning” edit on Vuggestue, was retained (`seededNow: false`).

Administration upgrade (2026-10-28): the protected packaging adds `admin-upgrade.js/css`, the self-hosted Tiptap editor under `admin/editor.js`, `content-presentation.mjs`, `model-v2.mjs` and `media-library.mjs`. The original confidential model is packaged as `legacy-model.mjs`; no source content is committed or placed in public assets. Install editor dependencies with `npm ci --prefix scripts/private-preview/editor` on a new checkout before packaging.

The administrator sees the exact page and URL, a semantic before/after publication review including pages affected by shared changes, and a link to the published page. Existing HTML is split into movable text blocks without dropping its content; additional blocks cover headings, images/descriptions/captions, video, document lists, contact information and shared information. The homepage supports section ordering, configurable practical/video links and extra blocks. Shared opening hours, closures, prices and invitations are initially extracted without changing existing rendering. After an explicit shared edit the linked placements follow the central value. Page creation offers templates/menu placement; renames retain validated aliases and update typed references, with authenticated redirects after publication.

Media management supports names/descriptions, draft/published usage, a reversible trash area and guarded permanent deletion after seven days, retaining files referenced by history. A deletion claim and publication guard prevent a concurrent publish from referencing a file being purged; tombstones prevent stale content from reviving deleted references, and storage counters are released only after deletion succeeds. Original media can be imported as private own copies from the original site's uploads path only, with bounded downloads, signature checks, safe SVG restrictions/CSP, redirect validation, duplicate reuse and the existing quota caps. The admin applies imported URLs to the draft; publication remains explicit. Bulk imports report per-file errors and stop at quota limits. No original media have been automatically imported into production by deployment.

`migrate-online-model.mjs` verifies preservation of current published text/media/links before deployment, then upgrades draft and published models after the new code is live. It uses revision compare-and-swap, records the old state in history, leaves `public_json`, `publishedRevision` and `publishedAt` unchanged and is idempotent. Existing pending draft edits are retained separately. `preview-admin.mjs --live-content` provides a local isolated D1/R2 copy for browser QA; all writes there affect test data only. `check-admin-upgrade.mjs` is required in publication alongside the existing checks.

Published administration upgrade: `https://156c28fc.wutborg-side.pages.dev` (completed 2026-10-29). Passed 940 presentation checks, Workers authentication, 96 CMS integration checks, 84 upgrade checks and 45 live checks. Model version is now 2 at state revision 6; published revision 5 and its exact cached rendering remain unchanged. The previous state was retained in history. No paid upgrades or quota increases were introduced.

`node scripts/private-preview/verify.mjs <deployment-url>` verifies without cookies that all presentation endpoints redirect to the expected Access application, alternate Pages hosts cannot serve the content, and the public homepage has no preview reference and is unchanged apart from Cloudflare email obfuscation.

Current online CMS deployment (2026-10-25): `https://adc0ad08.wutborg-side.pages.dev`. First seed imported local revision 3. Subsequent deployment confirmed `seededNow: false` and preserved online revision 3. Publication passed 119 rendering/authentication checks, the basic Workers login integration, and 51 online CMS checks including the actual admin JavaScript. Anonymous live verification checks all admin assets/APIs and alternate hosts. The user subsequently confirmed that the administration works in their real account.

The user explicitly requested removal of the homepage Lorem ipsum paragraph and its nonexsistmysite.com link. `clean-placeholder.mjs` removed it from the online draft and published model, refreshed the published rendering, and preserved the prior version in history. Verified online revision is now 4. The local state and content.js seed were also cleaned with backups. Do not reintroduce this placeholder from the historical research/source archive. The empty source-content section is disabled on the homepage.
