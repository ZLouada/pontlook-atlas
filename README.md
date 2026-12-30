# PontLook Atlas

A bilingual workspace for tracking corporate training leads, follow-ups and tasks across the GCC. Start with **Add lead**, or open a tender on the map and choose **Track lead**. The dashboard reflects the shared records in the connected database.

This repository contains the standalone Cloudflare Workers edition. The existing managed workspace has separate hosting, sign-in and storage. Pushing this source does not change that workspace. GitHub Pages cannot run the Worker or D1 database.

## Run locally

Use Node.js 24 and npm. From the repository root run

```sh
npm ci
npm run db:local
npm run check
npm run dev
```

Development uses a local preview identity and a local database. Keep the dev server on loopback and use test data. Run `npm run build` for the production bundle. A production build without a valid Cloudflare Access sign-in returns HTTP 403.

## Private beta on Cloudflare

The whole team shares one workspace. Every approved member can view, export and modify shared records. Use a separate database for a demo with people outside the team.

1. Log in with `npx wrangler login`. Create a dedicated database with `npx wrangler d1 create pontlook-atlas` and replace the placeholder database ID in `wrangler.jsonc` with the returned ID.
2. In Cloudflare Zero Trust, create a self-hosted Access application for the entire intended hostname. Use an email-verifying login method such as One-time PIN. Allow only individual approved email addresses. Copy the application audience tag and the team name, which is the subdomain before `.cloudflareaccess.com`.
3. Run `npm run db:remote` to apply the schema to the dedicated database, then `npm run deploy`. Public workers.dev routes and preview URLs are disabled.
4. Set the three Worker secrets below using the interactive prompts. Use the team name for `ACCESS_TEAM`, the audience tag for `ACCESS_AUD` and a comma-separated list of exact approved email addresses for `BETA_EMAILS`. Include your own verified email.
5. Attach the same protected custom domain to the Worker in Cloudflare. Keep the Access policy on every path, including both APIs. Check that a signed-in member can create a test lead and an unlisted account cannot read the dashboard or APIs.

```sh
npx wrangler secret put ACCESS_TEAM --config wrangler.jsonc
npx wrangler secret put ACCESS_AUD --config wrangler.jsonc
npx wrangler secret put BETA_EMAILS --config wrangler.jsonc
```

To add or remove members, update the Access email policy and replace the full `BETA_EMAILS` secret. The Worker rechecks the signed application token and the email list on each request. Missing settings deny access. Keep credentials, member lists and database exports out of Git.

See [ATLAS.md](ATLAS.md) for data sources, cohort rules and workflow details. The built-in tender snapshot is dated 29 December 2026. There is no automatic CRM import or outreach.
