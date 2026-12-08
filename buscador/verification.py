import datetime as dt
import html
import json
import re
import urllib.error
import urllib.parse
import urllib.request

ATS_HOSTS = ('ashbyhq.com', 'greenhouse.io', 'lever.co', 'workable.com', 'breezy.hr', 'applytojob.com')
HOSTS = ('remotive.com', 'himalayas.app', 'jobicy.com', 'remoteok.com',
         'weworkremotely.com', 'workingnomads.com', 'saganrecruitment.com',
         'ashbyhq.com', 'greenhouse.io', 'lever.co', 'workable.com',
         'breezy.hr', 'applytojob.com')


def allowed_url(url):
    parsed = urllib.parse.urlsplit(url)
    host = (parsed.hostname or '').lower()
    return parsed.scheme == 'https' and not parsed.username and not parsed.password and parsed.port in (None, 443) and any(host == domain or host.endswith('.' + domain) for domain in HOSTS)


class SafeRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, request, file_pointer, code, message, headers, new_url):
        if not allowed_url(new_url):
            raise ValueError('Redirección fuera de fuentes y ATS admitidos')
        return super().redirect_request(request, file_pointer, code, message, headers, new_url)


def inspect_page(page, title):
    text = html.unescape(re.sub(r'<[^>]+>', ' ', page))
    text = re.sub(r'\s+', ' ', text).lower()
    if re.search(r'this (?:job|position) (?:is |has been )?(?:closed|filled|no longer available)|job (?:has expired|not found)|vacante (?:cerrada|no disponible)', text):
        return {'status': 'closed', 'reason': 'La página indica que la vacante está cerrada'}, None
    if re.search(r'verify you are human|checking your browser|captcha|access denied', text):
        return {'status': 'unknown', 'reason': 'El sitio requiere comprobación interactiva'}, None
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
            if 'JobPosting' not in types or str(node.get('title', '')).strip().casefold() != title.strip().casefold():
                continue
            valid = node.get('validThrough')
            if valid:
                try:
                    expiration = dt.datetime.fromisoformat(str(valid).replace('Z', '+00:00'))
                    if expiration.date() < dt.datetime.now(dt.timezone.utc).date():
                        return {'status': 'closed', 'reason': 'Fecha de cierre vencida en JobPosting'}, None
                except ValueError:
                    pass
            return {'status': 'accessible', 'reason': 'Página accesible y JobPosting del mismo puesto; formulario no comprobado'}, node
    return {'status': 'unknown', 'reason': 'Página accesible, sin JobPosting identificable del puesto; no basta un HTTP 200'}, None


def verify(job, offline=False, depth=0):
    checked = dt.datetime.now(dt.timezone.utc).isoformat()
    url = job.get('url') or ''
    if offline:
        return dict(status='unknown', reason='Prueba offline: no se consulta el anuncio', checked_at=checked), None
    if depth > 1:
        return dict(status='unknown', reason='Cadena de enlaces no comprobable dentro del límite seguro', checked_at=checked), None
    try:
        if not allowed_url(url):
            return dict(status='unknown', reason='Enlace fuera de fuentes y ATS admitidos para comprobación automática', checked_at=checked), None
        request = urllib.request.Request(url, headers={'User-Agent': 'RadarEmpleo/2.0 personal job research', 'Accept': 'text/html'})
        with urllib.request.build_opener(SafeRedirect()).open(request, timeout=8) as response:
            page = response.read(750001)
            if len(page) > 750000:
                return dict(status='unknown', reason='Página demasiado grande para comprobación limitada', checked_at=checked), None
            encoding = response.headers.get_content_charset() or 'utf8'
            decoded = page.decode(encoding, 'replace')
            result, posting = inspect_page(decoded, job.get('puesto') or '')
            final_url = response.geturl()
            host = (urllib.parse.urlsplit(final_url).hostname or '').lower()
            original = any(host == domain or host.endswith('.' + domain) for domain in ATS_HOSTS)
            if result['status'] == 'accessible' and not original:
                candidates = [posting.get('url'), posting.get('applicationUrl')]
                candidates.extend(html.unescape(link) for link in re.findall(r'<a\b[^>]*href=["\']([^"\']+)["\'][^>]*>\s*(?:<[^>]+>\s*)*(?:apply|postular)', decoded, re.I))
                for candidate in candidates:
                    if not isinstance(candidate, str):
                        continue
                    candidate = urllib.parse.urljoin(final_url, candidate)
                    candidate_host = (urllib.parse.urlsplit(candidate).hostname or '').lower()
                    if any(candidate_host == domain or candidate_host.endswith('.' + domain) for domain in ATS_HOSTS) and allowed_url(candidate):
                        return verify(dict(job, url=candidate), offline=False, depth=depth + 1)
                return dict(status='unknown', reason='Solo se pudo leer la copia del agregador; enlace original del empleador no comprobable', checked_at=checked, url=final_url), None
            return dict(result, checked_at=checked, url=final_url), posting
    except urllib.error.HTTPError as error:
        return dict(status='closed' if error.code in (404, 410) else 'unknown', reason='HTTP ' + str(error.code), checked_at=checked), None
    except Exception:
        return dict(status='unknown', reason='No se pudo comprobar el anuncio; no se recomienda automáticamente', checked_at=checked), None
