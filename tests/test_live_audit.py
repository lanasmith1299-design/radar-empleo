import contextlib
import importlib
import io
import json
import os
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'buscador'))
audit = importlib.import_module('prueba_real')


class LiveAuditTests(unittest.TestCase):
    def test_refuses_production_and_existing_directories(self):
        for target in (audit.ROOT / 'docs/data', audit.ROOT / 'test-results', audit.ROOT / 'private'):
            with self.assertRaises(ValueError):
                audit.output_directory(target)

    def test_unknown_source_fails_before_any_network(self):
        with patch.object(audit.buscar.urllib.request, 'urlopen', side_effect=AssertionError('No network')):
            with self.assertRaises(ValueError):
                audit.buscar.main(fuentes_seleccionadas=['Unknown'])

    def test_isolated_output_and_notifications_even_if_environment_enabled(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            protected = root / 'protected.json'
            protected.write_text('{"record":"keep"}', encoding='utf8')
            def fake_main(fuentes_seleccionadas):
                self.assertEqual(fuentes_seleccionadas, ['Jobicy'])
                self.assertEqual(os.environ['RADAR_SIN_AVISOS'], '1')
                audit.buscar.avisar('secret-topic', 'test', 'test', '')
                Path(audit.buscar.SALIDA).write_text(json.dumps({'actualizado': 'test', 'fuentes': {}, 'vacantes': []}), encoding='utf8')
            with patch.object(audit, 'ROOT', root), patch.object(audit, 'PROTECTED', [protected]), \
                 patch.object(audit.buscar, 'main', side_effect=fake_main), \
                 patch.object(audit.buscar.urllib.request, 'urlopen', side_effect=AssertionError('No network')), \
                 patch.dict(os.environ, {'NTFY_TEST': 'must-not-send'}), contextlib.redirect_stdout(io.StringIO()):
                result = audit.run(root / 'test-results/live', ['Jobicy'])
                self.assertTrue(result['datos_produccion_intactos'])
                self.assertEqual(result['notificaciones_enviadas'], 0)
                self.assertEqual(result['llamadas_notificacion_bloqueadas'], 1)
                self.assertEqual(protected.read_text(), '{"record":"keep"}')

    def test_missing_original_country_never_becomes_matching_candidate(self):
        base = {'perfiles': {'demo': {'estado': 'cumple'}}, 'revision': {'status': 'accessible'},
                'descripcion_completa': True, 'intelligence': {'geography': {'status': 'eligible'}}}
        data = {'actualizado': 'test', 'fuentes': {}, 'vacantes': [base]}
        self.assertEqual(audit.summarize(data)['perfiles']['perfil_1']['candidatas_para_matching_local'], 0)
        base['revision'].update(location_source='original', remote_source='original')
        self.assertEqual(audit.summarize(data)['perfiles']['perfil_1']['candidatas_para_matching_local'], 1)


if __name__ == '__main__':
    unittest.main()
