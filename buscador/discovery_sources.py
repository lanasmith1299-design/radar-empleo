"""Descubrimiento público adicional. No ejecuta JavaScript ni inicia sesiones."""
import html
import json
import re
import urllib.parse


def extract_postings(page):
    nodes = []
    for script in re.findall(r'<script[^>]+type=["\']application/ld\+json["\'][^>]*>(.*?)</script>', page, re.I | re.S):
        try:
            parsed = json.loads(script)
            nodes.extend(parsed if isinstance(parsed, list) else [parsed])
        except (ValueError, TypeError):
            continue
    result = []
    for node in nodes:
        if not isinstance(node, dict):
            continue
        if isinstance(node.get('@graph'), list):
            nodes.extend(node['@graph'])
        if node.get('@type') == 'JobPosting' or isinstance(node.get('@type'), list) and 'JobPosting' in node['@type']:
            result.append(node)
    return result


def discover(source, fetch, record, batch):
    page = fetch(source['web'], source['fixture'], json_esperado=False, intentos=1, timeout=12, max_bytes=2500000)
    if not isinstance(page, str) or re.search(r'verify you are human|access denied|checking your browser', re.sub(r'<[^>]+>', ' ', page), re.I):
        raise ValueError('El portal requiere acceso interactivo; no se evaden sus controles')
    jobs = []
    if source['tipo'] == 'torre_public':
        # Tarjetas renderizadas por el portal público, sin evaluar window.__NUXT__.
        cards = re.split(r'<div\b[^>]*class="[^"]*\btdl-job-preview-card__wrapper\b[^"]*"[^>]*>', page)[1:]
        for card in cards:
            anchor = re.search(r'<a\b([^>]*class="[^"]*tdl-job-preview-card__stretched-link[^"]*"[^>]*)>', card)
            if not anchor:
                continue
            attrs = dict(re.findall(r'([\w-]+)="([^"]*)"', anchor.group(1)))
            title, url = html.unescape(attrs.get('aria-label', '')), html.unescape(attrs.get('href', ''))
            parsed = urllib.parse.urlsplit(url)
            if parsed.scheme != 'https' or parsed.hostname != 'torre.ai' or not parsed.path.startswith('/post/') or not title:
                continue
            clean = html.unescape(re.sub(r'<[^>]+>', ' ', card.split('<script', 1)[0]))
            clean = re.sub(r'\s+', ' ', clean)
            loc = re.search(r'location_on\s+(.*?)(?:Apply through Torre|View details)', clean)
            location = loc.group(1).strip()[:1200] if loc else ''
            if not re.search(r'\bremote\b', location, re.I):
                continue
            item = record(source, title, url, location, '')
            item.update(empresa=source.get('empresa', source['nombre']), descripcion_completa=False, tipo='Full-time' if 'Full-time' in clean else '', descubrimiento={'status': 'listed', 'url': source['web']})
            jobs.append(item)
    else:
        for node in extract_postings(page):
            url = urllib.parse.urljoin(source['web'], str(node.get('url') or ''))
            if not node.get('url') or not node.get('title') or not node.get('description') or node.get('jobLocationType') != 'TELECOMMUTE':
                continue
            locations = node.get('applicantLocationRequirements') or []
            if isinstance(locations, dict):
                locations = [locations]
            location = ', '.join(item.get('name', '') for item in locations if isinstance(item, dict))
            item = record(source, node['title'], url, location, node['description'], publicada=node.get('datePosted'))
            item['empresa'] = (node.get('hiringOrganization') or {}).get('name') or source.get('empresa', source['nombre'])
            jobs.append(item)
    if not jobs:
        return batch([], formato='Portal público de descubrimiento', parcial=True, solo_descubrimiento=True, nota='Portal consultado; no expone vacantes remotas extraíbles en este formato. No equivale a ausencia de empleos.')
    return batch(jobs, formato='Tarjetas públicas de descubrimiento; originales por comprobar', parcial=True)
