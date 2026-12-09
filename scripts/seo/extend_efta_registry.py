"""Build a proposed, not deployed, EFTA admission registry from editorial approvals.

No source corpus is read. Automated screening results are not approvals.
Only explicitly reviewed IDs enter the output, and the baseline is preserved.
"""
import argparse
import json
import re
from pathlib import Path

SCHEMA = "gah.efta.search-discovery.v1"
ID = re.compile(r"EFTA[0-9]{8}")
HASH = re.compile(r"[0-9a-f]{64}")

def valid_id(value):
    return isinstance(value, str) and ID.fullmatch(value) is not None

def fingerprint(value):
    return isinstance(value, str) and HASH.fullmatch(value) is not None

def validate_registry(registry):
    ids = registry.get("ids")
    if (registry.get("schema") != SCHEMA or not isinstance(ids, list)
            or not ids or not all(map(valid_id, ids))
            or ids != sorted(set(ids))):
        raise ValueError("Invalid admitted baseline")
    return set(ids)

def extend(baseline, approvals, holds, canonical_owners, target):
    old = validate_registry(baseline)
    if type(target) is not int or target < len(old):
        raise ValueError("Target cannot shrink the baseline")
    if (holds.get("complete") is not True
            or not fingerprint(holds.get("policy_sha256"))
            or not isinstance(holds.get("ids"), list)
            or not all(map(valid_id, holds["ids"]))):
        raise ValueError("Reconciled hold register required")
    blocked = set(holds["ids"])
    owners = set(canonical_owners)
    if not all(map(valid_id, owners)):
        raise ValueError("Invalid canonical owner registry")
    if old & (blocked | owners):
        raise ValueError("Existing admission conflicts with current hold/owner registry; reconcile separately")
    if approvals.get("schema") != "gah.efta.editorial-approvals.v1":
        raise ValueError("Explicit editorial approval manifest required")
    if not isinstance(approvals.get("records"), list):
        raise ValueError("Invalid editorial approvals")
    seen = set()
    eligible = []
    for r in approvals["records"]:
        if not isinstance(r, dict):
            raise ValueError("Invalid review record")
        i = r.get("id")
        if not valid_id(i) or i in seen:
            raise ValueError("Invalid or duplicate approval ID")
        seen.add(i)
        if i in old:
            continue
        if i in blocked or i in owners:
            raise ValueError("Approval conflicts with hold or canonical owner")
        if (r.get("decision") != "approved"
                or any(r.get(k) != "passed" for k in (
                    "privacy_review", "provenance_review", "editorial_review"))
                or any(not fingerprint(r.get(k)) for k in (
                    "source_sha256", "reviewed_render_sha256", "review_record_sha256"))
                or r.get("canonical_owner") != "wiki"
                or r.get("publication_scope") != "bounded_reviewed_source_record"
                or r.get("ad_eligible") is not False
                or not isinstance(r.get("reviewer"), str)
                or not r["reviewer"].strip()):
            raise ValueError("Incomplete editorial approval")
        refs = r.get("reference_count", 0)
        if type(refs) is not int or refs < 0:
            raise ValueError("Invalid reference count")
        eligible.append((refs, i))
    chosen = [i for _, i in sorted(eligible, key=lambda x: (-x[0], x[1]))[:target-len(old)]]
    result = {**baseline, "ids": sorted(old | set(chosen))}
    validate_registry(result)
    return result

def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--baseline", type=Path, required=True)
    p.add_argument("--approvals", type=Path, required=True)
    p.add_argument("--holds", type=Path, required=True)
    p.add_argument("--owners", type=Path, required=True)
    p.add_argument("--target", type=int, required=True)
    p.add_argument("--output", type=Path, required=True)
    a = p.parse_args()
    load = lambda path: json.loads(path.read_text())
    baseline = load(a.baseline)
    owners = [r["id"] for r in load(a.owners)["entries"]]
    result = extend(baseline, load(a.approvals), load(a.holds), owners, a.target)
    # Never replace an existing file or the live admission registry.
    with a.output.open("x") as f:
        json.dump(result, f, separators=(",", ":"))
        f.write("\n")
    print(json.dumps({"baseline": len(baseline["ids"]), "proposed": len(result["ids"]),
                      "target": a.target, "remaining": a.target-len(result["ids"]),
                      "deployed": False}))

if __name__ == "__main__":
    main()
