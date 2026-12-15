import datetime as dt
import copy
import html
import json
import re
import urllib.error
import urllib.parse
import urllib.request
from html.parser import HTMLParser

ATS_HOSTS = ('ashbyhq.com', 'greenhouse.io', 'lever.co', 'workable.com', 'breezy.hr', 'applytojob.com')
HOSTS = ('remotive.com', 'himalayas.app', 'jobicy.com', 'remoteok.com',
         'weworkremotely.com', 'workingnomads.com', 'saganrecruitment.com',
         'ashbyhq.com', 'greenhouse.io', 'lever.co', 'workable.com',
         'breezy.hr', 'applytojob.com')
HOSTS += ('arbeitnow.com', 'jobspresso.co', 'canonical.com', '5ca.com')
HOSTS += ('mercor.com', 'torre.ai', 'globaltize.com', 'cyberbackercareers.com', 'omniinteractions.com', 'myworkdayjobs.com', 'smartrecruiters.com', 'recruitee.com', 'teamtailor.com')
ATS_HOSTS += ('mercor.com', 'myworkdayjobs.com', 'smartrecruiters.com', 'recruitee.com', 'teamtailor.com')
HOSTS += ('careers-page.com', 'jobs.simple.life')
ATS_HOSTS += ('careers-page.com', 'jobs.simple.life')
_ORIGINALS = {}
_HOST_DENIALS = {}
_PAUSED_HOSTS = {}


def original_key(url, title):
    return url, ' '.join(html.unescape(str(title or '')).split()).casefold()


def clear_originals():
    _ORIGINALS.clear()
    _HOST_DENIALS.clear()
    _PAUSED_HOSTS.clear()


def clear_source_originals(source):
    for key in [key for key, (_, result) in _ORIGINALS.items() if result['source'] == source]:
        del _ORIGINALS[key]


def register_original(url, title, posting, proof_url, source):
    try:
        proof = urllib.parse.urlsplit(proof_url)
        if not allowed_url(url) or proof.scheme != 'https' or proof.hostname not in ('api.lever.co', 'boards-api.greenhouse.io', 'api.ashbyhq.com', 'apply.workable.com') or proof.port not in (None, 443) or proof.username or proof.password or not posting.get('description') or original_key(url, title) != original_key(url, posting.get('title')):
            return
    except ValueError:
        return
    _ORIGINALS[original_key(url, title)] = (copy.deepcopy(posting), {'status': 'accessible', 'application_status': 'listed', 'identity': 'same_posting', 'reason': 'Publicación activa y descripción completa en la API pública original del empleador; formulario no comprobado', 'checked_at': dt.datetime.now(dt.timezone.utc).isoformat(), 'url': url, 'method': 'employer_public_api', 'proof_url': proof_url, 'source': source, 'date_posted': posting.get('datePosted')})


def has_original(job):
    return original_key(job.get('url'), job.get('puesto')) in _ORIGINALS


def invalidate_original(url, title):
    _ORIGINALS.pop(original_key(url, title), None)


def register_public_listing(url, title, posting, proof_url, listing):
    """La misma identidad y estado publicados por Mercor, no un mirror o formulario genérico."""
    parsed = urllib.parse.urlsplit(url)
    if listing.get('listingType') == 'evergreen' or re.search(r'talent (?:pool|network)|active pooling', title, re.I):
        return
    if proof_url != 'https://work.mercor.com/explore' or parsed.hostname != 'work.mercor.com' or parsed.scheme != 'https' or listing.get('listingId') not in parsed.path.split('/') or listing.get('title') != title or posting.get('title') != title or listing.get('status') != 'active' or listing.get('disableApplications') is not False or listing.get('deletedAt') or listing.get('isPrivate') or not posting.get('description'):
        return
    _ORIGINALS[original_key(url, title)] = (copy.deepcopy(posting), {'status':'accessible','application_status':'listed','identity':'same_posting','checked_at':dt.datetime.now(dt.timezone.utc).isoformat(),'url':url,'method':'employer_public_listing','proof_url':proof_url,'source':'Mercor','date_posted':posting.get('datePosted'),'reason':'Misma publicación activa en el catálogo público de Mercor, solicitudes habilitadas; formulario no enviado'})


