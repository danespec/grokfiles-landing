# Phase 4 release ledger

## 4A · Production inventory and design foundation

Baseline main c5b74f5. Live reader c58360a. All 85 narratives (30 confirmed and 55 probable), 150 fragments, 4,083 references, 87 shared records, 181 links across 50 stories and 11 editorial graph edges are preservation checks. Do not equate the two graphs. The active Wiki returned 402 to the test client. Leave its paid retrieval policy unchanged.

Run `node scripts/audit_public_routes.mjs` from a complete checkout. The pre-release local Worker pass used 170 unique sitemap URLs, all 69 dossier routes and additional reader surfaces. The combined 252 unique pages returned 200 with titles, canonicals, H1s, structured metadata and social images. One lacked an inbound link from the sample. This is a rendered route inventory, not an indexing or field-performance report. The lab mobile homepage returned Lighthouse 60 performance, 96 accessibility, 93 best practices and 92 SEO. LCP was 3.3s, CLS 0.001 and total blocking time 2,280ms.

### Comparison at 390 and 1440 CSS pixels

| Site | Observed first view | Design decision |
|---|---|---|
| Epstein-Data | Restricted-content notice precedes access | Preserve protections and explain what is accessible |
| EpsteinWiki | Prominent search, navigation and metrics, 241 links in the desktop DOM | Use a shorter primary menu and separate inventory counts |
| JDrive | Folder hierarchy and file cards, 23 desktop links | Provide a document shelf with identifiers and in-context comparison |
| Epstein Exposed | Search and suggested paths before the results | Provide direct ID lookup and example research paths |
| ProPublica | Editorial masthead and large image-led story | Give the lead story dedicated space beside the visual |
| DocumentCloud | Cloudflare returned 403 | No functional comparison available |

GAH had four search inputs and 223 links in the mobile DOM including hidden panels. Density alone does not establish usability. Competitor accounts, retention and indexing data were unavailable. The shared edition stylesheet supplies paper and dark palettes, typographic roles, touch controls and keyboard focus.

### Rollback

Before each release, record the active production deployment. Restore that deployment through Pages rollback if a gate fails. Restore the corresponding worker, publication bundle and assets as a unit. Verify the apex, canonical, search, Atlas JSON and graph, consent, Ask withdrawal and payment boundaries before resuming. Revert the matching Git changes by reviewed PR without discarding later research. Stop at the last known good stage if fresh material has superseded the rollback target.

## 4B · Apex

4A merged in #404 at dcba0df and released as 7dc49255-22a7-4c33-92ec-dda63cbd1926. Verified the public stylesheet hash. Revert to a854588a-90f6-4686-8486-c6e8f3da4a03 if required. The homepage uses the existing search form, publication links, rotating public dossiers, a shared-record preview and dated archive verification. The 50/85 progress value measures overlap, never percent reviewed.

## 4C · Shared reader

4B merged in #405 at 4d8be21 and released as e458168a-4d05-43b1-93de-432535631ea2. Production returned the new hero and rotating dossier on desktop and mobile. The reader adds an Explore directory, paper/night switch, navigation to standards and an inbound link to the birthday book evidence. The Worker fixture included the design assets on all 252 audited pages. Keyboard controls are native. Tested the home, archive, ledger, membership, article, dossier and search templates at 320, 360, 390, 430, 768 and 1440 pixels. Revert the reader independently to the 4B deployment. No changes to the separate wiki worker or PDF.js internals.

## 4D · Discovery

4C merged in #406 at 2472575, deployment 11fab991-b87c-49b5-a03c-1ce05eaf1ea0. Checked apex, archive, dossier, Atlas and search assets after propagation. Revert search to this deployment. Discovery adds a separate title, type and date match set to eligible full-archive responses. Original archive ordering stays intact. Exact ID, withdrawal, spelling and OCR isolation tests passed. Approximate matches are suggestions. Native autocomplete uses curated examples without sending keystrokes. Removed the synthetic exact-ID link on a miss.

## 4E · Evidence comparisons

4D merged in #407 at f7d365b, deployment 7e808ca1-c50a-4de5-8f5a-7132d8e2192b. This is the rollback point for comparisons. Live Chromium received search assets and HTTP 402 for automated archive queries. No payment bypass or live human result claim. Seven comparisons on five stories require the published corpus fingerprint and active sources. Checked every ID against story anchors, passage membership, minimization and simulated withdrawal. Tested the expanded ledger at six widths. No automated finding is labeled an established contradiction.

## 4F · Reading Room

