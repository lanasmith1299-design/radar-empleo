import datetime as dt
import html
import json
import re
import urllib.parse
import xml.etree.ElementTree as ET

from intelligence import CATEGORIES, geography, normalize
from verification import clear_source_originals, register_original
from discovery_sources import discover
from mercor_source import mercor


class SourceBatch(list):
    def __init__(self, records=(), **metadata):
        super().__init__(records)
        self.metadata = metadata


def plain(value):
    return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', str(value or '')))).strip()


def remote(location, description=''):
    if re.search(r'hybrid|on[ -]?site', location, re.I) or re.search(r'not (?:a |fully )?remote|hybrid position|on[ -]?site (?:work )?required', plain(description), re.I):
        return False
    return bool(re.search(r'remote|worldwide|anywhere|home[ -]?based', location, re.I) or re.search(r'fully remote|100\s*%\s*remote|remote (?:position|role)', plain(description), re.I))


def posting(record, original_remote):
    result = {'@type': 'JobPosting', 'title': record['puesto'], 'description': record['descripcion'], 'employmentType': record.get('tipo') or '', 'datePosted': record.get('publicada')}
    if record.get('ubicacion'):
        result['applicantLocationRequirements'] = {'@type': 'Country', 'name': record['ubicacion']}
    if original_remote:
        result['jobLocationType'] = 'TELECOMMUTE'
    if record.get('_baseSalary'):
        result['baseSalary'] = record['_baseSalary']
    return result


def record(source, title, url, location, description, **fields):
    return dict(fuente=source['nombre'], puesto=title or '', empresa=source['nombre'], url=url or '', ubicacion=location or '', descripcion=description or '', descripcion_completa=len(plain(description).split()) >= 80, **fields)


def register(source, item, proof_url, original_remote):
    if not item['descripcion_completa'] or re.search(r'talent (?:pool|network|community)|active pooling|open application|general application|future opportunit', item['puesto'], re.I):
        return
    register_original(item['url'], item['puesto'], posting(item, original_remote), proof_url, source['nombre'])


def get_json(fetch, url, fixture):
    return fetch(url, fixture, intentos=1, timeout=12, max_bytes=12000000)


def lever(source, fetch):
    url = 'https://api.lever.co/v0/postings/' + urllib.parse.quote(source['tablero'], safe='') + '?mode=json'
    data = get_json(fetch, url, source['fixture'])
    if not isinstance(data, list):
        raise ValueError('Lever no devolvió una lista de publicaciones')
    result = []
    for job in data:
        if not isinstance(job, dict) or job.get('workplaceType') != 'remote':
            continue
        categories = job.get('categories') or {}
        locations = categories.get('allLocations') or [categories.get('location') or '']
        description = '\n'.join([job.get('descriptionBody') or job.get('description') or '', *[(section.get('text') or '') + '\n' + (section.get('content') or '') for section in job.get('lists') or []], job.get('additional') or ''])
        salary = job.get('salaryRange') or {}
        item = record(source, job.get('text'), job.get('hostedUrl'), ', '.join(locations), description, publicada=job.get('createdAt'), tipo=categories.get('commitment') or '', categoria=categories.get('department') or '', pago_texto=('{} {}–{} {}'.format(salary.get('currency'), salary.get('min'), salary.get('max'), salary.get('interval'))) if salary else '')
        period = re.search(r'hour|month|year|week|day', str(salary.get('interval') or ''), re.I)
        if period and salary.get('currency'):
            item['_baseSalary'] = {'currency': salary['currency'], 'value': {'unitText': period.group(0), 'minValue': salary.get('min'), 'maxValue': salary.get('max')}}
        register(source, item, url, True)
        result.append(item)
    return SourceBatch(result, formato='API pública del empleador')


def greenhouse(source, fetch):
    url = 'https://boards-api.greenhouse.io/v1/boards/' + urllib.parse.quote(source['tablero'], safe='') + '/jobs?content=true'
    data = get_json(fetch, url, source['fixture'])
    if not isinstance(data, dict) or not isinstance(data.get('jobs'), list):
        raise ValueError('Greenhouse no devolvió un tablero reconocido')
    result = []
    for job in data['jobs']:
        location = (job.get('location') or {}).get('name') or ''
        description = html.unescape(job.get('content') or '')
        if not remote(location, description):
            continue
        item = record(source, job.get('title'), job.get('absolute_url'), location, description, publicada=job.get('first_published'), tipo='', categoria=', '.join(department.get('name') or '' for department in job.get('departments') or []), pago_texto='')
        register(source, item, url, True)
        result.append(item)
    return SourceBatch(result, formato='API pública del empleador')