def allowed_url(url):
    try:
        parsed = urllib.parse.urlsplit(url)
        host = (parsed.hostname or '').lower()
        return parsed.scheme == 'https' and not parsed.username and not parsed.password and parsed.port in (None, 443) and any(host == domain or host.endswith('.' + domain) for domain in HOSTS)
    except (TypeError, ValueError):
        return False


def ats_url(url):
    if not allowed_url(url):
        return False
    host = urllib.parse.urlsplit(url).hostname.lower()
    return any(host == domain or host.endswith('.' + domain) for domain in ATS_HOSTS)


class ApplyLinks(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.links, self.href, self.label = [], None, []

    def handle_starttag(self, tag, attrs):
        if tag == 'a':
            self.href, self.label = dict(attrs).get('href'), []

    def handle_data(self, data):
        if self.href is not None:
            self.label.append(data)

    def handle_endtag(self, tag):
        if tag == 'a' and self.href is not None:
            if re.search(r'\bapply\b|\bpostular\b|\bsolicitar\b', ' '.join(self.label), re.I):
                self.links.append(self.href)
            self.href, self.label = None, []


def original_links(page, base_url, posting=None):
    parser = ApplyLinks()
    parser.feed(str(page or '')[:750000])
    candidates = [posting.get('url'), posting.get('applicationUrl')] if posting else []
    candidates.extend(parser.links)
    links = []
    for value in candidates:
        if not isinstance(value, str):
            continue
        url = urllib.parse.urljoin(base_url, html.unescape(value))
        if ats_url(url) and url not in links:
            links.append(url)
    return links[:3]


def follow_originals(job, links, depth):
    requests = 0
    for url in links:
        result, posting = verify(dict(job, url=url), depth=depth + 1)
        requests += result.get('network_requests', 0)
        if result['status'] in ('accessible', 'closed') or result.get('application_status') == 'talent_pool':
            return dict(result, network_requests=requests), posting, requests
    return None, None, requests


def note_denial(host, reason, immediate=False):
    _HOST_DENIALS[host] = _HOST_DENIALS.get(host, 0) + 1
    if immediate or _HOST_DENIALS[host] >= 2:
        _PAUSED_HOSTS[host] = reason


class SafeRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, request, file_pointer, code, message, headers, new_url):
        if not allowed_url(new_url):
            raise ValueError('Redirección fuera de fuentes y ATS admitidos')
        return super().redirect_request(request, file_pointer, code, message, headers, new_url)


