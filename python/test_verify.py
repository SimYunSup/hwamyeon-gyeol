import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

from hwamyeon_gyeol import run


class ContractTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory(); self.addCleanup(self.tmp.cleanup)
        self.addCleanup(os.chdir, os.getcwd()); os.chdir(self.tmp.name)
        self.git('init', '-q'); self.git('config', 'user.name', 'Fixture'); self.git('config', 'user.email', 'fixture@localhost')
        self.git('config', 'commit.gpgsign', 'false')
        Path('row').write_text('ok'); Path('.design').mkdir()
        self.policy = Path('.design/contract.json')
        self.cfg = {'regions': [{'id': 'table', 'files': ['row'], 'mode': 'replace', 'basis': 'existing save contract', 'checks': ['save']}], 'checks': {'save': [sys.executable, '-c', "from pathlib import Path; assert Path('row').read_text() == 'ok'"]}, 'rules': []}
        self.policy.write_text(json.dumps(self.cfg)); self.base = self.save()

    def git(self, *args):
        return subprocess.check_output(['git', *args], text=True).strip()

    def save(self):
        self.git('add', '.'); self.git('commit', '-qm', 'fixture'); return self.git('rev-parse', 'HEAD')

    def test_dirty_tree_does_not_override_committed_result(self):
        Path('row').write_text('broken'); head = self.save(); Path('row').write_text('ok')
        report = run(self.base, head, True)
        self.assertEqual(report['status'], 'blocked'); self.assertNotEqual(report['results'][0]['exit'], 0)
        self.assertEqual(run(self.base, self.base, True)['status'], 'passed')

    def test_head_cannot_relax_contract(self):
        self.cfg['regions'][0]['files'].append('outside'); self.policy.write_text(json.dumps(self.cfg)); Path('outside').write_text('new')
        report = run(self.base, self.save(), True)
        self.assertTrue(any('outside implementation contract: outside' == e for e in report['errors'])); self.assertEqual(report['results'], [])

    def test_rename_cannot_cross_boundary(self):
        Path('row').rename('elsewhere'); report = run(self.base, self.save(), True)
        self.assertCountEqual(report['changed'], ['row', 'elsewhere']); self.assertEqual(report['status'], 'blocked')

    def test_missing_required_program_blocks(self):
        self.cfg['checks']['save'] = ['absent-program-71930']; self.policy.write_text(json.dumps(self.cfg)); base = self.save()
        report = run(base, base, True); self.assertIsNone(report['results'][0]['exit']); self.assertEqual(report['status'], 'blocked')


if __name__ == '__main__':
    unittest.main()
