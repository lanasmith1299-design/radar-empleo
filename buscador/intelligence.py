import re
import unicodedata


def normalize(value):
    return unicodedata.normalize('NFKD', str(value or '').replace('–', '-').replace('—', '-')).encode('ascii', 'ignore').decode().lower()


COUNTRIES = {
    'DO': ['dominican republic', 'republica dominicana'],
    'US': ['united states', 'usa', 'u.s.', 'us'],
    'PR': ['puerto rico'], 'CA': ['canada'], 'MX': ['mexico'],
    'CO': ['colombia'], 'AR': ['argentina'], 'BR': ['brazil', 'brasil'],
    'CL': ['chile'], 'PE': ['peru'], 'BO': ['bolivia'], 'EC': ['ecuador'],
    'ES': ['spain', 'espana'], 'GB': ['united kingdom', 'uk'],
    'JM': ['jamaica'], 'CR': ['costa rica'], 'PA': ['panama'],
    'UY': ['uruguay'], 'GT': ['guatemala'], 'SV': ['el salvador'],
    'HN': ['honduras'], 'NI': ['nicaragua'], 'VE': ['venezuela'],
    'CU': ['cuba'], 'HT': ['haiti'], 'TT': ['trinidad and tobago'],
    'PH': ['philippines', 'filipinas'], 'ZA': ['south africa', 'sudafrica'],
    'LK': ['sri lanka'],
}
CATEGORIES = {
    'orders': ['order entry', 'order processing', 'order management'],
    'insurance': ['insurance verification'], 'payroll': ['payroll', 'nomina'],
    'billing': ['billing', 'invoicing', 'facturacion'],
    'accounts': ['accounts payable', 'accounts receivable'],
    'verification': ['data verification', 'data validation'],
    'claims': ['claims processing', 'claims'],
    'records': ['records management', 'medical records', 'document indexing'],
    'transactions': ['transaction processing', 'payment processing'],
    'support': ['customer support', 'customer service', 'chat support'],
    'administration': ['administrative', 'virtual assistant', 'back office', 'data entry'],
}
SEARCHES = ['order entry', 'insurance verification', 'payroll administration',
            'billing specialist', 'accounts payable', 'accounts receivable',
            'data verification', 'claims processing', 'records management',
            'transaction processing']


def has(text, phrase):
    return bool(re.search(r'(?<![a-z])' + re.escape(phrase) + r'(?![a-z])', text))


def geography(location, description='', country='DO'):
    location_text, text = normalize(location), normalize(description)
    aliases = COUNTRIES.get(country, [normalize(country)])
    for alias in aliases:
        if re.search(r'(?:excluding|except|not available in|not eligible in|no candidates from|excluye)\s+(?:candidates (?:from|in)\s+)?' + re.escape(alias) + r'\b', location_text + ' ' + text):
            return {'status': 'ineligible', 'evidence': alias, 'country': country}
    restriction = re.search(r'(?:must|candidates? (?:must|should)|applicants? must) (?:be |reside |live |have )?(?:based in|located in|resident in|reside in|live in|authorized to work in|work authorization in) ([^.\n;]{2,100})', text)
    if restriction:
        area = restriction.group(1)
        if not any(has(area, alias) for alias in aliases) and any(has(area, alias) for names in COUNTRIES.values() for alias in names):
            return {'status': 'ineligible', 'evidence': restriction.group(0), 'country': country}
    list_location = re.sub(r'(?:excluding|except)\s+[^;()]+', '', location_text)
    listed = [code for code, names in COUNTRIES.items() if any(has(list_location, alias) for alias in names)]
    if re.search(r'\b(?:california|new york|texas|florida|washington state)\b', location_text) and not any(has(location_text, alias) for alias in aliases):
        return {'status': 'review' if country == 'US' else 'ineligible', 'evidence': location, 'country': country, 'listed': listed}
    if any(has(location_text, alias) for alias in aliases):
        status = 'review' if restriction else 'eligible'
    elif listed:
        status = 'ineligible'
    elif re.search(r'worldwide|anywhere|global|latam|latin america|caribbean|caribe|americas', location_text):
        status = 'review'
    else:
        status = 'unknown'
    return {'status': status, 'evidence': location or 'Sin ubicación explícita', 'country': country, 'listed': listed}


def experience(description):
    text = normalize(description)
    none = re.search(r'no (?:prior |previous )?experience (?:is )?(?:required|necessary)|sin experiencia', text)
    if none:
        return {'level': 'none', 'evidence': none.group(0)}
    matches = list(re.finditer(r'(\d{1,2})(?:\s*(?:-|to)\s*(\d{1,2}))?\s*\+?\s*(?:years?|anos)(?:\s+of)?\s+(?:relevant |previous |professional |related )?experience', text))
    required = [match for match in matches if not re.search(r'preferred|desired|a plus|deseable', text[match.start():match.end() + 25])]
    if required:
        match = max(required, key=lambda item: int(item.group(1)))
        minimum = int(match.group(1))
        return {'level': '6plus' if minimum > 5 else '3to5' if minimum >= 3 else '1to2' if minimum >= 1 else 'none', 'min': minimum, 'max': int(match.group(2)) if match.group(2) else None, 'evidence': match.group(0)}
    optional = re.search(r'experience (?:is )?(?:not required|optional|preferred|a plus)|experiencia (?:no obligatoria|deseable)', text)
    return {'level': 'optional' if optional or matches else 'unknown', 'evidence': optional.group(0) if optional else matches[0].group(0) if matches else ''}


def analyze(job):
    title = normalize(job.get('puesto'))
    description = job.get('descripcion_txt') or job.get('descripcion') or ''
    category = next((key for key, terms in CATEGORIES.items() if any(has(title, term) for term in terms)), 'other')
    return {'version': 2, 'experience': experience(description), 'geography': geography(job.get('ubicacion'), description), 'category': category}