def inspect_page(page, title, url=None):
    visible = re.sub(r'<(?:script|style)\b[^>]*>.*?</(?:script|style)>', ' ', page, flags=re.I | re.S)
    text = html.unescape(re.sub(r'<[^>]+>', ' ', visible))
    text = re.sub(r'\s+', ' ', text).lower()
    if re.search(r'verify you are human|checking your browser|captcha|access denied', text):
        return {'status': 'unknown', 'reason': 'El sitio requiere comprobación interactiva'}, None
    closed = re.search(r'(?:this (?:job|position|role)|' + re.escape(str(title).lower()) + r') (?:is |has been )?(?:closed|filled|no longer available|no longer accepting (?:applications|participants))|no longer accepting applications|(?:applications?|recruitment) (?:are |is )?(?:closed|no longer accepted)|position has been filled|job (?:has expired|posting expired|not found)|vacante (?:cerrada|no disponible)|ya no (?:acepta|recibe) (?:postulaciones|solicitudes)', text)
    if closed:
        return {'status': 'closed', 'application_status': 'closed', 'reason': 'La página indica cierre: ' + closed.group(0)[:160]}, None
    for script in re.findall(r'<script[^>]+type=["\']application/ld\+json["\'][^>]*>(.*?)</script>', page, re.I | re.S):
        try:
            data = json.loads(script)
        except (ValueError, TypeError):
            continue
        nodes = data if isinstance(data, list) else [data]
        for node in nodes:
            if not isinstance(node, dict):
                continue
            if '@graph' in node:
                nodes.extend(node['@graph'] if isinstance(node['@graph'], list) else [])
                continue
            types = node.get('@type') or []
            if isinstance(types, str):
                types = [types]
            if 'JobPosting' not in types or original_key('', node.get('title')) != original_key('', title):
                continue
            if re.search(r'talent (?:pool|network|community)|general application|active pooling|future opportunities|banco de talento', str(node.get('title', '')), re.I):
                return {'status': 'unknown', 'application_status': 'talent_pool', 'reason': 'Banco de talento, no vacante concreta'}, None
            if not isinstance(node.get('description'), str) or not node['description'].strip():
                continue
            valid = node.get('validThrough')
            if valid:
                try:
                    expiration = dt.datetime.fromisoformat(str(valid).replace('Z', '+00:00'))
                    if expiration.date() < dt.datetime.now(dt.timezone.utc).date():
                        return {'status': 'closed', 'reason': 'Fecha de cierre vencida en JobPosting'}, None
                except ValueError:
                    pass
            apply = bool(re.search(r'<form\b|\bapply (?:now|for this (?:job|position))\b|\bsubmit (?:your )?application\b', visible, re.I))
            return {'status': 'accessible', 'identity': 'same_posting', 'application_status': 'accepting' if apply else 'unconfirmed', 'date_posted': node.get('datePosted'), 'reason': 'JobPosting del mismo puesto; ' + ('muestra acceso de postulación, sin enviar el formulario' if apply else 'sin evidencia de que acepte solicitudes')}, node
    if url and urllib.parse.urlsplit(url).hostname in ('www.careers-page.com', 'careers-page.com'):
        heading = re.search(r'<h1\b[^>]*>(.*?)</h1>', page, re.I | re.S)
        body = re.search(r'<div\b[^>]*class=["\'][^"\']*redactor-styles[^"\']*["\'][^>]*>(.*?)</div>', page, re.I | re.S)
        clean = lambda value: ' '.join(html.unescape(re.sub(r'<[^>]+>', ' ', value)).split())
        expected_apply = urllib.parse.urlsplit(url).path.rstrip('/') + '/apply'
        apply_urls = [urllib.parse.urlsplit(urllib.parse.urljoin(url, href)) for href in re.findall(r'<a\b[^>]*href=["\']([^"\']+)', page, re.I)]
        origin = urllib.parse.urlsplit(url)
        same_apply = any(candidate.scheme == origin.scheme and candidate.netloc == origin.netloc and candidate.path == expected_apply for candidate in apply_urls)
        if heading and body and clean(heading[1]).casefold() == str(title).strip().casefold() and same_apply and len(clean(body[1]).split()) >= 80:
            description = body[1]
            posting = {'@type': 'JobPosting', 'title': clean(heading[1]), 'description': description}
            if re.search(r'remote\s*\|\s*latam|residing in latam', clean(description), re.I):
                posting.update(jobLocationType='TELECOMMUTE', applicantLocationRequirements={'name': 'LATAM'})
            return {'status': 'accessible', 'identity': 'same_posting', 'application_status': 'listed', 'method': 'employer_html', 'reason': 'Título exacto y descripción completa en el portal del empleador; enlace al formulario del mismo puesto presente, sin enviar'}, posting
    if re.search(r'talent (?:pool|network|community)|general application|active pooling|banco de talento', text):
        return {'status': 'unknown', 'application_status': 'talent_pool', 'reason': 'Destino de talento general; no confirma la vacante original'}, None
    if re.search(r'<(?:h1|title)\b', visible, re.I):
        return {'status': 'unknown', 'application_status': 'different_or_general', 'reason': 'Destino general o puesto diferente; identidad de la vacante no confirmada'}, None
    return {'status': 'unknown', 'reason': 'Página accesible, sin JobPosting identificable del puesto; no basta un HTTP 200'}, None


