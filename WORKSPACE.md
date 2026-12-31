# Workspace pilot

This branch adds a bilingual board under Workspace. Local Atlas work uses the existing authenticated API and editing dialog. Atlas history includes the server-recorded actor. Notion shows the latest edit per task, not a complete event log. Clicking a Notion card opens its source. Nothing writes back to Notion.

## Enable in an isolated preview

1. Create a dedicated Notion task data source approved for all three founders. Every returned task is visible to all active Atlas members. Do not use a filtered view of a private database. Use a read-only integration with access only to this source.
2. Include the title and a Status property of type status or select. Use To do, In progress and Done. Optional properties are Priority (select with High, Normal or Low), Assignee (people), Due (date), and Editor (last edited by). Use Atlas display names for My work. An unavailable editor name falls back to Notion. No assignee is inferred as the author.
3. Configure NOTION_TOKEN and NOTION_TEAM_SOURCE (hyphenated data source UUID) as encrypted Worker secrets. No client variables. Both absent means disconnected. Remove both and redeploy to disable. Never paste credentials into the repository or chat.
4. Run npm run check and npm run build. In preview verify a signed-out request to /api/workspace is denied. Create a high-priority task assigned to another founder in Notion, check both member sessions and verify that the editor and assignee differ. Change status, then archive it and check the next refresh. Verify an unrelated private page never appears. Test lost integration access and recovery before promotion.

Polling runs once per minute while visible. Pages are fetched in descending edit order, capped at five batches of 100 per refresh. Partial results are labeled. The endpoint returns no raw page content, tokens, or email fields. Only connect a source with task titles and display names suitable for the whole team. No durable Notion history, webhook subscription or two-way sync yet. Atlas and Notion records are distinct.

## Shared services

The Worker only reads fixed providers and server-selected resources. All three founders can see results. No user can change the source through a browser query. The credentials of a chat connector do not transfer to Atlas. Never store keys in GitHub, client variables or Pages.

Use Cloudflare Worker settings for pontlook-atlas, Variables and Secrets, Secret. Leave unapproved sources blank. The optional configuration in .dev.vars.example lists the exact names. The local file must be .dev.vars, ignored by Git.

Use an organization-owned Google identity with access limited to shared resources. Create an OAuth client in a Google Cloud project with the corresponding APIs enabled. Use a trusted administrator's OAuth flow with offline access, an exact registered callback and only the scopes needed below. Store GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET and GOOGLE_REFRESH_TOKEN in the Worker. No OAuth consent flow is hosted by Atlas yet. Google app verification may apply, especially for Gmail. A Google refresh token in external testing can expire after seven days.

| Resource | Setting | Scope suffix after https://www.googleapis.com/auth/ |
|---|---|---|
| Drive | TEAM_FOLDER, bare folder ID, latest eight direct children | drive.metadata.readonly |
| Calendar | TEAM_CALENDAR, shared calendar ID, next eight events excluding private and confidential entries | calendar.events.readonly |
| Gmail | TEAM_LABEL, custom label ID such as Label_123, counts only | gmail.labels |
| Analytics Data | GA4_PROPERTY, numeric ID, previous seven full days | analytics.readonly |
| Tag Manager | GTM_CONTAINER_PATH, accounts/NUMBER/containers/NUMBER, published configuration counts | tagmanager.readonly |
| Search Console | SEARCH_PROPERTY, exact registered property, seven days ending three days ago | webmasters.readonly |

BREVO_API_KEY is a dedicated Brevo v3 API key. Only use an approved company account. The panel reads up to five sent campaign names and unique clicks versus delivered. This key is separate from SMTP. Disable by removing the setting and revoking the provider credential.

Visible Atlas clients poll work every 15 seconds and Notion every minute. Google Workspace refreshes every five minutes and Marketing every fifteen, with manual refresh available. The bell lists the latest changes to assigned work, high-priority tasks and leads by other users. Marking read saves a per-member timestamp on this device only. Due reminders remain visible. This is polling, without push delivery. Verify each source against its provider before relying on totals. Test revocation, idle sessions, both team roles and private event exclusion after enabling.

Authenticated shortcuts use TEAM_FOLDER and TEAM_NOTION_PAGE (32 hexadecimal characters). These open the original provider under the visitor’s own permissions. They work independently of API synchronization and never confer access. Restrict both settings to resources intended for the full roster.

## Dedicated Google reporting identity

For Analytics, Search Console and Tag Manager only, enable the Google Analytics Data API, Google Search Console API and Tag Manager API in a Google Cloud project. Create a service account without project roles or domain-wide delegation. Grant its email Viewer on the exact GA4 property, Restricted user on the Search Console property and Read on the GTM container. Do not grant publishing or editing permissions.

Where user-managed JSON keys are permitted, set GOOGLE_REPORTING_JSON to the full service account JSON as a Cloudflare Worker secret. Never commit the key or put it into chat. Delete the local download after secure storage. Rotate and revoke via Google Cloud IAM. Do not weaken an organization policy to create keys. The service account takes precedence for marketing only. Workspace uses separate OAuth credentials. Configured Google properties can be opened directly under each user's existing permissions while reporting credentials are pending.

Verify the three reports and Brevo under Marketing with a real founder session. Compare the previous seven full property days in GA4, the seven days ending three UTC dates ago in Search Console, the published GTM version and the last five sent campaigns. No tags are installed on the private dashboard. Removing the dedicated credential restores the shared OAuth fallback if configured.

### Shared view and Drive publisher
Apply the workspace migration after the base schema. The private folder publisher posts up to 100 direct children (ID, name and modification time only, 32 KiB body limit) every five minutes to /api/drive-sync with X-Atlas-Sync set to two concatenated random UUIDs. Keep the key in the script owner's User Properties. Pin only its SHA-256 hex digest and the approved folder in atlas_private.drive_key. The Worker supplies the private gateway header separately. Revoke by removing that folder's digest and disabling the trigger. No anonymous reads or browser writes are enabled. The dashboard flags data older than 20 minutes and hides saved views after seven days.

An optional administrator-provided Notion view in atlas_feed uses the shared page ID as scope and tuples of title, state and priority. It does not generate activity or infer assignments. Remove the row to withdraw it immediately. A configured live Notion API connection takes precedence. State, situation, Date and Person are supported aliases. Only use a dedicated source scoped to the team.
