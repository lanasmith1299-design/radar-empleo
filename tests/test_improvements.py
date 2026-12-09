import copy
import importlib
import json
from pathlib import Path
import sys
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]/'buscador'))
verification = importlib.import_module('verification')
equipment = importlib.import_module('equipment')
extra = importlib.import_module('extra_sources')
search = importlib.import_module('buscar')


class ImprovementsTests(unittest.TestCase):
    def test_zero_upfront_costs_negation_and_contradictions(self):
        for text in ['No upfront costs. BYOD.', 'All equipment provided at no cost.', 'Use your existing computer. No initial fees.']:
            self.assertEqual(equipment.equipment_policy(text)['status'], 'confirmed', text)
        for text in ['Candidates must pay for the background check.', 'Purchase equipment and receive reimbursement.', 'We will send you a check to purchase equipment.', 'Refundable security deposit for equipment.', 'No training fee. Candidates must pay shipping costs.']:
            self.assertEqual(equipment.equipment_policy(text)['status'], 'blocked', text)
        for text in ['No registration fee.', 'Company-provided equipment.', 'BYOD', 'Equipment policy not published']:
            self.assertNotEqual(equipment.equipment_policy(text)['status'], 'blocked', text)
        self.assertEqual(equipment.equipment_policy('BYOD')['status'], 'unknown')

    def test_closed_form_other_role_and_talent_pool_are_not_open_positions(self):
        for message in ['AI Chat Generalist is no longer accepting applications.', 'Applications are closed.', 'Position has been filled.', 'Job posting expired.']:
            result, _ = verification.inspect_page('<h1>AI Chat Generalist</h1><p>'+message+'</p><form>Generalist Expert Talent Network</form>', 'AI Chat Generalist')
            self.assertEqual(result['status'], 'closed', message)
        self.assertEqual(verification.inspect_page('<h1>Join our Talent Network</h1><form>Apply</form>', 'AI Chat Generalist')[0]['application_status'], 'talent_pool')
        self.assertEqual(verification.inspect_page('<h1>Another position</h1><form>Apply</form>', 'AI Chat Generalist')[0]['status'], 'unknown')
        node = {'@type':'JobPosting','title':'AI Chat Generalist','description':'Same role'}
        page = '<script type="application/ld+json">'+json.dumps(node)+'</script>'
        self.assertEqual(verification.inspect_page(page, node['title'])[0]['application_status'], 'unconfirmed')
        self.assertEqual(verification.inspect_page(page+'<button>Apply now</button>', node['title'])[0]['application_status'], 'accepting')

    def test_mercor_public_listing_requires_identity_active_state_and_published_url(self):
        verification.clear_originals()
        from test_sources import fixtures, fetcher
        config = json.loads((Path(search.RAIZ)/'config/fuentes.json').read_text(encoding='utf8'))
        source = next(s for s in config['fuentes'] if s['nombre']=='Mercor')
        data = fixtures()
        with patch.object(verification.urllib.request, 'build_opener', side_effect=AssertionError('No extra requests')):
            items = extra.build_sources(fetcher(data), Path(search.RAIZ)/'config/fuentes.json')['Mercor']()
            result, posting = verification.verify(items[0])
        self.assertEqual(result['method'], 'employer_public_listing')
        self.assertEqual(result['application_status'], 'listed')
        self.assertEqual(items[0]['url'], 'https://work.mercor.com/jobs/list_synthetic/billing-specialist')
        self.assertFalse(verification.has_original(dict(items[0], puesto='Different job')))
        # Disabling applications wins even if a form or old matching title remains.
        data[source['fixture']] = data[source['fixture']].replace('"disableApplications": false', '"disableApplications": true')
        self.assertEqual(extra.build_sources(fetcher(data), Path(search.RAIZ)/'config/fuentes.json')['Mercor'](), [])
        self.assertFalse(verification.has_original(items[0]))

    def test_mercor_evergreen_unlinked_and_restricted_records_are_not_recommended(self):
        from test_sources import fixtures, fetcher
        config_path = Path(search.RAIZ)/'config/fuentes.json'
        source = next(s for s in json.loads(config_path.read_text(encoding='utf8'))['fuentes'] if s['nombre']=='Mercor')
        data = fixtures()
        data[source['fixture']] = data[source['fixture']].replace('"listingType": "standard"', '"listingType": "evergreen"')
        pool = extra.build_sources(fetcher(data), config_path)['Mercor']()[0]
        self.assertEqual(pool['tipo_oportunidad'], 'talent_pool')
        self.assertFalse(verification.has_original(pool))
        data[source['fixture']] = data[source['fixture']].replace('https://work.mercor.com/jobs/list_synthetic/billing-specialist', 'https://untrusted.invalid/jobs/list_synthetic/billing-specialist')
        self.assertEqual(extra.build_sources(fetcher(data), config_path)['Mercor'](), [])

    def test_negative_fee_statements_are_not_charges_but_contradictory_costs_are(self):
        for text in ['We do not charge training fees.', 'Registration fees are waived.', 'We never require applicants to purchase equipment.']:
            self.assertNotEqual(equipment.equipment_policy(text)['status'], 'blocked', text)
        for text in ['We never charge training fees, but you must pay shipping costs.', 'You are responsible for shipping and customs.']:
            self.assertEqual(equipment.equipment_policy(text)['status'], 'blocked', text)

    def test_unknown_employer_payment_does_not_reuse_old_aggregator_salary_or_country(self):
        job={'puesto':'Billing Specialist','ubicacion':'Dominican Republic','pago_min_hora':30,'pago_max_hora':30,'pago_texto':'USD 30/hour'}
        revision={}
        search.aplicar_original(job, {'description':'Fully remote. BYOD.', 'applicantLocationRequirements':{'name':'United States'}}, revision)
        self.assertEqual(job['ubicacion'], 'United States')
        self.assertIsNone(job['pago_max_hora'])
        self.assertEqual(revision['location_source'], 'original')

    def test_tracking_parameters_removed_without_guessing_referral_free_access(self):
        self.assertEqual(verification.clean_url('https://work.mercor.com/jobs/id/role?utm_source=api&ref=required&jobId=123'), 'https://work.mercor.com/jobs/id/role?ref=required&jobId=123')
