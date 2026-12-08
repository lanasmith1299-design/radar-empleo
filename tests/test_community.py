import importlib
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'buscador'))
community = importlib.import_module('community')


class CommunityTests(unittest.TestCase):
    def test_candidate_does_not_inherit_individual_exclusions(self):
        job = {'puesto': 'Senior Operations Manager', 'ubicacion': 'Worldwide', 'descripcion': 'Fully remote operations leadership'}
        self.assertTrue(community.candidate(job, {}))
        self.assertFalse(community.candidate(dict(job, ubicacion='United States only'), {}))
        self.assertFalse(community.candidate(dict(job, descripcion='Pay a training fee'), {'pago_ilegal': ['pay a training fee']}))

    def test_original_evidence_is_explicit(self):
        revision = {}
        community.original_evidence({'descripcion_txt': 'Fully remote from anywhere in the world'}, {'jobLocationType': 'TELECOMMUTE'}, revision)
        self.assertEqual(revision['location_source'], 'original')
        self.assertEqual(revision['remote_source'], 'original')
        community.original_evidence({'descripcion_txt': 'Unclear work location'}, {}, revision)
        self.assertEqual(revision['location_source'], 'unconfirmed')
        self.assertEqual(revision['remote_source'], 'unconfirmed')

    def test_public_projection_excludes_every_personal_field(self):
        revision = {'status': 'accessible', 'location_source': 'original', 'remote_source': 'original'}
        record = {'id': 'synthetic', 'puesto': 'Manager', 'ubicacion': 'Worldwide', 'revision': revision, 'perfiles': {'luz': {'estado': 'excluida'}}, 'cv': 'PRIVATE-CV-SENTINEL', 'token': 'PRIVATE-TOKEN-SENTINEL', 'seguimiento': {'stage': 'interview'}}
        result = community.public_feed([record], 'synthetic-time')
        self.assertEqual(len(result['vacantes']), 1)
        self.assertEqual(set(result['vacantes'][0]), {'id', 'puesto', 'ubicacion', 'revision'})
        self.assertNotIn('PRIVATE', str(result))
        self.assertEqual(community.public_feed([dict(record, ya_no_aparece=True)], 'synthetic')['vacantes'], [])
        self.assertEqual(community.public_feed([dict(record, ubicacion='US')], 'synthetic')['vacantes'], [])
