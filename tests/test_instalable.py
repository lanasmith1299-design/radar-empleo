import importlib.util
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
import zipfile

ROOT=Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location('instalable',ROOT/'tools/preparar_instalable.py')
package=importlib.util.module_from_spec(spec);spec.loader.exec_module(package)


class InstallableTests(unittest.TestCase):
    def test_package_contains_only_pro_assets_public_feed_and_launchers(self):
        feed={'actualizado':'synthetic','fuentes':{},'secretos':'PRIVATE_TOKEN','vacantes':[{'id':'synthetic','puesto':'Billing','contenido':'PRIVATE_CV','perfiles':{'luz':{'estado':'cumple','cvs':'PRIVATE_PROFILE'}}}]}
        with tempfile.TemporaryDirectory() as directory, patch.object(package,'ROOT',ROOT),patch.object(package,'read_catalog',return_value=feed):
            # Output remains inside an isolated test root, with real code assets symlinked by patches.
            destination=ROOT/'test-results'/('unit-package-'+Path(directory).name)
            result=package.build(destination)
            try:
                with zipfile.ZipFile(result['archivo']) as archive:
                    names=archive.namelist()
                    self.assertIn('Radar-Pro/docs/manifest.webmanifest',names)
                    self.assertIn('Radar-Pro/docs/sw.js',names)
                    self.assertIn('Radar-Pro/Iniciar Radar.cmd',names)
                    self.assertNotIn('Radar-Pro/docs/data/boveda.json',names)
                    data=archive.read('Radar-Pro/docs/data/vacantes.json').decode('utf8')
                    self.assertNotIn('PRIVATE',data)
                    self.assertEqual(json.loads(data)['vacantes'][0]['perfiles'],{'luz':{'estado':'cumple'}})
                self.assertEqual(result['cv_incluidos'],0)
                with self.assertRaises(ValueError):package.build(destination)
            finally:
                # Every generated path is verified within this test's dedicated output.
                import shutil
                if destination.resolve().is_relative_to((ROOT/'test-results').resolve()) and destination.name.startswith('unit-package-'):
                    shutil.rmtree(destination)

    def test_output_cannot_overwrite_workspace_or_production(self):
        for path in [ROOT,ROOT/'docs',ROOT/'test-results',ROOT.parent/'installer']:
            with self.assertRaises(ValueError):package.build(path)
