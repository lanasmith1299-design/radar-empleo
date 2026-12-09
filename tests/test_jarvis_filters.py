import json
import sys
from pathlib import Path
import unittest
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'buscador'))
import buscar

class FilterRegressionTests(unittest.TestCase):
    def test_salary(self):
        for text, expected in [
            ('$35,3k- $52k', (17.0, 25.0)),
            ('$35,300-$52,000 annually', (17.0, 25.0)),
            ('$35-52k yearly', (16.8,25.0)),
            ('$15–25/hour', (15.0,25.0)),
            ('$2,000/month', (11.5,11.5)),
        ]:
            with self.subTest(text=text):
                self.assertEqual(buscar.pago_desde_texto(text), expected)

    def test_equipment(self):
        for text, state in [
            ('BYOD', 'cumple'),
            ('Company-issued laptop. Company will cover shipping.', 'cumple'),
            ('Equipment provided at no cost', 'cumple'),
            ('Employer covers 100% of equipment costs', 'cumple'),
            ('You must purchase equipment and receive reimbursement', 'no cumple'),
            ('We will send you a check to buy equipment', 'no cumple'),
            ('Company-issued laptop. You must pay for shipping.', 'no cumple'),
            ('Security deposit required', 'no cumple'),
            ('We provide an equipment stipend', 'no se sabe'),
            ('Remote and flexible', 'no se sabe'),
        ]:
            with self.subTest(text=text):
                self.assertEqual(buscar.evaluar_equipo(text)[0], state)

    def test_voice_and_equipment_independently(self):
        cfg=json.loads(Path(buscar.CONFIG).read_text())
        for desc, expected in [('Answering phones and emails.', 'no cumple'),
                               ('No phone calls. Email and tickets.', 'cumple'),
                               ('Non-voice. Answering phones and emails.', 'no cumple')]:
            with self.subTest(desc=desc):
                v={'puesto':'Data Entry Specialist','descripcion_txt':desc+' BYOD. '+('Maintain records accurately. '*40),'descripcion_completa':True,'ubicacion':'Dominican Republic','pago_min_hora':15,'pago_max_hora':20}
                for perfil in cfg['perfiles'].values():
                    rules=buscar.evaluar(v,perfil,cfg['comunes'])['filtro']
                    self.assertEqual(next(r['resultado'] for r in rules if r['regla']=='Sin llamadas'),expected)
                    self.assertEqual(next(r['resultado'] for r in rules if r['regla']=='Equipo / cero adelantos'),'cumple')
