# Workspace pilot

This branch adds a bilingual board under Workspace. Local Atlas work uses the existing authenticated API and editing dialog. Atlas history includes the server-recorded actor. Notion shows the latest edit per task, not a complete event log. Clicking a Notion card opens its source. Nothing writes back to Notion.

## Enable in an isolated preview

1. Create a dedicated Notion task data source approved for all three founders. Every returned task is visible to all active Atlas members. Do not use a filtered view of a private database. Use a read-only integration with access only to this source.
2. Include the title and a Status property of type status or select. Use To do, In progress and Done. Optional properties are Priority (select with High, Normal or Low), Assignee (people), Due (date), and Editor (last edited by). Use Atlas display names for My work. An unavailable editor name falls back to Notion. No assignee is inferred as the author.
3. Configure NOTION_TOKEN and NOTION_TEAM_SOURCE (hyphenated data source UUID) as encrypted Worker secrets. No client variables. Both absent means disconnected. Remove both and redeploy to disable. Never paste credentials into the repository or chat.
4. Run npm run check and npm run build. In preview verify a signed-out request to /api/workspace is denied. Create a high-priority task assigned to another founder in Notion, check both member sessions and verify that the editor and assignee differ. Change status, then archive it and check the next refresh. Verify an unrelated private page never appears. Test lost integration access and recovery before promotion.

Polling runs once per minute while visible. Pages are fetched in descending edit order, capped at five batches of 100 per refresh. Partial results are labeled. The endpoint returns no raw page content, tokens, or email fields. Only connect a source with task titles and display names suitable for the whole team. No durable Notion history, webhook subscription or two-way sync yet. Atlas and Notion records are distinct.
