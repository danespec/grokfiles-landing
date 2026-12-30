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
