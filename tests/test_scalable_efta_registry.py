import sys
import unittest
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]/"scripts/seo"))
from extend_efta_registry import extend, validate_registry

class TestRegistry(unittest.TestCase):
    def setUp(self):
        self.baseline = {"schema":"gah.efta.search-discovery.v1","ids":["EFTA90000001"]}
        self.holds = {"complete":True,"policy_sha256":"a"*64,"ids":["EFTA90000003"]}
        self.good = {"id":"EFTA90000002","decision":"approved","privacy_review":"passed",
                     "provenance_review":"passed","editorial_review":"passed","source_sha256":"b"*64,
                     "reviewed_render_sha256":"c"*64,"review_record_sha256":"d"*64,
                     "canonical_owner":"wiki","publication_scope":"bounded_reviewed_source_record",
                     "ad_eligible":False,"reviewer":"synthetic-fixture","reference_count":3}
    def run_gate(self, records, target=2, owners=(), holds=None):
        return extend(self.baseline, {"schema":"gah.efta.editorial-approvals.v1","records":records},
                      self.holds if holds is None else holds, owners, target)
    def test_approved(self):
        self.assertEqual(self.run_gate([self.good])["ids"], ["EFTA90000001","EFTA90000002"])
    def test_empty(self):
        self.assertEqual(self.run_gate([]), self.baseline)
    def test_target_does_not_force_admission(self):
        self.assertEqual(len(self.run_gate([self.good],25000)["ids"]),2)
    def test_holds(self):
        with self.assertRaises(ValueError): self.run_gate([{**self.good,"id":"EFTA90000003"}])
    def test_canonical(self):
        with self.assertRaises(ValueError): self.run_gate([self.good],owners=["EFTA90000002"])
    def test_missing_review(self):
        with self.assertRaises(ValueError): self.run_gate([{**self.good,"privacy_review":"pending"}])
    def test_missing_fingerprint(self):
        with self.assertRaises(ValueError): self.run_gate([{**self.good,"source_sha256":""}])
    def test_duplicates(self):
        with self.assertRaises(ValueError): self.run_gate([self.good,self.good])
    def test_incomplete_holds(self):
        with self.assertRaises(ValueError): self.run_gate([self.good],holds={**self.holds,"complete":False})
    def test_baseline_hold_conflict(self):
        with self.assertRaises(ValueError): self.run_gate([],holds={**self.holds,"ids":["EFTA90000001"]})
    def test_no_shrink(self):
        with self.assertRaises(ValueError): self.run_gate([],0)
    def test_invalid_registry(self):
        with self.assertRaises(ValueError): validate_registry({**self.baseline,"ids":["EFTA90000001"]*2})
    def test_reviewed_scope(self):
        with self.assertRaises(ValueError): self.run_gate([{**self.good,"ad_eligible":True}])
    def test_large_approved_fixture(self):
        reviews=[{**self.good,"id":f"EFTA{i:08d}"} for i in range(91000000,91025000)]
        result=self.run_gate(reviews,25000)
        self.assertEqual(len(result["ids"]),25000)
        self.assertIn("EFTA90000001",result["ids"])
        self.assertNotIn("EFTA90000003",result["ids"])
if __name__ == "__main__":
    unittest.main()
