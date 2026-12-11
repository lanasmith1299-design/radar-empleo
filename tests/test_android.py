import hashlib
import importlib.util
import json
from pathlib import Path
import sys
import tempfile
import unittest

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'tools'))
spec=importlib.util.spec_from_file_location('android_preview',ROOT/'tools/preparar_android.py')
android=importlib.util.module_from_spec(spec);spec.loader.exec_module(android)


class AndroidCatalogTests(unittest.TestCase):
    def test_static_parts_keep_every_original_job_date_and_integrity(self):
        feed={'actualizado':'original-date','fuentes':{},'vacantes':[{'id':str(i),'descripcion':'SYNTHETIC '*5} for i in range(11)]}
        with tempfile.TemporaryDirectory() as directory:
            destination=Path(directory);count=android.split_catalog(feed,destination,limit=220)
            self.assertGreater(count,1)
            index=json.loads((destination/'vacantes.json').read_text(encoding='utf8'));jobs=[]
            for part in index['partes']:
                body=(destination/part['archivo']).read_bytes()
                self.assertLessEqual(len(body),220)
                self.assertEqual(hashlib.sha256(body).hexdigest(),part['sha256'])
                jobs.extend(json.loads(body)['vacantes'])
            self.assertEqual(jobs,feed['vacantes']);self.assertEqual(index['actualizado'],'original-date');self.assertEqual(index['total'],len(jobs))

    def test_preparation_cannot_overwrite_existing_app_or_synced_sources(self):
        for target in [ROOT,ROOT/'docs',ROOT.parent/'sources',ROOT.parent/'radar-pro-android-existing'/'nested']:
            with self.assertRaises(ValueError):android.prepare(target,'unused','unused')
