# PontLook Atlas · Independent edition

This branch targets Cloudflare Workers and a dedicated Supabase project. The staging Worker is named pontlook-atlas. Cloudflare Workers Builds watches phase-ii-independent. The Worker uses only its workers.dev address and has no production domain routes. See [release evidence](REPORT.md) and [workflow notes](ATLAS.md).

## Build

Use Node 24, npm ci, npm run check, npm run build and npm start. Wrangler serves the built app locally. Use a disposable Supabase project for integration tests. The sign-in page is public. Protected requests fail closed until configured. Use HTTPS for staging. A local development server is never an authorization boundary.

## Identity and data setup

1. Create separate staging and production Supabase projects. Never install the auth trigger in a shared project. It limits all auth.users inserts and blocks changes to email addresses. Disable public signup, anonymous access, manual identity linking and unused providers in the hosted Auth dashboard. Enable email confirmation, TOTP enrollment and verification. Set the access token lifetime to one hour or less. The local config does not change a hosted project. Configure transactional SMTP and test delivery with provider logs.
2. Run supabase/migrations/202612300001_atlas.sql as postgres on an empty database. Keep atlas_private out of exposed schemas. Expose public through the Data API. Use a maximum row setting of at least 500. Never expose Supabase admin credentials to the Worker.
3. On a trusted workstation copy .dev.vars.example to .dev.vars with mode 600. Enter the project HTTPS origin without a trailing slash and the sb_publishable_ key. Enter the three approved addresses in lowercase, in order of Zakaria as owner, Said and Aymen as members. Generate ATLAS_GATE separately for each environment with openssl rand -hex 32. Keep it in an approved secret store. Never print the file in CI or commit it.
4. Run node --env-file=.dev.vars provision.mjs locally. Review private/provision.sql and execute privately as postgres. This inserts the three slots and only a SHA-256 fingerprint of the gateway secret. Do not share this file. Run supabase/verify.sql. Empty or mismatched slots deny access. For immediate revocation mark the slot inactive, revoke the user's sessions in Auth, and investigate audit logs. For an email correction revoke access before replacing both the Auth identity and the private roster entry.
5. Set the Auth Site URL to the exact origin for each environment. In the Invite and Reset Password templates respectively use these links. Use a fixed Site URL controlled by the team. Disable email link rewriting and tracking.

~~~html
<a href="{{ .SiteURL }}/login#type=invite&hash={{ .TokenHash }}">Accept invitation</a>
<a href="{{ .SiteURL }}/login#type=recovery&hash={{ .TokenHash }}">Reset password</a>
~~~

The browser removes the fragment and waits for confirmation before sending the one-time hash. Auth verifies it before issuing a session. Registration is unavailable. Use Supabase Auth's admin invitation UI only for the approved addresses. Do not use passwordless auto-signup. Validate that signup is rejected even for allowlisted but uninvited addresses. Test with the owner's consent in staging. Keep the member invitations until after cutover.

## Deployment and acceptance

1. Authenticate Wrangler in the intended Cloudflare account. Run npm run check and npm run build. Inspect dist/server/wrangler.json for staging name, both rate limits, static assets and absence of routes. Use npx wrangler deploy --dry-run --config dist/server/wrangler.json first.
2. Deploy the unconfigured, fail-closed staging Worker using npx wrangler deploy --config dist/server/wrangler.json. Set each of the six variables from the template via npx wrangler secret put VARIABLE_NAME --config dist/server/wrangler.json using the interactive input. Keep the secret values out of commands and logs. Verify /login, /login.css, /login.js and /api/work. Set the staging Site URL to the resulting HTTPS origin. Never point staging at the production database.
3. Verify email, recovery, password login, logout, expiry, revoked sessions, TOTP setup and challenge, denied unlisted users, MFA downgrade denial, owner and member permissions, cross-origin denial, duplicate contacts and tenders, stale revisions, two browser sessions, Arabic RTL, mobile layout, presence expiry and recovery from backup. Validate the full pipeline from tender to linked task, reminder and audit entry. Confirm no access through direct Data API requests without the gateway header. Require real role tests using approved identities before DNS. If staging member tests need an early invitation, obtain explicit approval first.
4. Freeze writes on the original workspace by agreement with its users. Export and reconcile again as described in REPORT.md. Do not cut over on any mismatch. Provision production separately and repeat the build checks. Set a distinct Worker name, separate rate limit namespaces, workers_dev false, and production secrets in a separate deployment configuration. Never reuse staging credentials.
5. Confirm authority over the hostname with the runs-on.dev registry. A delegated CNAME alone does not establish a Cloudflare zone. Cloudflare Worker custom domains need a suitable active zone and a conflict-free hostname. If unavailable, arrange delegation or an approved supported custom-hostname configuration before proceeding. Preserve original records and TLS verification information. Do not detach the original site just to test eligibility.
6. Once all gates pass, change only the approved hostname using the provider's verified target. Confirm DNS and certificate, logged-out denial and the branded login. Invite the three approved accounts through the production Auth dashboard, verify individual access and repeat all smoke checks. Keep the original deployment intact for rollback. Refer to REPORT.md for recovery.

## External DNS via Cloudflare Pages

For the registry-managed subdomain, the Pages project pontlook-atlas-edge handles TLS and forwards requests through its production service binding ATLAS to pontlook-atlas. No provider secrets belong in Pages. This is a direct upload project. Run `node test-edge.mjs`, then zip only _worker.js and 404.html at the archive root from the edge directory. Upload the archive as a new production deployment after any binding or edge code change. The Worker deploys independently from its watched branch. Retain a known-good deployment in each service.

Check the pages.dev login redirect, language control and private API denial. Register datlas.runs-on.dev in Pages before pointing only the datlas CNAME to pontlook-atlas-edge.pages.dev. Leave verification records untouched. With default Supabase templates set Site URL to the complete HTTPS login URL ending in /login. The app accepts the default invite and recovery fragments. Use the origin alone only with the custom templates above. Test the new host before inviting anyone. A promoted staging backend becomes production and must no longer receive test data or destructive test migrations. Create a separate sandbox for subsequent testing.

On failed verification, restore the datlas CNAME to custom-domains.chatgpt.site, preserve both TXT records, restore the previous Supabase Site URL and follow REPORT.md. Do not delete either deployment.

## Permissions and sessions

The Worker sends the user token to Supabase Auth for validation and checks the live database slot on every protected request. The database independently checks identity, confirmed address, live session, ban state, MFA level, active roster and gateway fingerprint. No service-role key is used. Only an HttpOnly Secure host cookie is issued. Its lifetime is capped at an hour, without silent renewal. Save edits before timeout. Enroll via the online panel using a TOTP app. If a device is lost, an administrator must verify the founder offline before revoking sessions and resetting the factor in Supabase.

All three members can view and maintain shared leads, tasks and cohort requests. Only the owner can delete a cohort request or read the latest 50 change-log events. Work items are archived. The lead/task CSV button is limited to the owner, but members can read all shared records and can copy them. Cohort and public tender CSV remain shared. The notification count includes open items due today or overdue in Casablanca. Presence measures visible tabs within 90 seconds, refreshed every 30 seconds. It is not a time sheet. Assignment counts exclude archived records.
