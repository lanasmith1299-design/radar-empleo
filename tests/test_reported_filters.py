import copy
import importlib
import json
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'buscador'))
search=importlib.import_module('buscar')
BODY='English and Spanish. Fully remote from Dominican Republic. Email and tickets. '+ 'Maintain accurate records and process documents with attention to detail. '*14


class ReportedFilterTests(unittest.TestCase):
    def setUp(self):
        self.config=json.loads(Path(search.CONFIG).read_text(encoding='utf8'))

    def voice(self,text):
        job={'puesto':'Back Office Assistant','descripcion_txt':BODY+' '+text,'descripcion_completa':True,'ubicacion':'Dominican Republic','pago_min_hora':20,'pago_max_hora':25,'pago_origen':'estructurado'}
        return [next(rule for rule in search.evaluar(job,profile,self.config['comunes'])['filtro'] if rule['regla']=='Sin llamadas') for profile in self.config['perfiles'].values()]

    def test_explicit_phone_duties_exclude_both_profiles(self):
        for text in ['Answering phones and emails.','Answer the phones and update records.','Handling phones is part of daily responsibilities.','Atender llamadas y actualizar documentos.']:
            with self.subTest(text=text):
                self.assertTrue(all(rule['resultado']=='no cumple' for rule in self.voice(text)))

    def test_unrelated_no_phone_statement_never_hides_required_phone_duties(self):
        for text in ['No phone support in the billing team. Answering phones is required in this role.', 'No cold calling; answer phones and emails.']:
            with self.subTest(text=text):
                self.assertTrue(all(rule['resultado']=='no cumple' for rule in self.voice(text)))

    def test_negated_phone_duties_and_equipment_are_not_required_calls(self):
        for text in ['No need to answer phones.','You are not required to answer phones.','Without answering phones.','Answering phones is not required.','Sin atender llamadas.','No tendrás que atender llamadas.','Reliable laptop, headphones and internet required.']:
            with self.subTest(text=text):
                self.assertTrue(all(rule['resultado']=='cumple' for rule in self.voice(text)))

    def test_decimal_comma_k_and_thousands_do_not_inflate_hourly_conversion(self):
        cases={'$35,3k- $52k':(17.0,25.0),'USD 35.3k - 52k per year':(17.0,25.0),'USD 35,300 - 52,000 per year':(17.0,25.0),'USD 15,50/hour':(15.5,15.5),'USD 15-20/hour':(15.0,20.0),'$2,000/month':(11.5,11.5),'USD 1,250.50/month':(7.2,7.2)}
        for text,expected in cases.items():
            with self.subTest(text=text):
                self.assertEqual(search.pago_desde_texto(text),expected)

    def test_oral_requirements_are_not_certified_no_voice_from_written_keywords(self):
        for text in ['Strong written and verbal English communication.',
                     'Excellent verbal and written communication skills.',
                     'Strong spoken English.', 'Schedule calls, meetings, and transaction follow-ups.',
                     'Scheduling client calls and maintaining documents.',
                     'Excelente comunicación escrita y verbal.', 'Coordinar llamadas con clientes.']:
            with self.subTest(text=text):
                self.assertTrue(all(rule['resultado']=='no se sabe' for rule in self.voice(text)))

    def test_scheduling_is_not_assumed_to_mean_attending_calls_or_interviews(self):
        for text in ['Schedule internal meetings and keep records.',
                     'Application process: video interview, then offer and onboarding.',
                     'No verbal communication required.', 'Verbal communication is not required.',
                     'Sin comunicación oral.']:
            with self.subTest(text=text):
                self.assertTrue(all(rule['resultado']=='cumple' for rule in self.voice(text)))

    def test_reported_case_is_excluded_even_with_legacy_inflated_salary(self):
        # Regresión fija: no depende de que una búsqueda futura conserve la oferta antigua.
        job={'id':'coalition-technologies-remote-office-assistant','puesto':'Remote Office Assistant','descripcion':BODY+' Your duties include: Answering phones and emails.','pago_texto':'$35,3k- $52k','pago_min_hora':25.0,'pago_max_hora':169.7,'pago_origen':'texto','ubicacion':'Worldwide'}
        before=copy.deepcopy(job)
        value=dict(copy.deepcopy(job),descripcion_txt=search.limpiar_html(job['descripcion']),descripcion_completa=True)
        self.assertIn('Answering phones',job['descripcion'])
        for profile in self.config['perfiles'].values():
            evaluation=search.evaluar(value,profile,self.config['comunes'])
            self.assertEqual(evaluation['estado'],'excluida')
            self.assertEqual(next(rule['resultado'] for rule in evaluation['filtro'] if rule['regla']=='Sin llamadas'),'no cumple')
        self.assertEqual(search.pago_desde_texto(job['pago_texto']),(17.0,25.0))
        self.assertEqual(job,before)
