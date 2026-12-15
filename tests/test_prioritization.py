import contextlib
import copy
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
search = importlib.import_module('buscar')
proof = importlib.import_module('verification')
extra = importlib.import_module('extra_sources')
BODY = 'No upfront costs. Fully remote. No experience required. English and Spanish. Email and tickets. USD 20/hour. Guaranteed 40 hours per week. '+ 'Maintain accurate records and process billing documents in Excel with attention to detail. '*12


def job(company, location='Dominican Republic', url=None):
    return {'fuente': 'Himalayas', 'puesto': 'Billing Specialist', 'empresa': company,
            'url': url or 'https://himalayas.app/companies/synthetic/jobs/'+company,
            'ubicacion': location, 'descripcion': BODY, 'descripcion_completa': True,
            'pago_min_hora': 20, 'pago_max_hora': 20, 'pago_texto': 'USD 20/hour'}


class PriorityTests(unittest.TestCase):
    def setUp(self):
        proof.clear_originals()
        self.config = json.loads(Path(search.CONFIG).read_text(encoding='utf8'))

    def test_promising_before_uncertain_without_losing_source_ties_or_records(self):
        raw = [job('uncertain', 'Not specified'), job('first'), job('second')]
        plan = search.planificar_revision(copy.deepcopy(raw), self.config['perfiles'], self.config['comunes'], 10)
        self.assertEqual([row[0]['empresa'] for row in plan], ['first', 'second', 'uncertain'])
        self.assertEqual(len(raw), len(plan))
        self.assertTrue(all(any(e['estado']=='cumple' for e in row[2].values()) for row in plan[:2]))

    def test_single_check_budget_goes_to_promising_and_application_link_is_preserved(self):
        source_link = 'https://himalayas.app/companies/synthetic/jobs/promising'
        original_link = 'https://jobs.lever.co/synthetic/promising'
        posting = {'title': 'Billing Specialist', 'description': BODY,
                   'jobLocationType': 'TELECOMMUTE', 'applicantLocationRequirements': {'name': 'Dominican Republic'},
                   'baseSalary': {'currency': 'USD', 'value': {'unitText': 'HOUR', 'minValue': 20, 'maxValue': 25}}}
        with tempfile.TemporaryDirectory() as directory, patch.object(search, 'fuente_himalayas', return_value=[job('uncertain', 'Not specified'), job('promising', url=source_link)]), \
             patch.object(search, 'SALIDA', str(Path(directory)/'vacantes.json')), \
             patch.object(search, 'FIXTURES', None), patch.object(search, 'avisar'), \
             patch.object(search, 'verify', return_value=({'status': 'accessible', 'url': original_link, 'network_requests': 1}, posting)) as checker, \
             patch.dict(os.environ, {'RADAR_MAX_COMPROBACIONES': '1', 'RADAR_MAX_COMUNIDAD': '0'}), contextlib.redirect_stdout(io.StringIO()):
            self.assertEqual(search.main(fuentes_seleccionadas=['Himalayas']), 0)
            self.assertEqual(checker.call_count, 1)
            self.assertEqual(checker.call_args.args[0]['empresa'], 'promising')
            data = json.loads(Path(search.SALIDA).read_text(encoding='utf8'))
        self.assertEqual(len(data['vacantes']), 2)
        result = next(row for row in data['vacantes'] if row['empresa']=='promising')
        self.assertEqual(result['url'], original_link)
        self.assertEqual(result['url_fuente'], source_link)
        self.assertEqual(result['url_original'], original_link)
        self.assertEqual(result['revision']['location_source'], 'original')

    def test_cached_originals_take_no_html_budget_and_precede_other_candidates(self):
        cached = job('cached', url='https://jobs.lever.co/synthetic/cached')
        proof.register_original(cached['url'], cached['puesto'], {'title': cached['puesto'], 'description': BODY},
                                'https://api.lever.co/v0/postings/synthetic?mode=json', 'Synthetic')
        raw = [job('first'), cached, job('direct', url='https://jobs.lever.co/synthetic/direct')]
        plan = search.planificar_revision(raw, self.config['perfiles'], self.config['comunes'], 10)
        self.assertEqual([row[0]['empresa'] for row in plan], ['cached', 'direct', 'first'])
        self.assertEqual(proof.verify(cached)[0]['network_requests'], 0)

    def test_scale_army_reuses_real_api_and_never_certifies_fallback_location(self):
        record = {'title': 'Billing Specialist', 'jobUrl': 'https://jobs.ashbyhq.com/synthetic/billing',
                  'descriptionPlain': BODY, 'isRemote': True, 'workplaceType': 'Remote', 'isListed': True,
                  'compensation': {'summaryComponents': [{'compensationType': 'Salary', 'currencyCode': 'USD', 'interval': '1 HOUR', 'minValue': 20, 'maxValue': 25}]}}
        with patch.object(search, 'pedir', return_value={'jobs': [record]}):
            jobs = search.fuente_scalearmy()
        self.assertEqual(len(jobs), 1)
        with patch.object(proof.urllib.request, 'build_opener', side_effect=AssertionError('No extra request')):
            result, posting = proof.verify(jobs[0])
        self.assertEqual(result['status'], 'accessible')
        self.assertNotIn('applicantLocationRequirements', posting)
        self.assertEqual(posting['baseSalary']['value']['minValue'], 20)
        for mode in ('Hybrid', 'OnSite'):
            with patch.object(search, 'pedir', return_value={'jobs': [dict(record, workplaceType=mode)]}):
                self.assertEqual(search.fuente_scalearmy(), [])

    def test_ashby_hybrid_is_not_remote_even_when_boolean_says_remote(self):
        record = {'title': 'Billing Specialist', 'jobUrl': 'https://jobs.ashbyhq.com/synthetic/billing',
                  'descriptionPlain': BODY, 'isRemote': True, 'workplaceType': 'Hybrid', 'location': 'Dominican Republic'}
        source = {'nombre': 'Synthetic', 'tablero': 'synthetic', 'fixture': 'synthetic.json'}
        with patch.object(extra, 'get_json', return_value={'jobs': [record]}):
            self.assertEqual(extra.ashby(source, None), [])
        record['workplaceType'] = ''
        record['descriptionPlain'] = 'Email and tickets. '+ 'Maintain accurate records and process billing documents in Excel. '*15
        with patch.object(extra, 'get_json', return_value={'jobs': [record]}):
            jobs = extra.ashby(source, None)
        result, posting = proof.verify(jobs[0])
        self.assertEqual(result['status'], 'accessible')
        self.assertNotIn('jobLocationType', posting)
