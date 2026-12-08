import re

from intelligence import geography, normalize

COMMUNITY_SEARCHES = ['worldwide remote', 'part time remote', 'remote consultant', 'remote advisor']
PUBLIC_FIELDS = ('id', 'fuente', 'url', 'url_fuente', 'puesto', 'empresa', 'ubicacion',
                 'pago_texto', 'pago_min_hora', 'pago_max_hora', 'tipo', 'publicada',
                 'vista_primera_vez', 'vista_ultima_vez', 'descripcion',
                 'descripcion_completa', 'descripcion_truncada', 'revision')


def candidate(job, common):
    description = job.get('descripcion_txt') or job.get('descripcion') or ''
    if geography(job.get('ubicacion'), description)['status'] == 'ineligible':
        return False
    text = normalize(description)
    if any(normalize(term) in text for term in common.get('pago_ilegal', [])):
        return False
    return not bool(re.search(r'(?:mandatory|required) (?:on[ -]?site|in[ -]?office)|hybrid position', text))


def original_evidence(job, posting, revision):
    description = normalize(job.get('descripcion_txt'))
    locations = posting.get('applicantLocationRequirements') or []
    if isinstance(locations, dict):
        locations = [locations]
    names = [item.get('name') for item in locations if isinstance(item, dict) and item.get('name')]
    global_text = bool(re.search(r'worldwide|work from anywhere|anywhere in the world|desde cualquier (?:parte|lugar) del mundo', description))
    revision['location_source'] = 'original' if names or global_text else 'unconfirmed'
    revision['remote_source'] = 'original' if str(posting.get('jobLocationType', '')).upper() == 'TELECOMMUTE' or re.search(r'fully remote|100% remote|100 % remoto|totalmente remoto', description) else 'unconfirmed'


def public_feed(records, updated):
    jobs = []
    for job in records:
        if job.get('ya_no_aparece'):
            continue
        revision = job.get('revision') or {}
        if revision.get('status') != 'accessible' or revision.get('location_source') != 'original' or revision.get('remote_source') != 'original':
            continue
        if geography(job.get('ubicacion'), job.get('descripcion'))['status'] == 'ineligible':
            continue
        jobs.append({key: job[key] for key in PUBLIC_FIELDS if key in job})
    return {'schema_version': 1, 'actualizado': updated, 'aviso': 'Vacantes públicas comprobadas; sin CVs ni perfiles individuales. Una oferta global no autoriza una mudanza individual.', 'vacantes': jobs}