def ashby(source, fetch):
    url = 'https://api.ashbyhq.com/posting-api/job-board/' + urllib.parse.quote(source['tablero'], safe='') + '?includeCompensation=true'
    data = get_json(fetch, url, source['fixture'])
    if not isinstance(data, dict) or not isinstance(data.get('jobs'), list):
        raise ValueError('Ashby no devolvió un tablero reconocido')
    result = []
    for job in data['jobs']:
        if job.get('isListed') is False or job.get('isRemote') is not True or str(job.get('workplaceType') or '').lower() in ('hybrid', 'onsite'):
            continue
        locations = [job.get('location') or ''] + [entry.get('location') or '' for entry in job.get('secondaryLocations') or []]
        compensation = job.get('compensation') or {}
        salary = compensation.get('scrapeableCompensationSalarySummary') or compensation.get('compensationTierSummary') or ''
        item = record(source, job.get('title'), job.get('jobUrl'), ', '.join(location for location in locations if location), job.get('descriptionHtml') or job.get('descriptionPlain'), publicada=job.get('publishedAt'), tipo=job.get('employmentType') or '', categoria=job.get('department') or '', pago_texto=salary)
        for component in compensation.get('summaryComponents') or []:
            period = re.search(r'HOUR|MONTH|YEAR|WEEK|DAY', str(component.get('interval') or ''))
            if component.get('compensationType') == 'Salary' and period and component.get('currencyCode'):
                item['_baseSalary'] = {'currency': component['currencyCode'], 'value': {'unitText': period.group(0), 'minValue': component.get('minValue'), 'maxValue': component.get('maxValue')}}
                break
        register(source, item, url, str(job.get('workplaceType') or '').lower() == 'remote')
        result.append(item)
    return SourceBatch(result, formato='API pública del empleador')


def workable_detail_priority(item):
    """Reserva las descargas limitadas para países y áreas con posibilidad de encaje."""
    country = {'eligible': 0, 'review': 1, 'unknown': 1, 'ineligible': 2}[geography(item['ubicacion'])['status']]
    title = normalize(item['puesto'])
    relevant = any(re.search(r'(?<![a-z])' + re.escape(term) + r'(?![a-z])', title)
                   for terms in CATEGORIES.values() for term in terms)
    return country, not relevant


def workable(source, fetch):
    board = urllib.parse.quote(source['tablero'], safe='')
    url = 'https://apply.workable.com/api/v1/widget/accounts/' + board
    data = get_json(fetch, url, source['fixture'])
    if not isinstance(data, dict) or not isinstance(data.get('jobs'), list):
        raise ValueError('Workable no devolvió un tablero reconocido')
    result, candidates, seen = [], [], {}
    duplicates = 0
    for job in data['jobs']:
        if job.get('telecommuting') is not True:
            continue
        locations = job.get('locations') or [{'country': job.get('country') or ''}]
        countries = list(dict.fromkeys(entry.get('country') or '' for entry in locations if entry.get('country')))
        code = str(job.get('shortcode') or '')
        if code and code in seen:
            previous, previous_countries = seen[code]
            previous_countries.extend(country for country in countries if country not in previous_countries)
            previous['ubicacion'] = ', '.join(previous_countries)
            duplicates += 1
            continue
        location = ', '.join(countries)
        item = record(source, job.get('title'), job.get('url'), location, '', publicada=job.get('published_on'), tipo=job.get('employment_type') or '', categoria=job.get('department') or '', pago_texto='')
        result.append(item)
        if code:
            seen[code] = item, countries
        recent = str(job.get('published_on') or '')[:10]
        if recent and recent < (dt.datetime.now(dt.timezone.utc).date() - dt.timedelta(days=10)).isoformat():
            continue
        candidates.append((item, job))
    failures, details = 0, 0
    candidates.sort(key=lambda entry: str(entry[1].get('published_on') or ''), reverse=True)
    candidates.sort(key=lambda entry: workable_detail_priority(entry[0]))
    for item, summary in candidates[:source.get('max_detalles', 8)]:
        code = str(summary.get('shortcode') or '')
        if not re.fullmatch(r'[A-Za-z0-9]+', code):
            continue
        detail_url = 'https://apply.workable.com/api/v1/accounts/' + board + '/jobs/' + code
        try:
            detail = get_json(fetch, detail_url, 'workable-' + source['tablero'] + '-' + code + '.json')
            if not isinstance(detail, dict) or detail.get('shortcode') != code or detail.get('published') is False or not (detail.get('state') == 'published' or detail.get('published') is True) or detail.get('isInternal') is True:
                raise ValueError('La publicación no está activa o no coincide')
            details += 1
            description = '\n'.join(str(detail.get(key) or '') for key in ('description', 'requirements', 'benefits'))
            locations = detail.get('locations') or [detail.get('location') or {}]
            item.update(puesto=detail.get('title') or item['puesto'], descripcion=description, descripcion_completa=len(plain(description).split()) >= 80, ubicacion=', '.join(dict.fromkeys(entry.get('country') or '' for entry in locations if entry.get('country'))), tipo={'full': 'Full-time', 'part': 'Part-time', 'contract': 'Contractor'}.get(detail.get('type'), detail.get('type') or item['tipo']))
            if isinstance(detail.get('published'), str) and re.match(r'\d{4}-\d{2}-\d{2}', detail['published']):
                item['publicada'] = detail['published']
            if detail.get('remote') is True:
                register(source, item, detail_url, True)
        except Exception:
            failures += 1
    return SourceBatch(result, formato='API pública del empleador', duplicadas_feed=duplicates, detalles_consultados=details, detalles_fallidos=failures, parcial=failures > 0 or len(candidates) > source.get('max_detalles', 8))


