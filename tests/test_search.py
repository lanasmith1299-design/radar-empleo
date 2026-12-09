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
search = importlib.import_module('buscar')
intel = importlib.import_module('intelligence')


class IntelligenceTests(unittest.TestCase):
    def test_community_verifies_senior_jobs_without_using_pro_rules(self):
        description = 'Fully remote. No experience required. ' + 'Coordinate daily operations and maintain accurate records. ' * 20
        posting = {'title': 'Senior Operations Manager', 'description': description, 'jobLocationType': 'TELECOMMUTE', 'applicantLocationRequirements': [{'name': 'United States'}, {'name': 'Dominican Republic'}], 'baseSalary': {'currency': 'USD', 'value': {'unitText': 'HOUR', 'minValue': 25, 'maxValue': 30}}}
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            fixture = {'jobs': [{'id': 2, 'url': 'https://example.invalid/senior', 'title': 'Senior Operations Manager', 'company_name': 'Synthetic Senior', 'candidate_required_location': 'Worldwide', 'description': description}]}
            (root / 'remotive-cs.json').write_text(json.dumps(fixture), encoding='utf8')
            revision = {'status': 'accessible', 'checked_at': search.AHORA.isoformat(), 'url': 'https://jobs.lever.co/synthetic/senior'}
            with patch.object(search, 'fuentes_extra', return_value={}), patch.object(search, 'FIXTURES', directory), patch.object(search, 'SALIDA', str(root / 'output.json')), patch.object(search, 'verify', return_value=(revision, posting)) as checker, patch.dict(os.environ, {'RADAR_SIN_AVISOS': '1'}), contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(io.StringIO()):
                self.assertEqual(search.main(), 0)
                self.assertEqual(checker.call_count, 1)
            result = json.loads((root / 'output.json').read_text(encoding='utf8'))
            self.assertTrue(all(evaluation['estado'] == 'excluida' for evaluation in result['vacantes'][0]['perfiles'].values()))
            community_feed = json.loads((root / 'comunidad.json').read_text(encoding='utf8'))
            self.assertEqual(len(community_feed['vacantes']), 1)
            self.assertNotIn('perfiles', community_feed['vacantes'][0])

    def test_country_territory_and_unknown(self):
        cases = [('United States', '', 'DO', 'ineligible'),
                 ('Puerto Rico', '', 'US', 'ineligible'),
                 ('Puerto Rico', '', 'PR', 'eligible'),
                 ('Dominican Republic', '', 'DO', 'eligible'),
                 ('LATAM', '', 'DO', 'review'),
                 ('Caribbean', '', 'DO', 'review'),
                 ('Worldwide (excluding United States)', '', 'DO', 'review'),
                 ('Remote - California only', '', 'DO', 'ineligible'),
                 ('Worldwide', 'Must be based in United States', 'DO', 'ineligible'),
                 ('Dominican Republic', 'Except Dominican Republic', 'DO', 'ineligible'),
                 ('', '', 'DO', 'unknown')]
        for name, code in [('Philippines', 'PH'), ('Filipinas', 'PH'),
                           ('South Africa', 'ZA'), ('Sudáfrica', 'ZA'), ('Sri Lanka', 'LK')]:
            cases.extend([(name, '', 'DO', 'ineligible'),
                          ('Worldwide', 'Must be based in ' + name, 'DO', 'ineligible'),
                          (name, '', code, 'eligible'),
                          ('Dominican Republic, ' + name, '', 'DO', 'eligible')])
        for location, description, country, expected in cases:
            with self.subTest(location=location, country=country):
                self.assertEqual(intel.geography(location, description, country)['status'], expected)

    def test_experience_and_payment(self):
        self.assertEqual(intel.experience('No experience required')['level'], 'none')
        self.assertEqual(intel.experience('Experience optional')['level'], 'optional')
        self.assertEqual(intel.experience('3-5 years of experience required')['level'], '3to5')
        self.assertEqual(intel.experience('3–5 years of experience required')['min'], 3)
        self.assertEqual(intel.experience('6+ years experience')['level'], '6plus')
        self.assertEqual(intel.experience('Junior')['level'], 'unknown')
        self.assertAlmostEqual(search._a_hora(12000, 'annual'), 12000 / 2080)
        self.assertEqual(search.pago_desde_texto('USD 17-21/hour'), (17.0, 21.0))

    def test_offline_search_all_sources_and_history(self):
        description = 'No prior experience required. Excel data entry and billing. Work by email and tickets. ' + 'Maintain documents accurately and process records with attention to detail. ' * 12
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            fixtures = {
                'remotive-cs.json': {'jobs': [{'id': 1, 'url': 'https://example.invalid/remotive', 'title': 'Billing Specialist', 'company_name': 'Synthetic Remotive', 'candidate_required_location': 'Dominican Republic', 'salary': 'USD 20/hour', 'description': description}]},
                'himalayas-0.json': {'jobs': [{'guid': 'https://example.invalid/himalayas', 'title': 'Order Entry Clerk', 'companyName': 'Synthetic Himalayas', 'locationRestrictions': ['Dominican Republic'], 'minSalary': 20, 'maxSalary': 25, 'currency': 'USD', 'salaryPeriod': 'hour', 'description': description}]},
                'jobicy-supporting.json': {'jobs': [{'url': 'https://example.invalid/jobicy', 'jobTitle': 'Insurance Verification Specialist', 'companyName': 'Synthetic Jobicy', 'jobGeo': 'Dominican Republic', 'salaryCurrency': 'USD', 'salaryPeriod': 'hour', 'salaryMin': 20, 'salaryMax': 25, 'jobDescription': description}]},
                'remoteok.json': [{'url': 'https://example.invalid/remoteok', 'position': 'Payroll Specialist', 'company': 'Synthetic RemoteOK', 'location': 'Worldwide', 'salary_min': 48000, 'salary_max': 50000, 'description': description}],
                'workingnomads.json': [{'url': 'https://example.invalid/nomads', 'title': 'Accounts Receivable Specialist', 'company_name': 'Synthetic Nomads', 'location': 'Dominican Republic', 'category_name': 'operations', 'description': description}],
                'ashby-scale-army-careers.json': {'jobs': [{'jobUrl': 'https://example.invalid/ashby', 'title': 'Claims Processing Specialist', 'descriptionPlain': description, 'location': 'Dominican Republic', 'compensation': {}}]},
            }
            for filename, data in fixtures.items():
                (root / filename).write_text(json.dumps(data), encoding='utf8')
            for filename, company in [('wwr-cs.xml', 'Synthetic WWR'), ('sagan-1.xml', 'Synthetic Sagan')]:
                (root / filename).write_text('<rss><channel><item><title>' + company + ': Data Entry Specialist</title><link>https://example.invalid/' + filename + '</link><region>Dominican Republic</region><description>' + description + '</description></item></channel></rss>', encoding='utf8')
            output = root / 'output.json'
            with patch.object(search, 'fuentes_extra', return_value={}), patch.object(search, 'FIXTURES', directory), patch.object(search, 'SALIDA', str(output)), patch.object(search.urllib.request, 'urlopen', side_effect=AssertionError('Network forbidden')), patch.dict(os.environ, {'RADAR_SIN_AVISOS': '1'}), contextlib.redirect_stdout(io.StringIO()):
                self.assertEqual(search.main(), 0)
                first = json.loads(output.read_text(encoding='utf8'))
                self.assertEqual(len(first['fuentes']), 8)
                self.assertTrue(all(source['ok'] for source in first['fuentes'].values()))
                self.assertEqual(len(first['vacantes']), 8)
                community_feed = json.loads((root / 'comunidad.json').read_text(encoding='utf8'))
                self.assertEqual(community_feed['schema_version'], 1)
                self.assertEqual(community_feed['vacantes'], [])
                self.assertTrue(all(set(job['perfiles']) == {'luz', 'cristian'} for job in first['vacantes']))
                self.assertTrue(all(job['intelligence']['version'] == 2 for job in first['vacantes']))
                for job in first['vacantes']:
                    for evaluation in job['perfiles'].values():
                        geo = next(rule for rule in evaluation['filtro'] if rule['regla'] == 'Acepta RD')
                        if job['ubicacion'] == 'Worldwide':
                            self.assertEqual(geo['resultado'], 'no se sabe')
                self.assertEqual(search.main(), 0)
                second = json.loads(output.read_text(encoding='utf8'))
                self.assertEqual({job['id'] for job in first['vacantes']}, {job['id'] for job in second['vacantes']})
                for filename in fixtures:
                    (root / filename).write_text('invalid JSON', encoding='utf8')
                with contextlib.redirect_stderr(io.StringIO()):
                    self.assertEqual(search.main(), 0)
                retained = json.loads(output.read_text(encoding='utf8'))
                self.assertEqual(len(retained['vacantes']), 8)
                self.assertTrue(any(not source['ok'] for source in retained['fuentes'].values()))


if __name__ == '__main__':
    unittest.main()
