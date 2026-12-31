# PontLook Atlas

Private English and Arabic GCC market explorer. All authorized members share one dashboard, lead pipeline, task board and set of training requests.

## Data and scoring

- The public dataset in lib/notices.json comes from the 29 December 2026 Radar scan. It contains seven URLs and publication dates. The bilingual titles and five review groups are curated in lib/data.ts. Update both together and check references before adding records. The timeline reconstructs publication dates within this snapshot. There is no live ingestion or market-wide demand estimate.
- Light map rings mark countries with no matching records. Orange numbers represent groups or seats, depending on the layer. Coordinates are country-level label anchors. They do not identify workplaces. The 3D button toggles a pre-rendered oblique relief projection, with exaggerated elevation for readability.
- Cartography uses Natural Earth boundaries from world-atlas and Mapzen Terrarium elevation tiles. See the map information dialog and public/licenses.txt for credits. Fonts are Manrope and Noto Sans Arabic.
- Requests are stored in PostgreSQL. The form asks only for a team alias and training criteria. The cohort rules live in lib/atlas.ts and group exact topic, month, language and delivery format. In-person rows additionally match on country and normalized city. Use a consistent spelling for cities and stable team aliases. Eight or more seats across at least two unique aliases mark a cohort for manual review. Past months do not count toward current demand.
- Saved notices and the interface language are browser preferences. CSV exports include the filtered rows. The app does not send outreach or accept bookings.
- Run node test-atlas.mjs on Node 24 to check matching and validation. Run node_modules/.bin/tsc --noEmit for type checks. See README.md for runtime and local database setup.

## Team dashboard

The dashboard and the Leads and Tasks views share Atlas records in PostgreSQL. Owner names on those records are labels. They do not change site access or issue invitations. Members have access to all shared records. There is no sync with an external CRM. Use Track lead on a notice to review the buyer, source and deadline before saving. Manual entries only require a company name. Dates use Africa/Casablanca. Closed and archived entries leave the queue. Archiving a company preserves its linked tasks.

The workspace uses Inter and Cairo and the official PontLook icon. Run node test-work.mjs on Node 24 to check form validation, queue rules and CSV escaping.
