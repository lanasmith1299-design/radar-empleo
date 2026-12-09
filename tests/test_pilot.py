import importlib.util
import json
import re
import tempfile
import unittest
from pathlib import Path

spec = importlib.util.spec_from_file_location('pilot', Path(__file__).resolve().parents[1] / 'tools/preparar_piloto.py')
pilot = importlib.util.module_from_spec(spec)
spec.loader.exec_module(pilot)


class PilotTests(unittest.TestCase):
    def test_only_synthetic_whitelisted_files(self):
        with tempfile.TemporaryDirectory() as root:
            output = pilot.build(Path(root) / 'dist')
            files = {str(p.relative_to(output)).replace('\\', '/') for p in output.rglob('*') if p.is_file()}
            self.assertEqual(files, {'index.html', 'pilot-data.js', 'data/vacantes.json', 'robots.txt', *pilot.ASSETS})
            content = '\n'.join(p.read_text(encoding='utf-8') for p in output.rglob('*') if p.is_file())
            original = (pilot.ROOT / 'docs/index.html').read_text(encoding='utf-8')
            private_labels = re.findall(r"\{id:'[^']+',nombre:'([^']+)'\}", re.search(r'const PERFILES=([^;]+);', original)[1])
            for private in private_labels:
                self.assertNotIn(private, content)
            self.assertNotIn("fetch('data/boveda.json", content)
            self.assertIn("connect-src 'self'", content)
            self.assertIn('CV FICTICIO DE PRUEBA', content)
            data = json.loads((output / 'data/vacantes.json').read_text(encoding='utf-8'))
            self.assertTrue(data['simulacion'])
            self.assertEqual(len(data['vacantes']), 6)
            self.assertTrue(all(j['url'].startswith('https://example.invalid/') for j in data['vacantes']))
            with self.assertRaises(ValueError):
                pilot.build(output)

    def test_template_changes_fail_closed(self):
        with self.assertRaises(ValueError):
            pilot.once('ambiguous ambiguous', 'ambiguous', 'replacement')

    def test_protected_preview_uses_anonymous_fixtures_and_loads_protection(self):
        with tempfile.TemporaryDirectory() as root:
            output=pilot.build(Path(root)/'protected', protegido=True)
            html=(output/'index.html').read_text(encoding='utf-8')
            self.assertTrue((output/'pro-storage.js').is_file())
            self.assertTrue((output/'pro-privacy.js').is_file())
            self.assertIn('RadarProPrivacy.install()',html)
            self.assertNotIn("localStorage.setItem(LS_KEY,JSON.stringify(STORE))",html)
            script=(output/'pilot-data.js').read_text(encoding='utf-8')
            data=json.loads(script.removeprefix('window.RADAR_PILOT=').strip().removesuffix(';'))
            self.assertNotIn('pilot',data['store'])
            self.assertEqual(set(data['store']['perfiles']),{'perfil_a','perfil_b'})


if __name__ == '__main__':
    unittest.main()
