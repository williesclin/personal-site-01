# QuantPath official analytics integration

Status: implementation prepared; real Google credentials, deployed collector, property validation and ChatGPT report access are NOT yet verified. No Windsor.ai or paid connector is required. Runtime/storage costs depend on Cloudflare usage; do not claim the whole pipeline is unconditionally free.

## Components

- `cloudflare/analytics-browser.mjs` enables opt-in GA4 on the production hosts when built with `VITE_GA4_MEASUREMENT_ID`. The page names come from the public catalog and the existing allowlist of workspace views. Auth, recovery, admin and lab fragments are excluded. Withdrawal disables collection and reloads.
- The Worker and static HTML policies permit the Cloudflare Web Analytics beacon path, including its versioned URL. Automatic injection reports to the same-origin `/cdn-cgi/rum` endpoint. No additional collection origin is required.
- `cloudflare/analytics-collector.mjs`: separate scheduled Worker. Official GA4 Data API and Search Console API, private R2 reports, authenticated read-only endpoint. No public report links, credentials or reports in this PUBLIC repository.
- `wrangler.analytics.jsonc`: daily 23:15 UTC (07:15 Taipei) collection, disabled by default. This does not deploy with the website's existing config.
- `tests/analytics.test.mjs`: `node --test tests/analytics.test.mjs`.

## Confirmed web stream (owner screenshot, 2026-09-20)

- Stream: QuantPath Labs Web, https://quantpathlabs.com
- Measurement ID: `G-N7Q9DKGRPL`
- Stream ID: `15811469112` (NOT the numeric Property ID)
- Enhanced measurement shown disabled; no received data shown. This does not verify deployment.
- Website build setting: `VITE_GA4_MEASUREMENT_ID=G-N7Q9DKGRPL`.
- Numeric Property ID and authenticated reporting access remain unverified. Do not use Stream ID as GA4_PROPERTY_ID.

## One-time account setup

2026-10-19 acceptance update: [Audience, SEO and LLM measurement acceptance](AUDIENCE_SEO_LLM_ACCEPTANCE.md) separates authorization, attribution and instrumentation gaps. This is an implementation specification, not authorization to enable collection. The existing property must be reused. Validate the approved official Google authentication/read path interactively before activating the collector; the service-account implementation below is not evidence of an established OAuth/report connection. GSC Wizard was subscription-blocked on 2026-10-18; do not purchase or retry that paid bridge.

1. Select the existing GA4 property for quantpathlabs.com; do not recreate it. Record the numeric Property ID and the web stream Measurement ID (`G-...`); these are different. Set/confirm the property's reporting timezone; configure `GA4_TIMEZONE` to exactly match it.
2. Set `VITE_GA4_MEASUREMENT_ID` in the WEBSITE Cloudflare build environment, then rebuild. This is a public identifier, never a service account key.
3. In the GA4 stream, keep enhanced automatic page changes, form interactions, site-search capture and other automatic enhanced events disabled. They can duplicate manual events or capture raw URLs. Configure internal traffic filtering. The browser retains only the origin of allowlisted public referrers and verified campaign fields for `qpl-daily-YYYYMMDD` with approved sources. Search terms, other query values, account data and financial records are excluded.
4. Verify `quantpathlabs.com` in Search Console. Enable Google Analytics Data API and Search Console API in a Google Cloud project. Create a dedicated service account with no broad project owner role or domain-wide delegation. Grant the service-account email GA4 property Viewer access and Search Console permission sufficient to read Search Analytics. Validate both sources with a manual read.
5. Store the service account JSON ONLY as the collector's Cloudflare secret `GOOGLE_SERVICE_ACCOUNT_JSON`. Store a random token of at least 32 characters as `REPORT_READ_TOKEN`. Never paste secrets in chat, commit them or use `VITE_` secret variables. OAuth token requests use a fixed Google endpoint; credentials never select arbitrary destinations.
6. Create a PRIVATE R2 bucket `quantpath-analytics-private`; do not enable r2.dev or a public domain. Bind as `REPORTS`. Consider a 90-day lifecycle rule for reports. Set numeric `GA4_PROPERTY_ID`, exact `GA4_TIMEZONE`, and verified `GSC_SITE_URL` (default `sc-domain:quantpathlabs.com`).
7. Deploy the separate collector with the project's pinned Wrangler: `pnpm exec wrangler deploy --config wrangler.analytics.jsonc`. Keep `ANALYTICS_ENABLED=false` until all settings and permission checks pass. Enable true and redeploy for daily collection; test a scheduled event in the Worker test environment before relying on cron. Missing configuration must fail, not silently yield zero traffic.
8. Read `GET /reports/latest` with `Authorization: Bearer <REPORT_READ_TOKEN>` using an authorized server client. No tokens in URLs. Anonymous requests must return 401. There is no web-based login UI at this endpoint.

