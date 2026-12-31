# Phase II release evidence · 31 December 2026

**Status** Hosted candidate verified through the owner invitation and Pages login. Confirm current DNS, TLS and invitation status in the provider dashboards before release.

## Baseline and migration

Verified all 45 GitHub file hashes against main at e79709433dcdb6eef87b3846a2cb2d0557d936b4. The managed site uses a separate sign-in layer. The repository previously used Cloudflare Access tokens, a preview bypass, a placeholder D1 binding, Drizzle SQLite migrations and a forwarded member header. The independent Worker now handles the API directly, without accepting forwarded identity. The existing Vinext, React, bilingual UI, brand assets, cohorts, map and workflow remain. The unused historical Drizzle packages remain in the lockfile.

The managed D1 DB exposed atlas_work and atlas_requests. Both exports returned zero rows with no truncation or additional pages. The private JSON export and original domain metadata are outside this repository. Export SHA-256 is 3d074cc9251798542348479eb9c06bed993441a08919ef38f65c31203d8c867e. The import generator produced count assertions of zero for both tables. The hosted PostgreSQL schema was provisioned separately. The final source read also returned zero records in both tables, leaving no business rows to import. This is a snapshot of Atlas only. The external sales CRM is out of scope. Saved notices and language use the original browser-local storage keys and only persist on the same origin and browser. The tender dataset is a curated snapshot.

Before cutover, re-export every page of both tables in one JSON array of complete Sites table-read results. Store the export securely outside Git. Verify source, timestamps, checksums and page continuity. Run node migrate.mjs /absolute/path/to/export.json in a clean checkout. The generated private/import.sql must be reviewed privately and executed as postgres against the empty, provisioned target. It preserves UUIDs, payloads, histories, revisions and millisecond timestamps. Missing pages, invalid links or duplicate constraints stop migration. Compare row counts, IDs and normalized payloads on both sides, and restore a backup into an isolated project before accepting it. Resolve discrepancies with the owner. Never drop source data.

## Local verification

- Strict TypeScript, custom syntax and security lint, existing 16 matching/validation checks, workflow suite, 30 simulated gateway checks and production build passed. Vinext reported dynamic import warnings. This is targeted lint, not a full third-party dependency audit.
- Local Wrangler returned 401 on work, requests, online and audit without a cookie, and redirected the home page to sign-in. Chromium exercised login and recovery layouts in English and Arabic at 1260 and 375 pixels.
- The compiled Worker with a simulated Supabase outbound service exercised sign-in, team presence, manual lead creation, assignment of a linked task, overdue notification, tender conversion and logout. The environment required a local loopback-only network enumeration shim for Wrangler. No test identity or mock backend is enabled in the deployed code.
- Hosted PostgreSQL policy checks passed in a rolled-back transaction. The owner accepted a Supabase invitation, confirmed email and set a password. Pages redirected a signed-out visitor to the bilingual login over HTTPS. Live MFA, recovery, multi-device presence, concurrency and individual member sign-ins still require verification.

## Security review and residual risks

No public signup endpoint, service key, private email roster or business export is required in source. Do not log request bodies, cookies, secret headers, invitation URLs or MFA material. Rate limits are per IP and Cloudflare location, with separate login and API buckets. Keep Supabase Auth rate limits active. Writes require exact origin, JSON content type, an explicit header and a bounded body. Database triggers stamp 35 recent changes per work item and record mutations separately. Use Supabase Auth logs for invitations, login failures and account management. Configure retention and external backups. Check the managed project's logging for sensitive headers. Verify production build dependency advisories before release.

Duplicate protection uses tender ID or normalized company and email for active leads. It does not perform fuzzy matching. Reminders are in-app only. Presence can lag after logout. Public static assets include the curated public tender dataset. No private rows are embedded in them. Sessions expire after at most one hour. Verify actual provider behavior on expiry. Disk exports in temporary workspaces are not durable offsite backups.

## Rollback

Capture the original authoritative records, TTL, certificate state and hosting associations before any change. The original custom domain and TLS were reported active during inspection. Freeze edits if auth, role isolation, counts or TLS fail. Snapshot the new database and preserve any writes after cutover. Restore the original DNS records and hosting association, check resolution and HTTPS from independent networks, then verify original owner access and record counts. Keep the replacement read-only or disable its route. Reconcile new changes by ID and revision before reopening either system. Never run a destructive reverse migration. If only the Worker regressed, use a known compatible prior Worker version while retaining the database and secrets.
