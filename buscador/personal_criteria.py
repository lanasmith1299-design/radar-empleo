"""Criterios personales públicos; nunca utiliza CVs ni datos de postulaciones."""
import re
from intelligence import normalize

VERSION = 'personal-2026-12-15'


def published_usd_pay(description):
    """Conserva moneda y período expresos; no convierte un sueldo mensual en tarifa."""
    text = normalize(description)
    amount = r'(\d[\d,]*(?:\.\d+)?\s*k?)'
    span = amount + r'(?:\s*(?:-|to)\s*(?:\$\s*)?' + amount + r')?'
    period = r'(hour|hourly|month|monthly|year|yearly|annually|week|weekly)'
    match = re.search(r'(?:\busd|us\$)\s*\$?\s*' + span + r'\s*(?:per\s+|/|\()?\s*' + period, text)
    if not match:
        match = re.search(r'\$?\s*' + span + r'\s*usd\s*(?:per\s+|/|\()?\s*' + period, text)
    if not match:
        return ''
    return 'USD ' + match[1].strip() + ('-' + match[2].strip() if match[2] else '') + '/' + match[3]


def channel(job, profile):
    """Devuelve resultado/evidencia solo para la excepción administrativa autorizada."""
    if not profile.get('llamadas_administrativas_supervision'):
        return None
    title = normalize(job.get('puesto'))
    text = normalize(job.get('descripcion_txt') or job.get('descripcion'))
    leadership = bool(re.search(r'\b(?:supervisor|manager|director|head of|team lead|operations lead|support lead|jefe|gerente|supervisora)\b', title))
    if not leadership or re.search(r'\b(?:assistant to|assistant for|asistente de)\b', title):
        if re.search(r'\b(?:email|chat|tickets)[^.!?\n]{0,35}(?:and|or|,)\s+(?:the\s+)?phone\b', text):
            return 'no cumple', 'Atención de agente por email/chat y teléfono; el nuevo criterio solo permite llamadas administrativas en supervisión o superior'
        return None
    # El título de lead no permite ocultar una cola personal de atención telefónica.
    frontline = re.search(
        r'(?:work(?:ing)? actively|stay(?:s|ing)? active|remain(?:ing)? active).{0,100}(?:support |daily |multi.channel )?queue'
        r'|(?:answer(?:ing)?|handl(?:e|ing)|tak(?:e|ing)).{0,35}(?:incoming|inbound|customer|patient).{0,25}(?:calls|phone)'
        r'|\b\d+\s*(?:phone\s+)?calls\s*(?:per|a|each)\s*(?:day|hour)'
        r'|\b(?:cold.call(?:ing)?|sales calls|telemarketing|dialer)\b', text)
    if frontline:
        before = text[max(0, frontline.start()-30):frontline.start()]
        if not re.search(r'\b(?:no|without|not required to)\s*$', before):
            return 'no cumple', 'Exige atención telefónica de primera línea o ventas: ' + frontline.group(0)
    admin = re.search(
        r'(?:calls?|phone|meetings?).{0,65}(?:vendors?|suppliers?|brokers?|contractors?|internal|stakeholders?|technicians?|team)'
        r'|(?:vendors?|suppliers?|brokers?|contractors?|internal|stakeholders?|technicians?).{0,65}(?:calls?|phone|meetings?)'
        r'|(?:llamadas|reuniones).{0,60}(?:administrativas|proveedores|internas|equipo)', text)
    telephone = re.search(r'\b(?:phone|calls?|telephone|llamadas|telefonic[ao]s?)\b', text)
    if admin:
        return 'cumple', 'Llamadas administrativas de supervisión: ' + admin.group(0)
    if telephone:
        return 'no se sabe', 'Puesto de supervisión; falta distinguir gestión administrativa de atención personal de la cola telefónica'
    return None


def fixed_pay(job, minimum=1400):
    """No convierte OTE, comisiones ni una jornada supuesta en sueldo garantizado."""
    pay = normalize(job.get('pago_texto') or job.get('pago')).replace(' to ', '-')
    description = normalize(job.get('descripcion_txt') or job.get('descripcion'))
    if re.search(r'commission.only|solo comisiones|100% commission', pay + ' ' + description):
        return {'resultado': 'no cumple', 'detalle': 'Remuneración solo por comisiones; no acredita base fija'}
    if not re.search(r'\busd\b|us\$', pay) or re.search(r'\bote\b|on.target earnings', pay):
        return {'resultado': 'no se sabe', 'detalle': 'Falta base fija publicada y comparable en USD; no se usa OTE ni se presume la moneda de $'}
    amount = re.search(r'(?:\busd\s*|us\$\s*)(\d[\d,]*(?:\.\d+)?)\s*(k)?(?:\s*[-–]\s*(?:usd\s*|us\$\s*|\$\s*)?(\d[\d,]*(?:\.\d+)?)\s*(k)?)?', pay)
    if not amount:
        return {'resultado': 'no se sabe', 'detalle': 'Importe de base fija sin confirmar'}
    def number(value, k):
        value = value.replace(',', '.') if re.fullmatch(r'\d+,\d{1,2}', value) else value.replace(',', '')
        return float(value) * (1000 if k else 1)
    low = number(amount[1], amount[2])
    high = number(amount[3], amount[4] or amount[2]) if amount[3] else low
    if re.search(r'hour|hora|/h\b', pay):
        hours = re.search(r'(?:guaranteed|minimum|fixed|garantizadas|fijas)\s+(\d{1,2})\s*(?:hours|horas)\s*(?:per week|/week|weekly|semanales)', description)
        if not hours:
            return {'resultado': 'no se sabe', 'detalle': 'Tarifa por hora publicada; falta una cantidad de horas semanales garantizadas para confirmar US$1,400/mes'}
        factor = int(hours[1]) * 52 / 12
    elif re.search(r'\b(?:month|monthly|mensual|mes)\b|/mo\b', pay):
        factor = 1
    elif re.search(r'year|annual|anual|ano', pay):
        factor = 1 / 12
    elif re.search(r'biweekly|bi-weekly|every two weeks|quincenal', pay):
        factor = 26 / 12
    elif re.search(r'semimonthly|semi-monthly|twice (?:a )?month', pay):
        factor = 2
    elif re.search(r'week|semanal', pay):
        factor = 52 / 12
    else:
        return {'resultado': 'no se sabe', 'detalle': 'Periodicidad de la base fija sin confirmar'}
    low, high = low * factor, high * factor
    if high < minimum:
        status = 'no cumple'
    elif low < minimum or re.search(r'up to|hasta\b', pay):
        status = 'no se sabe'
    else:
        status = 'cumple'
    return {'resultado': status, 'detalle': 'Base publicada equivalente: USD %.2f-%.2f/mes; mínimo objetivo USD %s por persona. No incluye variable ni acredita sueldo neto.' % (low, high, minimum), 'mensual_min': low, 'mensual_max': high}