## Data interpretation

GA4: yesterday total, 7-day total, previous disjoint 7-day total, 14 daily rows, top 100 pages/countries/channels for yesterday. Total users queried at each aggregate scope, never summed across days. `userEngagementDuration` is total foreground engagement seconds; divide by the specified denominator only and label e.g. seconds/session (not GA4 average engagement per active user). Rows/metadata and quota metadata remain in the JSON. Empty successful results and unavailable results are distinct; API errors are null with status. Top breakdowns are bounded, not exhaustive. Recent data remains provisional and is re-fetched each run. Preserve reporting identity, sampling/thresholding metadata and actual source timezone.

Search Console: 14-day request ending three days before today in America/Los_Angeles, `dataState=final`, grouped separately by date, page and query. Up to 1000 top rows; absent/private queries cannot be reconstructed. Inspect actual returned dates: even final-data queries may have missing recent dates. Its dates are not Taipei dates and must not be forced into an identical-day GA4 comparison.

The public funnel events are `qpl_search`, `qpl_article_view`, `qpl_asset_view` and `qpl_follow_success`. Search counts a results landing with a keyword or a submitted news search. Follow counts a newly saved follow after the device or account confirms the save. The event contains the site locale and a safe page name. It excludes the watchlist and followed symbol. `qpl_follow_success` appears in Events after receipt. Confirm it in DebugView before using it as a GA4 key event. Tool start, completion, save and server-confirmed email verification require separate instrumentation. Consent refusal, blocking and cross-device identity affect coverage.

## ChatGPT daily / 3-day / 10-day handoff

The ChatGPT content and staged review automation is separately enabled for Sep 21–Oct 20. It does not automatically inherit access to this Worker's bearer secret. After deployment, configure a supported authenticated data connection and successfully read a real report in the interactive session; then update the task to use that verified source. Until then, an owner-exported report can be saved to the existing project files and analyzed by the task. Never expose private reports publicly to avoid this connection step. Content research and review continue while analytics are unconnected.

## Release checks and rollback

Local tests cover date rollover, private-fragment filtering, disabled setup, anonymous denial, partial API errors and failure freshness. They do not establish successful Google authorization, browser behavior or deployment. Before merge/release, run the existing build/security tests, test accept/decline/withdraw in browser, verify no Google network before consent, no account data in GA DebugView, one event per view, CSP success and matching source metrics. Confirm no accidental production changes from missing configuration.

Rollback: unset `VITE_GA4_MEASUREMENT_ID` and rebuild, set collector `ANALYTICS_ENABLED=false`, revoke/rotate collector credentials if necessary. Prior reports remain private. API failures must not display an old report as today's success.

Sources: https://developers.google.com/analytics/devguides/reporting/data/v1/ ; https://developers.google.com/webmaster-tools/v1/searchanalytics/query ; https://developers.google.com/identity/protocols/oauth2/service-account ; https://developers.cloudflare.com/workers/configuration/cron-triggers/ ; https://developers.cloudflare.com/r2/api/workers/workers-api-usage/
