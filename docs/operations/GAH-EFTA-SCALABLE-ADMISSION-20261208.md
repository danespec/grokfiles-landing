# Scalable EFTA admission — December 8, 2026

Owner authorized expansion toward 25,000 published Wiki EFTA records. General owner authorization is not outstanding. The 12,100-record baseline is preserved; PR #360 removed the fixed count from the release patch and regression tests. The existing Wiki gateway already partitions sitemaps at 30,000 URLs.

## Release path

1. Obtain the existing trusted editorial approval records, reconciled holds and canonical ownership registry. Keep these inputs private. An automated screening result alone is not a completed source review.
2. Use `scripts/seo/extend_efta_registry.py` with its required baseline, approvals, holds, owners, target and a new output path to produce a proposed manifest. This utility is not a production writer. It verifies approval fields and fingerprint formats, not the underlying source bytes or authenticity of approvals; reconcile those independently before promotion.
3. Compare the proposal against the current live registry, source fingerprints, approved public renderings, canonical ownership, and privacy/withdrawal policy. Preserve the existing records except where independently authorized withdrawal is necessary.
4. Regenerate the identifier directory with the existing directory builder and verify its exact coverage. Verify every affected sitemap partition and matched gateway/frontdoor artifacts before deployment. Preserve no-ad and existing privacy controls.
5. After deployment, reconcile the live sitemap counts and use Search Console to submit the existing sitemap index. Index eligibility does not guarantee Google indexing.

## Verification

The isolated 25,000-record admission and 60,001-record gateway fixtures are synthetic and never enter production. CI runs the admission utility tests and directory coverage tests in addition to the existing identifier publication gate.

No additional actual records were admitted by the engineering change. No automatic production deployment is triggered by the extension utility.
