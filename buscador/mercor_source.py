"""Mercor público: datos JSON renderizados y enlaces publicados, sin cuenta ni API privada."""
import html
import json
import re
import urllib.parse
from discovery_sources import extract_postings
from verification import register_public_listing

COUNTRY_CODES = {'DOM':'Dominican Republic','USA':'United States','CAN':'Canada','GBR':'United Kingdom','MEX':'Mexico','COL':'Colombia','ARG':'Argentina','BRA':'Brazil','CHL':'Chile','PER':'Peru','PHL':'Philippines','IND':'India','ESP':'Spain','DEU':'Germany','FRA':'France','ZAF':'South Africa'}


def mercor(source, fetch, record, batch):
    page = fetch(source['web'], source['fixture'], json_esperado=False, intentos=1, timeout=15, max_bytes=4000000)
    match = re.search(r'<script\b[^>]*id=["\']__NEXT_DATA__["\'][^>]*>(.*?)</script>', page, re.S)
    if not match:
        raise ValueError('Mercor no expone su catálogo público reconocido; no se considera una búsqueda vacía correcta')
    data = json.loads(match.group(1))
    queries = data.get('props', {}).get('pageProps', {}).get('dehydratedState', {}).get('queries', [])
    listings = []
    for query in queries:
        value = query.get('state', {}).get('data', {})
        if isinstance(value, dict) and isinstance(value.get('listings'), list):
            listings.extend(value['listings'])
    if not listings:
        raise ValueError('Mercor devolvió un formato sin publicaciones comprobables')
    # El ItemList del empleador contiene las URLs canónicas para las tarjetas.
    urls = {}
    for script in re.findall(r'<script[^>]+type=["\']application/ld\+json["\'][^>]*>(.*?)</script>', page, re.I | re.S):
        try:
            node = json.loads(script)
        except (ValueError, TypeError):
            continue
        for item in node.get('itemListElement', []) if isinstance(node, dict) and node.get('@type') == 'ItemList' else []:
            url = item.get('url', '') if isinstance(item, dict) else ''
            parsed = urllib.parse.urlsplit(url)
            parts = parsed.path.split('/')
            if parsed.scheme == 'https' and parsed.hostname == 'work.mercor.com' and not parsed.username and parsed.port in (443, None) and len(parts) >= 4 and parts[1] == 'jobs':
                urls[parts[2]] = url
    result, pending = [], []
    inactive, unlinked, pools = 0, 0, 0
    seen = set()
    for listing in listings:
        if not isinstance(listing, dict) or listing.get('listingId') in seen:
            continue
        key = listing.get('listingId')
        seen.add(key)
        if listing.get('status') != 'active' or listing.get('disableApplications') is not False or listing.get('deletedAt') or listing.get('isPrivate') is True:
            inactive += 1
            continue
        if key not in urls or not listing.get('title') or not listing.get('description'):
            unlinked += 1
            continue
        if str(listing.get('workArrangement', '')).lower() != 'remote':
            continue
        # Residencia explícita prevalece sobre una ubicación genérica. Se conservan
        # por separado las otras restricciones, sin convertir Worldwide en RD.
        allowed = listing.get('eligibleResidenceLocation') or listing.get('eligibleLocation') or []
        excluded = listing.get('ineligibleResidenceLocation') or []
        location = ', '.join(COUNTRY_CODES.get(code, code) for code in allowed) or listing.get('location') or ''
        description = listing['description']
        if 'DOM' in excluded or 'DOM' in (listing.get('ineligibleLocation') or []):
            description += '\nNot available in Dominican Republic.'
        item = record(source, listing['title'], urls[key], location, description,
                      publicada=listing.get('postedAt') or listing.get('createdAt'), tipo=listing.get('commitment') or '', pago_texto='')
        item.update(empresa='Mercor', activa_en_original=True,
                    restricciones_mercor={k:listing.get(k) or [] for k in ('eligibleLocation','eligibleResidenceLocation','ineligibleLocation','ineligibleResidenceLocation')})
        pool = listing.get('listingType') == 'evergreen' or bool(re.search(r'talent (?:pool|network)|active pooling|generalist expert$', listing['title'], re.I))
        if pool:
            item['tipo_oportunidad'] = 'talent_pool'
            pools += 1
        else:
            posting = {'@type':'JobPosting', 'title':item['puesto'], 'description':description,
                       'datePosted':item['publicada'], 'jobLocationType':'TELECOMMUTE',
                       'applicantLocationRequirements':{'@type':'Country','name':location}}
            register_public_listing(item['url'], item['puesto'], posting, source['web'], listing)
            if re.search(r'generalist|spanish|customer support|data entry|annotat|assistant|back office|operations', listing['title'], re.I):
                pending.append((item, posting, listing))
        result.append(item)
    # La lista no declara moneda. Solo una publicación individual puede aportar
    # USD estructurado; nunca se usa el bono de referido como salario.
    failures, details = 0, 0
    for item, posting, listing in pending[:source.get('max_detalles', 6)]:
        try:
            detail = fetch(item['url'], 'mercor-'+listing['listingId']+'.html', json_esperado=False, intentos=1, timeout=10, max_bytes=1500000)
            exact = next((p for p in extract_postings(detail) if p.get('title') == item['puesto'] and (p.get('identifier') or {}).get('value') == listing['listingId']), None)
            if not exact:
                raise ValueError('La página individual no confirma la misma publicación')
            # No reutilizar la lista si la página individual anuncia cierre.
            from verification import inspect_page, invalidate_original
            inspected, _ = inspect_page(detail, item['puesto'])
            if inspected['status'] == 'closed' or inspected.get('application_status') == 'talent_pool':
                invalidate_original(item['url'], item['puesto'])
                item['revision_previa'] = dict(inspected, url=item['url'])
                continue
            item['publicada_original'] = exact.get('datePosted')
            salary = exact.get('baseSalary') or {}
            value = salary.get('value') or {}
            if salary.get('currency') == 'USD' and isinstance(value, dict) and value.get('unitText'):
                item['pago_texto'] = 'USD {}–{} {}'.format(value.get('minValue', value.get('value')), value.get('maxValue', value.get('value')), value['unitText'])
                posting['baseSalary'] = salary
            posting['datePosted'] = exact.get('datePosted') or posting.get('datePosted')
            register_public_listing(item['url'], item['puesto'], posting, source['web'], listing)
            details += 1
        except Exception:
            failures += 1
    return batch(result, formato='Portal oficial de Mercor · JSON público renderizado', parcial=bool(unlinked or failures or len(pending)>source.get('max_detalles',6)),
                 publicaciones_publicas=len(listings), inactivas_omitidas=inactive, sin_enlace_publicado=unlinked,
                 bancos_talento=pools, detalles_consultados=details, detalles_fallidos=failures)
