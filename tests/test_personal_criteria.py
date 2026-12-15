import importlib
import json
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'buscador'))
criteria = importlib.import_module('personal_criteria')
search = importlib.import_module('buscar')
verification = importlib.import_module('verification')


class PersonalCriteriaTests(unittest.TestCase):
    def test_calls_require_supervision_and_administrative_evidence(self):
        policy = {'llamadas_administrativas_supervision': True}
        admin = {'puesto': 'Operations Supervisor', 'descripcion': 'Make calls to vendors and contractors. Supervise an operations team.'}
        self.assertEqual(criteria.channel(admin, policy)[0], 'cumple')
        self.assertIsNone(criteria.channel(dict(admin, puesto='Operations Coordinator'), policy))
        self.assertEqual(criteria.channel(dict(admin, descripcion='Work actively in the daily support queue across phone, chat and email.'), policy)[0], 'no cumple')
        self.assertEqual(criteria.channel(dict(admin, descripcion='Own phone support, callbacks and call metrics.'), policy)[0], 'no se sabe')
        self.assertEqual(criteria.channel({'puesto': 'Support Agent', 'descripcion': 'Support across email, chat, and phone.'}, policy)[0], 'no cumple')
        self.assertIsNone(criteria.channel(admin, {}))

    def test_base_pay_never_uses_ote_currency_guess_or_assumed_hours(self):
        self.assertEqual(criteria.published_usd_pay('Salary: $1,800 to $2,500 USD/month'), 'USD 1,800-2,500/month')
        self.assertEqual(criteria.published_usd_pay('USD 1,800-2,500 monthly'), 'USD 1,800-2,500/month')
        self.assertEqual(criteria.published_usd_pay('$2,000/month'), '')
        def outcome(pay, text=''):
            return criteria.fixed_pay({'pago_texto': pay, 'descripcion': text})
        self.assertEqual(outcome('USD 1800-2500/month')['resultado'], 'cumple')
        self.assertEqual(outcome('USD 3500/month')['resultado'], 'cumple')
        self.assertEqual(outcome('USD 1300/month')['resultado'], 'no cumple')
        self.assertEqual(outcome('USD 1200-2000/month')['resultado'], 'no se sabe')
        self.assertEqual(outcome('$2500/month')['resultado'], 'no se sabe')
        self.assertEqual(outcome('USD 2500/month OTE')['resultado'], 'no se sabe')
        self.assertAlmostEqual(outcome('USD 800 biweekly')['mensual_min'], 800*26/12)
        self.assertEqual(outcome('USD 800 semimonthly')['mensual_min'], 1600)
        self.assertEqual(outcome('USD 2000 monthly paid biweekly')['mensual_min'], 2000)
        self.assertEqual(outcome('USD 12/hour', 'Full-time')['resultado'], 'no se sabe')
        self.assertAlmostEqual(outcome('USD 12/hour', 'Guaranteed 40 hours per week')['mensual_min'], 2080)
        self.assertEqual(outcome('USD 2000/month', 'Commission only')['resultado'], 'no cumple')

    def test_new_profiles_allow_leadership_without_erasing_other_restrictions(self):
        config = json.loads(Path(search.CONFIG).read_text(encoding='utf8'))
        text = 'No upfront costs. Fully remote. No experience required. English and Spanish. Calls to vendors. Supervise the team. ' + 'Maintain operational records in Excel. ' * 20
        job = {'puesto': 'Operations Supervisor', 'empresa': 'Synthetic', 'descripcion_txt': text, 'descripcion_completa': True, 'ubicacion': 'LATAM', 'pago_texto': 'USD 2000/month', 'pago_min_hora': 12, 'pago_max_hora': 12}
        for profile in config['perfiles'].values():
            result = search.evaluar(job, profile, config['comunes'])
            self.assertEqual(result['estado'], 'cumple', result)
            blocked = search.evaluar(dict(job, ubicacion='United States'), profile, config['comunes'])
            self.assertEqual(blocked['estado'], 'excluida')
            agent = search.evaluar(dict(job, puesto='Support Team Lead', descripcion_txt=text + 'Work actively in the daily support queue.'), profile, config['comunes'])
            self.assertEqual(agent['estado'], 'excluida')

    def test_employer_html_requires_exact_title_description_and_same_job_apply_link(self):
        url = 'https://www.careers-page.com/synthetic/job/ABC'
        page = '<h1>CX Team Lead</h1><div class="redactor-styles">' + ('Coordinate records and coach teams. ' * 25) + '</div><a href="/synthetic/job/ABC/apply">Apply</a>'
        self.assertEqual(verification.inspect_page(page, 'CX Team Lead', url)[0]['status'], 'accessible')
        self.assertNotEqual(verification.inspect_page(page, 'Different Role', url)[0]['status'], 'accessible')
        self.assertNotEqual(verification.inspect_page(page.replace('ABC/apply', 'DEF/apply'), 'CX Team Lead', url)[0]['status'], 'accessible')
        self.assertNotEqual(verification.inspect_page(page.replace('href="/synthetic', 'href="https://example.invalid/synthetic'), 'CX Team Lead', url)[0]['status'], 'accessible')
        self.assertEqual(verification.inspect_page(page + ' This job is closed', 'CX Team Lead', url)[0]['status'], 'closed')