def arbeitnow(source, fetch):
    data = get_json(fetch, 'https://www.arbeitnow.com/api/job-board-api', source['fixture'])
    if not isinstance(data, dict) or not isinstance(data.get('data'), list):
        raise ValueError('Arbeitnow no devolvió un catálogo reconocido')
    return SourceBatch([dict(record(source, job.get('title'), job.get('url'), job.get('location'), job.get('description'), publicada=job.get('created_at'), tipo=', '.join(job.get('job_types') or []), categoria=', '.join(job.get('tags') or []), pago_texto=''), empresa=job.get('company_name') or '') for job in data['data'] if job.get('remote') is True], formato='Bolsa pública', parcial=bool((data.get('links') or {}).get('next')))


def jobspresso(source, fetch):
    xml = fetch('https://jobspresso.co/feed/?post_type=job_listing', source['fixture'], json_esperado=False, intentos=1, timeout=12, max_bytes=12000000)
    root = ET.fromstring(xml)
    if root.tag != 'rss':
        raise ValueError('Jobspresso no devolvió RSS')
    result = []
    for job in root.findall('./channel/item'):
        creator = job.findtext('{http://purl.org/dc/elements/1.1/}creator') or ''
        parts = re.split(r'<br\s*/?>', creator, maxsplit=1, flags=re.I)
        company = plain(parts[0])
        location = plain(parts[1]).lstrip('⚲ ').strip() if len(parts) > 1 else ''
        item = record(source, job.findtext('title'), job.findtext('link'), location, job.findtext('{http://purl.org/rss/1.0/modules/content/}encoded') or job.findtext('description'), publicada=job.findtext('pubDate'), tipo='', categoria='', pago_texto='')
        item['empresa'] = company
        result.append(item)
    return SourceBatch(result, formato='RSS público', parcial=True)


def build_sources(fetch, path):
    with open(path, encoding='utf-8') as file:
        config = json.load(file)
    adapters = {'lever': lever, 'greenhouse': greenhouse, 'ashby': ashby, 'workable': workable, 'arbeitnow': arbeitnow, 'jobspresso': jobspresso,
                'mercor': lambda source, fetch: mercor(source, fetch, record, SourceBatch),
                'torre_public': lambda source, fetch: discover(source, fetch, record, SourceBatch),
                'public_portal': lambda source, fetch: discover(source, fetch, record, SourceBatch)}
    sources = {}
    for source in config['fuentes']:
        if source['nombre'] in sources or source['tipo'] not in adapters or source.get('tablero') and not re.fullmatch(r'[a-zA-Z0-9_-]+', source['tablero']):
            raise ValueError('Configuración de fuentes no válida')
        def callback(source=source):
            clear_source_originals(source['nombre'])
            return adapters[source['tipo']](source, fetch)
        callback.web = source['web']
        sources[source['nombre']] = callback
    return sources
