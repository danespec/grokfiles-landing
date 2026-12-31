# Grok Archive Hub project state

## Verified public baseline · 2026-12-29

[Story Atlas v3.94](https://grokarchivehub.com/atlas/) contains 85 stories (30 confirmed, 55 probable), 150 fragments and 4,083 story references. [PR 394](https://github.com/danespec/grokfiles-landing/pull/394) added nine page-one citations to stories 3, 5, P18 and P23. All 4,074 earlier references were retained. Counts describe editorial coverage. They do not establish a complete corpus review or independent proof for every citation.

## Where to start

| Work | Existing implementation |
| --- | --- |
| Check the current edition | Compare [public JSON](https://grokarchivehub.com/atlas/data.json) with [tracked JSON](atlas/data.json) and recent merges. Use the newer verified release if this snapshot ages. |
| Extend Atlas stories | Start with the matching reviewed JSON and Markdown pair in content. The snapshot pair is [v3.94 JSON](content/story-atlas-v394.json) and [Markdown](content/story-atlas-v394.md). |
| Render the reader | [Renderer](scripts/build_story_atlas.py), [catalog](scripts/build_agent_atlas_catalog.py), [prepared reader](scripts/build_prepared_atlas.mjs), [bundle](scripts/build_bundled_atlas.mjs). Regenerate derived files from reviewed inputs. |
| Explore relationships and timelines | Inspect [reviewed graph](content/atlas-graph-reviewed.mjs), story endpoints and [graph tests](tests/test_atlas_citation_graph.mjs). The reviewed graph covers a subset. Keep proposed relationships separate. |
| Search and answers | Inspect [worker](_worker.js), [corpus builder](scripts/build_research_corpus_010.py) and [runtime fingerprint](scripts/build_research_runtime_010.py). Private build inputs stay outside the checkout. |
| Commerce | [Bulk credits](workers/lib/bulk-credits.mjs) and [discovery](workers/lib/bulk-discovery.mjs). Public reading is free. Wiki crawler enforcement is managed separately. HTTP 402 counts are not receipts. |

## Verify before changing

Run the relevant steps in [the identifier gate](.github/workflows/identifier-gate.yml), including the private input setup when required. Check [Atlas regressions](tests/test_story_atlas_v386.mjs) and [prepared reader integrity](tests/test_prepared_atlas.mjs). Verify HTML and JSON agree, story links work, and protected IDs stay unlinked.

For a quick local count from the repository root, run

```sh
node -e 'const a=require("./atlas/data.json"); console.log(a.version,a.stories.length,a.fragments,a.stories.reduce((n,s)=>n+s.anchors.length,0))'
```

DS9 review remains in progress at this snapshot. Check [coordination](BOT_COORDINATION.md) for current ownership and outstanding work.

## Interactive reader release checkpoint

Phase 2 builds on PR #396. The reader uses published story spans for year overlap, retaining qualified text. The year bars describe coverage, not dated events. The graph reads the existing same-origin API on demand and rejects mismatched publication hashes. Stories 4 and 24 both cite the March 10, 2020 discovery letter EFTA00039416. Its public canonical is /investigations/ch0080-video-file-windows. This addition is citation membership only. The candidate has 7 reviewed stories, 9 links and 7 records.

Before release run the identifier gate and `python tests/test_atlas_explorer.py` with Python Playwright and Chromium. Release the worker, generated reader and frontdoor assets together under owner authorization. Revalidate cached reader, graph, JS and CSS. Check /atlas/ and /api/v1/atlas/graph for matching edition, trace EFTA00039416 to both stories and the investigation, and confirm search, timeline, consent and deep links. If needed restore the previous worker and matching assets together. This checkpoint does not assert deployment.

## Graph review · 2026-12-30

Phase 2 shipped in PRs 396 and 397. Both live viewport checks passed. The follow-up adds two Story 4 records already in the Atlas, DOJ OIG Report 23-085 and the late-July observation records. The revised graph has 7 reviewed stories, 11 citations and 9 document nodes. The 85-story publication and its 4,083 references are unchanged.

Screening all 85 stories found seven with eligible identifiers in the public dossier registry. Expansion requires reviewing additional dossiers and their editorial destinations first. Exclude privacy-minimized records. A shared document establishes citation overlap only.

## Shared records · 2026-12-30

The Atlas Shared records view links 64 document IDs to 48 stories through 134 existing citations. Open /atlas/#shared-records to browse. Two records also appear in the reviewed graph. The 62 additions match first-page identifiers on local PDFs and appear in both published story text and anchor lists. This verifies citation overlap only. It does not verify every claim within a document.

The renderer checks content/atlas-shared-records.json against the current public edition, privacy exclusions and exact membership. Revalidate this list on edition changes. The separate graph API still requires reviewed dossiers and editorial destinations.

## Phase 3 · 2026-12-30

- #400 (256c284) extended shared citation navigation to 87 records, 181 memberships and 50 stories. The 23 additional DS9 records were matched to archive copies. Direct DOJ byte equivalence and substantive claims were not verified. The separate dossier graph still contains 11 links.
- #401 (323d9a5) added track comparison, range controls and collapsible citation branches. Year overlap is a discovery suggestion only. A share link omits free text. The selected event examples in stories 4 and 24 need rechecking when their narratives change.
- #402 (c58360a) extended Ask GAH with scoped questions such as “Which documents do Atlas stories 4 and 24 share?” It uses published memberships, caps results at ten records and preserves withdrawal and rate checks. No new inference about people is supported.
- Verified the apex reader at 360 and 1280 pixels and the public Ask route after release. Revert stages via the previous matching Pages deployment and recheck both API and versioned reader assets.

### Offline DS9 admission

Use Python 3.8+ and pdftotext. Run `python3 scripts/admit_ds9.py INBOX APPROVALS STATE` with three disjoint private directories outside the checkout. The scanner reads completed batch folders containing crc.json and matching PDFs. An independent decision is required outside the batch, named by its SHA-256 plus .json. Bind atlas, shared and batch to the hashes of the exact publication JSON, shared manifest and batch manifest. The decision must approve archived citation membership only, privacy, redactions and corrections. See tests/test_ds9_admission.py for the contract.

Only a successful run with no quarantine produces an eligible candidate in the private result.json. Compare the report fingerprints to the latest main before taking its candidate as the shared manifest. Regenerate via the existing renderer, test and release as usual. Keep packets, decisions and quarantine outside the public tree. New factual claims, changes in tier, changed sources and correction work require separate review. Never feed first-pass replies directly into publication.

## Phase 4.5 · Job 2 reader presentation

The apex uses reading-v4.js and reading-v4.css for the shared masthead, reader themes, archive rows, dossier typography and PDF Lite toolbar. The static login and account explainers and HTML error pages include the visual assets independently of analytics. Keep the existing shell for fallback when JavaScript is unavailable. The archive admission registry and upstream payment gates remain authoritative.

Reproduce the offline inventory from a full checkout with `node scripts/audit_public_routes.mjs > /tmp/gah-public.json`, then `node scripts/audit_visual_routes.mjs /tmp/gah-public.json > /tmp/gah-reader.json`. The initial census covers 560 candidate paths, including 500 rendered main pages in 53 top-level route groups, 44 preserved source snapshots, two redirects, two local 404 responses and 12 upstream dependencies. All 69 document dossiers and 121 index ranges included reader assets. Run `python3 tests/test_efta_directory.py` to check the 12,100 public record links. The index test does not assert a visual change to the separate wiki. PDF controls were checked with the tracked template because automated requests receive 402.

Restore the complete 3070476 Pages deployment 6a06bb05-aa0d-492c-896a-5679ed241140 for rollback if it still represents the last good publication. Preserve any subsequent research corrections.

## Job 3 performance handoff · 2026-12-31

Baseline on a1d9c862, Lighthouse 12.8.2 mobile defaults, fresh Chromium profile per run. Three rounds in the order below. Medians are lab results.

| Public path | Performance | LCP ms | TBT ms | CLS |
| --- | ---: | ---: | ---: | ---: |
| / | 87 | 3117 | 268 | 0 |
| /archive/EFTA00013764 | 93 | 1744 | 289 | 0 |
| /investigations/hold-the-letter | 98 | 1867 | 91 | 0 |

The four WebP derivatives are content-addressed. Keep preload and picture candidates identical, update the exact immutable paths in _headers on re-encode, and retain the JPEG fallback. Run tests/test_home_064.mjs to check hashes. Only the optional prechoice tag waits for load and idle with a 1.2 s upper bound on scheduling. Very short visits can end before that ping. Explicit grants bypass the wait. Run tests/test_analytics_browser.mjs to check grant, reject and navigation races. Keep the publisher CMP pause, direct measurement and existing CSP. Baseline console errors concern injected Zaraz and /zrth/ scripts. Roll back the complete Pages release to d8c8504e-4343-4a78-8d4e-ba973101071d if still the immediate predecessor.

Follow-up to #416 (Pages 3344b1ae-f0b4-4080-a22a-c68e19b930d5). Three live mobile runs per route showed median CLS 0 but one late masthead swap each on an EFTA dossier and investigation. With the reader delayed 450 ms in local Chromium, prioritizing that deferred script before first paint on these two families brought the reproduced shifts from 0.117 and 0.308 to 0. Other pages retain default scheduling. Roll back this adjustment alone to the #416 deployment if necessary.

## 2026-12-31 · Prepaid crawler onboarding

GET /api/bulk/v1/compatibility?path=/ returns an unauthenticated, zero-debit path format check and a POST /crawl request template. It never fetches the resource or promises availability. The purchase screen offers a one-credit, confirm-before-use HTML client. A funded bearer key is required, and network retries retain the request ID. A normal GET never becomes a paid request. Wiki discovery remains separate. No Cloudflare Pay Per Crawl, third-party participation or automatic payment is asserted. No schema changes. Roll back by redeploying the preceding matching Pages build.

Production browser verification revealed that bundling injected a Worker-only function naming helper into serialized checkout scripts. Keep both checkout and dashboard scripts as literal browser source. Run tests/test_bulk_live.mjs and exercise the served free path check before marking a release complete.

## Job 4 · Private comparison queue

Run `python3 scripts/compare_archive.py STATE` from a tracked checkout with Node 22 and a private, owner-only directory outside the repository. Reuse STATE to reuse unchanged source extractions. Supply the current Ask withdrawal controls in the environment. The identifier gate rescans on changes in disposable storage. Successful new DS9 admissions refresh STATE/comparisons beside the existing result. The scanner uses approved publication prose, citation membership and shared metadata only. It never opens the DS9 inbox or establishes what a PDF contains.

Keep comparison.json private. Each scored lead has a source URL, record lookups, a source fingerprint, a normalized sentence hash and a block number. Dates, amounts and reported positions are cues. Check pages, scope, versions, corrections and source independence before deciding. A shared date, copy or citation alone cannot prove either agreement or contradiction. Some stories have no eligible source-linked sentence. Check their original leads separately.

Hand off through gah-coord. Independent review files belong in STATE/reviews/<revision>.json. See tests/test_compare_archive.py for the fields and controls. These local decisions are advisory. They never authorize publication. Confirm the review separately, recheck source fingerprints and privacy, and use the normal reviewed editorial change process. The public allowlist in content/evidence-v4.mjs is the sole input to the comparison UI and Ask. No new findings are authorized by this change. The preceding production version was ad4a666.
