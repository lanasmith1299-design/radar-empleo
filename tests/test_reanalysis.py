import copy
import importlib
import json
from pathlib import Path
import sys
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'buscador'))
archive = importlib.import_module('reanalizar_catalogo')
search = importlib.import_module('buscar')
BODY = 'No upfront costs. Fully remote from Dominican Republic. No experience required. Work by email and tickets. USD 20/hour. Guaranteed 40 hours per week. ' + 'Maintain accurate records in Excel. ' * 20


class ReanalysisTests(unittest.TestCase):
    def setUp(self):
        self.config = json.loads(Path(search.CONFIG).read_text(encoding='utf8'))

    def test_all_old_rows_receive_both_profiles_without_refreshing_original_evidence(self):
        job = {'id': 'synthetic', 'puesto': 'Billing Specialist', 'empresa': 'Synthetic',
               'fuente': 'Synthetic', 'url': 'https://example.invalid', 'ubicacion': 'Dominican Republic',
               'descripcion': BODY, 'descripcion_completa': True, 'pago_texto': 'USD 20/hour',
               'publicada': '2000-01-01', 'vista_primera_vez': '2000-01-01T00:00:00Z',
               'revision': {'status': 'unknown', 'checked_at': '2000-01-02T00:00:00Z'},
               'perfiles': {'luz': {'estado': 'revisar'}}}
        old = {'actualizado': 'old', 'fuentes': {}, 'vacantes': [job]}
        recent = {'actualizado': 'recent', 'fuentes': {}, 'vacantes': [dict(job, vista_primera_vez='2026-12-09T00:00:00Z')]}
        before = copy.deepcopy(old)
        with patch.object(search.urllib.request, 'urlopen', side_effect=AssertionError('No network')):
            result = archive.reanalyze([old, recent], self.config)
        item = result['vacantes'][0]
        self.assertEqual(set(item['perfiles']), {'luz', 'cristian'})
        self.assertTrue(all(e['estado'] == 'cumple' for e in item['perfiles'].values()))
        self.assertEqual(item['revision'], job['revision'])
        self.assertEqual(item['vista_primera_vez'], job['vista_primera_vez'])
        self.assertEqual(result['reanalisis']['peticiones_red'], 0)
        self.assertEqual(old, before)

    def test_closed_originals_and_definitive_incompatibilities_do_not_become_candidates(self):
        raw = {'puesto': 'Billing Specialist', 'ubicacion': 'Dominican Republic', 'descripcion_txt': BODY,
               'descripcion_completa': True, 'pago_min_hora': 20, 'pago_max_hora': 20, 'pago_origen': 'texto'}
        for patch_data in [{}, {'puesto': 'Software Engineer'}, {'ubicacion': 'Philippines'}, {'descripcion_txt': BODY + ' Answering phones required.'}]:
            for profile in self.config['perfiles'].values():
                item = dict(raw, **patch_data)
                self.assertEqual(archive.evaluate(item, profile, self.config['comunes'])['estado'], search.evaluar(item, profile, self.config['comunes'])['estado'])
        job = dict(raw, id='closed', descripcion=BODY, revision={'status': 'closed'}, pago_texto='USD 20/hour')
        result = archive.reanalyze([{'actualizado': 'now', 'fuentes': {}, 'vacantes': [job]}], self.config)
        self.assertTrue(all(e['estado'] == 'excluida' for e in result['vacantes'][0]['perfiles'].values()))

    def test_private_backups_and_vaults_are_never_accepted_as_public_catalogs(self):
        for path in [archive.ROOT / 'docs/data/boveda.json', archive.ROOT / 'backups/vacantes.json', archive.ROOT / 'test-results/respaldo-radar.json']:
            with self.assertRaises(ValueError):
                archive.read_catalog(path)
