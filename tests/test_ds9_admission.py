"""Synthetic admission fixture. No private source data needed."""
import json
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]/'scripts'))
import admit_ds9 as gate


class Admission(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name)
        for name in ['atlas','content','inbox/batch','approval','state']:
            (self.root/name).mkdir(parents=True)
        self.doc = 'EFTA00000001'
        self.atlas = {'version':'fixture', 'stories': [
            {'id':sid, 'entry_markdown':self.doc, 'anchors':[self.doc]} for sid in ['1','P1']]}
        self.base = {'edition':'fixture','records':{},'archive_ds9':[]}
        self.pdf = self.root/'inbox/batch'/f'{self.doc}.pdf'
        self.pdf.write_bytes(b'pdf')
        self.row = dict(source=gate.PREFIX+self.doc+'.pdf',ds=['9'],ids=['1','P1'],
                        sha256=gate.digest(b'pdf'),crc=gate.zlib.crc32(b'pdf'),bytes=3,
                        inside=True,stamp=True,zip_verified=True)
        self.approve()

    def approve(self):
        packet=gate.canonical({self.doc:self.row})
        (self.root/'inbox/batch/crc.json').write_bytes(packet)
        atlas, base=map(gate.canonical,(self.atlas,self.base))
        (self.root/'atlas/data.json').write_bytes(atlas)
        (self.root/'content/atlas-shared-records.json').write_bytes(base)
        decision=dict(atlas=gate.digest(atlas),shared=gate.digest(base),batch=gate.digest(packet),
                      decision='approved',scope='archived_citation_only',privacy='approved',
                      corrections='checked',redactions='preserved')
        self.decision=self.root/'approval'/(gate.digest(packet)+'.json')
        gate.save(self.decision,decision)

    def run_gate(self,stamp=b'EFTA00000001'):
        with patch.object(gate.subprocess,'run') as run:
            run.return_value.stdout=stamp
            gate.scan(self.root,self.root/'inbox',self.root/'approval',self.root/'state')
        return json.loads((self.root/'state/result.json').read_bytes())

    def test_admission_and_replay(self):
        result=self.run_gate()
        self.assertEqual(result['report']['admitted'],1)
        self.assertEqual(self.base['records'],{})
        self.base=result['candidate']
        self.approve()
        self.assertEqual(self.run_gate()['report']['duplicates'],1)

    def test_fingerprint_quarantines_and_replaces_stale_candidate(self):
        self.run_gate()
        self.pdf.write_bytes(b'bad')
        self.assertIsNone(self.run_gate()['candidate'])

    def test_holds(self):
        self.assertIsNone(self.run_gate(b'EFTA000000011')['candidate'])
        self.decision.unlink()
        self.assertIsNone(self.run_gate()['candidate'])
        self.atlas['privacy_minimized_cut56_ids']=[self.doc]
        self.approve()
        self.assertIsNone(self.run_gate()['candidate'])

    def test_stale_and_ambiguous(self):
        (self.root/'atlas/data.json').write_bytes(gate.canonical(self.atlas)+b' ')
        self.assertIsNone(self.run_gate()['candidate'])
        self.row['ids'].append('1')
        self.approve()
        self.assertIsNone(self.run_gate()['candidate'])

    def test_prior_correction(self):
        self.base['records'][self.doc]=['1','P2']
        self.approve()
        with self.assertRaises(ValueError):
            self.run_gate()


if __name__=='__main__':
    unittest.main()
