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