4E merged in #408 at 14207dd, deployment 63ff3994-f2d3-4de3-8868-e8e6498b9dc4. Production ledger showed all seven comparisons on mobile and desktop with working deep links. Restore this version to roll back the workspace. Dossiers use original same-origin requests, no PDF proxy. A shared view encodes only eligible selections and filters in a fragment. Saving is explicit. Citation exports contain public comparisons and links, never the document bodies. Local tests covered restored state, filters, JSON export and six widths.

## 4G · Ask GAH

4F merged in #409 at 3d25d9d, deployment a83c8c56-84e4-4d3b-9f76-5cc2a623949e. Use it for Ask rollback. After edge propagation, mobile and desktop opened two source notes, narrowed to one comparison, restored the bookmark, reloaded the fragment, exported a JSON citation file and removed the bookmark. Ask uses the same approved text and claim-level publication citations, returning limitations on each result. Local tests cover missing attachments, conflicting amounts, timeline and version questions, ambiguous prompts and withdrawn records. Coverage is bounded to the seven comparisons and existing retrieval corpus.

## 4H · Private prioritization

4G merged in #410 at f75bff8, deployment fa4cca09-cf91-4bec-9445-712413dc0d6f. Early probes returned the older abstention. Fresh production questions about missing records and credit advice returned cited comparisons. An unspecified statement produced abstention. Repeat with a POST to /api/ai/query, same-site Origin, JSON question and intent archive.

The read-only prioritizer scores public story cues and cross-citations. It emits story IDs, flags and weights only. Run python3 scripts/research_priority.py ROOT STATE outside web output against the approved Atlas and shared manifest. Optional occupied-stories.json excludes assigned story IDs. Optional previous-publication.json enables change detection against the previous public Atlas. A newly cited document is not necessarily newly released. Batch recovery flags are independent of approval. Check gah-coord before acting. Roll back by unloading the separate research-priority LaunchAgent. The admission scanner remains independent.

## 4I · Validation and corrections

4H merged in #411 at 286a4dd. The separate hourly research-priority agent exited successfully and reported 24 unreviewed leads on the matching public Atlas. No web deployment for 4H. Roll back 4I web assets to 4G. The prior hourly admission job remains separate.

Added homepage inbound navigation, eager loading of the high-priority lead, live publication counts, updated sitemap date and contrast and tap-target corrections. Removed the expired seasonal script from the apex. The dated visibility test now checks the actual title, dossier heading and current sitemap dates. The home test enforces eager loading for the featured image and lazy loading for the secondary group. Both pass. Local axe-core checks for WCAG A and AA rules at 390 and 1440 reported zero violations on the eight rendered templates in the default theme. This is not a manual conformance audit. The existing consent-aware measurement suppresses automated clients and requires trusted clicks. No live billing, ledger mutation or entitlement changes. Search Console final page data from 2026-11-30 through 2026-12-27 shows 32 homepage impressions and zero clicks, average position 2.9. No post-release indexing conclusion or Bing result.

## 4J · Public acceptance and dialog correction

4I merged in #412 at 17bf3f2, deployment c21a40e5-591a-41f2-a911-1b09dc5f08d6. Restore this deployment for a 4J rollback. Reproduce with Python 3 from the repository root and a fresh directory outside the checkout for screenshots.

```sh
python3 scripts/verify_phase4_public.py
python3 scripts/verify_phase4_browser.py /tmp/gah-acceptance
node scripts/audit_public_routes.mjs > /tmp/gah-routes.json
```

The live 4I tests passed on desktop and mobile for the homepage, ledger, paired dossiers, export and bookmark restoration, Ask citations and Atlas graph and timelines. The browser suite needs Playwright and Chromium. It checks page width at 320, 360, 390, 430, 768 and 1440 pixels. Visual inspection revealed a low-contrast Ask field while open. The 4J correction passed local axe checks in both themes.

The Atlas JSON matched the repository byte for byte. All nine counts from 4A were unchanged. All 252 primary offline routes returned 200 and had incoming links. A further 261 of 274 linked paths returned 200 offline. Eleven depended on upstream services and two returned 404. Live HEAD checks returned 200 for the gallery and 402 for the parameterized PDF reader. The member route redirected and automated wiki and archive search requests remained gated. Successful full-search rendering was exercised with fixtures. No live paid transaction was attempted.

Mobile homepage Lighthouse lab results after 4I were 73 performance, 100 accessibility, 93 best practices and 92 SEO. LCP 3.5s, CLS 0 and blocking time 660ms. The consent banner was the LCP element and Google Tag Manager accounted for about 497ms of blocking. Preserve consent and crawler directives. No field INP, indexing lift or universal WCAG claim. Shared reader improvements do not constitute a bespoke redesign of every generated document, external viewer or authenticated interface.
