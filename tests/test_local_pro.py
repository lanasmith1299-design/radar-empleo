import http.client
import importlib.util
import json
from pathlib import Path
import tempfile
import threading
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('local_pro', ROOT / 'tools/servir_pro.py')
pro = importlib.util.module_from_spec(spec)
spec.loader.exec_module(pro)


class LocalProTests(unittest.TestCase):
    def test_running_server_reads_new_public_catalog_without_changing_origin(self):
        class QuietHandler(pro.ProHandler):
            def log_message(self, *args):
                pass
        with tempfile.TemporaryDirectory() as directory, patch.object(pro, 'ROOT', Path(directory)):
            path = Path(directory) / 'test-results/run/vacantes.json'
            path.parent.mkdir(parents=True)
            def write(stamp):
                path.write_text(json.dumps({'actualizado': stamp, 'fuentes': {}, 'vacantes': []}), encoding='utf8')
            write('first')
            with pro.ThreadingHTTPServer(('127.0.0.1', 0), pro.partial(QuietHandler, vacancy_path=path)) as server:
                thread = threading.Thread(target=server.serve_forever, daemon=True)
                thread.start()
                try:
                    conn = http.client.HTTPConnection('127.0.0.1', server.server_port)
                    for stamp in ['first', 'second']:
                        write(stamp)
                        conn.request('GET', '/data/vacantes.json')
                        response = conn.getresponse()
                        self.assertEqual(response.status, 200)
                        self.assertEqual(json.loads(response.read())['actualizado'], stamp)
                    path.write_text('incomplete update', encoding='utf8')
                    conn.request('GET', '/data/vacantes.json')
                    response = conn.getresponse()
                    self.assertEqual(response.status, 503)
                    response.read()
                    conn.close()
                finally:
                    server.shutdown()
                    thread.join()

    def test_public_search_path_never_accepts_backup_or_vault(self):
        for path in [ROOT / 'docs/data/boveda.json', ROOT / 'backups/vacantes.json', ROOT / 'test-results/respaldo-radar.json']:
            with self.assertRaises(ValueError):
                pro.public_data(path)
        with tempfile.TemporaryDirectory() as directory, patch.object(pro, 'ROOT', Path(directory)):
            path = Path(directory) / 'test-results/run/vacantes.json'
            path.parent.mkdir(parents=True)
            path.write_text(json.dumps({'actualizado': 'synthetic', 'fuentes': {}, 'vacantes': [], 'extra': 'ignored'}), encoding='utf8')
            self.assertEqual(json.loads(pro.public_data(path)), {'actualizado': 'synthetic', 'fuentes': {}, 'vacantes': []})

    def test_overlay_preserves_first_seen_and_old_jobs_as_history(self):
        with tempfile.TemporaryDirectory() as directory, patch.object(pro, 'ROOT', Path(directory)):
            root = Path(directory)
            baseline = root / 'docs/data/vacantes.json'
            baseline.parent.mkdir(parents=True)
            baseline.write_text(json.dumps({'vacantes': [{'id': 'same', 'vista_primera_vez': '2026-01-01'}, {'id': 'older', 'puesto': 'Old public job'}]}), encoding='utf8')
            current = root / 'test-results/run/vacantes.json'
            current.parent.mkdir(parents=True)
            current.write_text(json.dumps({'actualizado': 'today', 'fuentes': {}, 'vacantes': [{'id': 'same', 'vista_primera_vez': '2026-12-09'}]}), encoding='utf8')
            before = baseline.read_bytes()
            result = json.loads(pro.public_data(current))
            self.assertEqual(result['vacantes'][0]['vista_primera_vez'], '2026-01-01')
            self.assertTrue(result['vacantes'][1]['solo_historial'])
            self.assertNotIn('ya_no_aparece', result['vacantes'][1])
            self.assertEqual(baseline.read_bytes(), before)

    def test_local_server_only_serves_assets_and_public_feed_without_writes(self):
        class QuietHandler(pro.ProHandler):
            def log_message(self, *args):
                pass
        handler = pro.partial(QuietHandler, vacancy_data=b'{"actualizado":"synthetic","fuentes":{},"vacantes":[]}')
        with pro.ThreadingHTTPServer(('127.0.0.1', 0), handler) as server:
            thread = threading.Thread(target=server.serve_forever, daemon=True)
            thread.start()
            try:
                conn = http.client.HTTPConnection('127.0.0.1', server.server_port)
                conn.request('GET', '/data/vacantes.json?t=1')
                response = conn.getresponse()
                self.assertEqual(response.status, 200)
                self.assertEqual(response.getheader('Cache-Control'), 'no-store')
                self.assertEqual(json.loads(response.read())['actualizado'], 'synthetic')
                for path in ['/data/boveda.json', '/test-results/', '/../config/perfiles.json', '/%2e%2e/private/', '/SEGURIDAD-PRO.md']:
                    conn.request('GET', path)
                    response = conn.getresponse()
                    self.assertEqual(response.status, 404, path)
                    response.read()
                conn.request('HEAD', '/cv-adaptation.js')
                response = conn.getresponse()
                self.assertEqual(response.status, 200)
                self.assertEqual(response.read(), b'')
                conn.request('POST', '/data/vacantes.json', body=b'PRIVATE SYNTHETIC')
                response = conn.getresponse()
                self.assertEqual(response.status, 501)
                response.read()
                conn.close()
            finally:
                server.shutdown()
                thread.join()