def verify(job, offline=False, depth=0):
    checked = dt.datetime.now(dt.timezone.utc).isoformat()
    url = job.get('url') or ''
    if offline:
        return dict(status='unknown', reason='Prueba offline: no se consulta el anuncio', checked_at=checked, network_requests=0), None
    original = _ORIGINALS.get(original_key(url, job.get('puesto')))
    if original:
        posting, result = original
        return dict(copy.deepcopy(result), network_requests=0), copy.deepcopy(posting)
    if depth > 1:
        return dict(status='unknown', reason='Cadena de enlaces no comprobable dentro del límite seguro', checked_at=checked, network_requests=0), None
    requests = 0
    tried_links = []
    try:
        if not allowed_url(url):
            return dict(status='unknown', reason='Enlace fuera de fuentes y ATS admitidos para comprobación automática', checked_at=checked, network_requests=0), None
        # Un enlace de postulación explícito del feed se valida por título en el ATS.
        # No se adivinan URLs ni se considera una copia como evidencia original.
        if depth == 0 and not ats_url(url):
            tried_links = original_links(job.get('descripcion'), url)
            result, posting, requests = follow_originals(job, tried_links, depth)
            if result:
                return result, posting
        host = urllib.parse.urlsplit(url).hostname.lower()
        if host in _PAUSED_HOSTS:
            return dict(status='unknown', reason='Fuente en pausa durante esta búsqueda tras bloqueos de acceso: ' + _PAUSED_HOSTS[host], checked_at=checked, method='source_backoff', network_requests=requests), None
        request = urllib.request.Request(url, headers={'User-Agent': 'RadarEmpleo/2.0 personal job research', 'Accept': 'text/html'})
        requests += 1
        with urllib.request.build_opener(SafeRedirect()).open(request, timeout=8) as response:
            page = response.read(750001)
            if len(page) > 750000:
                return dict(status='unknown', reason='Página demasiado grande para comprobación limitada', checked_at=checked, network_requests=requests), None
            encoding = response.headers.get_content_charset() or 'utf8'
            decoded = page.decode(encoding, 'replace')
            final_url = response.geturl()
            result, posting = inspect_page(decoded, job.get('puesto') or '', final_url)
            organization = posting.get('hiringOrganization', {}) if posting else {}
            actual_company = organization.get('name') if isinstance(organization, dict) else ''
            if actual_company and job.get('empresa'):
                company_key = lambda value: re.sub(r'[^a-z0-9]', '', str(value).casefold())
                expected, actual = company_key(job['empresa']), company_key(actual_company)
                if expected and actual and expected not in actual and actual not in expected:
                    result, posting = {'status':'unknown', 'application_status':'different_or_general', 'reason':'El puesto tiene el mismo título, pero la empresa no coincide'}, None
            final_url = response.geturl()
            if result['status'] == 'closed' and not ats_url(final_url):
                return dict(status='unknown', application_status='source_closed', reason='La fuente indica cierre; el original del empleador todavía no está confirmado', checked_at=checked, url=final_url, network_requests=requests), None
            if result['reason'] == 'El sitio requiere comprobación interactiva':
                note_denial(host, 'comprobación interactiva')
            else:
                _HOST_DENIALS.pop(host, None)
            if result['status'] != 'closed' and not ats_url(final_url) and (posting or html.unescape(job.get('puesto') or '').casefold() in html.unescape(decoded).casefold()):
                candidates = [link for link in original_links(decoded, final_url, posting) if link not in tried_links][:3-len(tried_links)]
                found, original_posting, extra = follow_originals(job, candidates, depth)
                requests += extra
                if found:
                    return dict(found, network_requests=requests), original_posting
                return dict(status='unknown', reason='Solo se pudo leer la copia del agregador; enlace original del empleador no comprobable', checked_at=checked, url=final_url, network_requests=requests), None
            return dict(result, checked_at=checked, url=final_url, source_url=url, redirected=clean_url(final_url)!=clean_url(url), network_requests=requests), posting
    except urllib.error.HTTPError as error:
        if error.code in (403, 429):
            note_denial(host, 'HTTP ' + str(error.code), immediate=error.code == 429)
        original = ats_url(url)
        return dict(status='closed' if original and error.code in (404, 410) else 'unknown', application_status='closed' if original and error.code in (404, 410) else 'unconfirmed', url=url, reason='HTTP ' + str(error.code) + ('' if original else ' en intermediario; cierre del empleador sin confirmar'), checked_at=checked, network_requests=requests), None
    except Exception:
        return dict(status='unknown', reason='No se pudo comprobar el anuncio; no se recomienda automáticamente', checked_at=checked, network_requests=requests), None


def clean_url(url):
    """Quita seguimiento conocido, conservando parámetros de identidad y acceso."""
    try:
        parsed = urllib.parse.urlsplit(url)
        query = [(key, value) for key, value in urllib.parse.parse_qsl(parsed.query, keep_blank_values=True) if not key.lower().startswith('utm_') ]
        return urllib.parse.urlunsplit((parsed.scheme, parsed.netloc, parsed.path, urllib.parse.urlencode(query), parsed.fragment))
    except (TypeError, ValueError):
        return ''
