"""Exporta un piloto estático ficticio; nunca lee CVs, bóvedas ni resultados reales."""
import argparse
import json
import re
from datetime import datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ('theme.js', 'radar-2.css', 'intelligence.js', 'intelligence-ui.js',
          'job-evidence.js', 'shortlist.js', 'source-status.js', 'cv-adaptation.js', 'application-flow.js', 'catalog-analysis.js')


def once(text, old, new):
    if text.count(old) != 1:
        raise ValueError('Cambió la plantilla: revisar el exportador antes de publicar')
    return text.replace(old, new)


def build(destination, protegido=False):
    destination = Path(destination).resolve()
    if destination.exists():
        raise ValueError('El destino debe ser nuevo para evitar mezclar datos')
    html = (ROOT / 'docs/index.html').read_text(encoding='utf-8')
    html = html.replace('<script src="personal-criteria.js"></script>\n', '')
    html = re.sub(r'<link rel="(?:manifest|apple-touch-icon)"[^>]*>\n|<script src="app-install.js" defer></script>\n', '', html)
    html = html.replace('<aside id="radar-app-controls" class="app-controls" aria-label="Instalación y conexión" hidden></aside>\n', '')
    if not protegido:
        html = once(html, '<script src="pro-storage.js"></script>\n', '')
        html = once(html, '<script src="pro-privacy.js"></script>\n', '')
        html = once(html, 'if(globalThis.RadarProPrivacy) RadarProPrivacy.install();', '')
        html, count = re.subn(r'^  if\(!globalThis\.RadarProPrivacy\).*\n', '', html, flags=re.M)
        if count != 1:
            raise ValueError('Cambió el arranque de privacidad; revisar el exportador')
    # Elimina preferencias personales completas, no solo los nombres visibles.
    original_profiles = re.findall(r"\{id:'([^']+)',nombre:'([^']+)'\}", re.search(r'const PERFILES=([^;]+);', html)[1])
    if len(original_profiles) != 2:
        raise ValueError('Se esperaban exactamente dos perfiles de origen')
    for pid, label in original_profiles:
        name = pid.upper()
        html, count = re.subn(r'const REGLAS_' + name + r'=`[^`]*`;',
            'const REGLAS_' + name + '=`Perfil ficticio. Trabajo remoto desde República Dominicana; sin llamadas; mínimo USD 8/h.`;', html)
        if count != 1:
            raise ValueError('No se encontró la configuración esperada')
    html, count = re.subn(r'const AMPLIO_REGLAS=.*?;\nfunction migrarReglas',
                        'const AMPLIO_REGLAS={};\nfunction migrarReglas', html)
    if count != 1:
        raise ValueError('No se encontró la migración esperada')
    start = html.index('function perfilVacio(pid){')
    end = html.index('\nfunction syncVacio()', start)
    html = html[:start] + "function perfilVacio(pid){return {perfil:{nombre:'Persona ficticia',titular:'Perfil de demostración',pagoMin:8,pagoMax:30,reglas:'Remoto desde República Dominicana; sin llamadas.',hechos:''},cvs:{},seguimiento:{},manuales:{},paquetes:{}};}" + html[end:]
    for (pid, label), letter in zip(original_profiles, ('a', 'b')):
        for old, new in [(pid.upper(), letter.upper()), (label, 'Perfil '+letter.upper()), (pid, 'perfil_'+letter)]:
            html = html.replace(old, new)
    html = re.sub(r'[a-zA-Z0-9-]+\.github\.io', 'example.invalid', html)
    demo_key = 'radar-piloto-cifrado-legacy.v1' if protegido else 'radar-piloto-ficticio.v1'
    html = once(html, "const LS_KEY='radar-libre.v1';", "const LS_KEY='"+demo_key+"';")
    html = re.sub(r'<link[^>]*href="https://fonts[^>]+>\n?', '', html)
    policy = ("default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; "
              "connect-src 'self'; img-src 'self' data:; font-src 'self'; object-src 'none'; "
              "base-uri 'none'; form-action 'none'")
    html = once(html, '<meta charset="utf-8">', '<meta charset="utf-8">\n<meta http-equiv="Content-Security-Policy" content="'+policy+'">')
    html = once(html, '<script>\n\'use strict\';', '<script src="pilot-data.js"></script>\n<script>\n\'use strict\';')
    start = html.index('function cargarStore(){')
    end = html.index('\nlet STORE=cargarStore();', start)
    loader = "function cargarStore(){return normalizarStore(window.RADAR_PILOT.store);}"
    if not protegido:
        loader = "function cargarStore(){try{const s=JSON.parse(localStorage.getItem(LS_KEY)||'null');if(s?.pilot===true)return normalizarStore(s);}catch(e){}return normalizarStore(window.RADAR_PILOT.store);}"
    html = html[:start] + loader + html[end:]
    if not protegido:
        start = html.index('function guardarStore(){')
        end = html.index('\nfunction PS(', start)
        html = html[:start] + "function guardarStore(){try{localStorage.setItem(LS_KEY,JSON.stringify(STORE));return Promise.resolve(true);}catch(error){return Promise.reject(error);}}" + html[end:]
    html = once(html, "  try{ const r=await fetch('data/boveda.json?t='+Date.now(),{cache:'no-store'}); S.vault.remoteExists=r.ok; }catch(e){}", '')
    html = once(html, '<a class="btn small" href="community/">Edición Comunidad ↗</a>', '')
    html = html.replace('Preseleccionada · anuncio comprobado', 'Preseleccionada · simulación')
    html = once(html, 'Versión de prueba: sincroniza únicamente con radar-empleo-2.0. Exporta un respaldo antes de probar. Ninguna oferta se verifica ni se postula automáticamente.',
                'PRUEBAS PRIVADAS · Todos los perfiles, CVs y anuncios son ficticios. No introduzcas datos personales. Aquí no se realizan búsquedas reales ni se envían postulaciones.')
    runtime = (ROOT / 'tools/pilot-runtime.js').read_text(encoding='utf-8')
    html = once(html, '\niniciar();', '\n'+runtime+'\niniciar();')
    now = datetime.now(timezone.utc)
    stamp = now.isoformat()
    cv = '# PERSONA FICTICIA\nCV FICTICIO DE PRUEBA. No corresponde a una persona real.\nCustomer support, email, tickets, Zendesk, Excel, billing, order processing, data entry. English Spanish.'
    profiles = {}
    for pid, label in [('perfil_a', 'A'), ('perfil_b', 'B')]:
        profiles[pid] = {'perfil': {'nombre': 'Persona ficticia '+label, 'titular': 'Perfil de demostración',
            'pagoMin': 8, 'pagoMax': 30, 'reglas': 'Sin llamadas. Remoto desde República Dominicana.', 'hechos': ''},
            'cvs': {'demo': {'id': 'demo', 'nombre': 'CV FICTICIO DE PRUEBA', 'tipo': 'base', 'principal': True, 'contenido': cv}},
            'seguimiento': {}, 'manuales': {}, 'paquetes': {}}
    store = {'version': 1, 'pilot': True, 'perfiles': profiles}
    if protegido:
        del store['pilot']
    vacancies = []
    for i, (title, country, pay, status) in enumerate([
        ('Customer support', 'Dominican Republic', 15, 'accessible'),
        ('Billing and order processing', 'Dominican Republic', 12, 'accessible'),
        ('Data entry', 'United States', 15, 'accessible'),
        ('Customer support', 'Worldwide', 15, 'accessible'),
        ('Customer support', 'Dominican Republic', 4, 'accessible'),
        ('Customer support', 'Dominican Republic', 15, 'closed')]):
        vacancies.append({'id': 'demo-'+str(i), 'puesto': 'EJEMPLO FICTICIO: '+title,
            'empresa': 'Empresa ficticia '+str(i+1), 'fuente': 'Simulación',
            'url': 'https://example.invalid/prueba/'+str(i), 'ubicacion': country,
            'pago_texto': 'USD '+str(pay)+' per hour', 'pago_min_hora': pay, 'pago_max_hora': pay,
            'descripcion': title+'. Email tickets Zendesk Excel billing order processing data entry. English Spanish. No experience required. Remote. No phone calls. USD '+str(pay)+' per hour.',
            'descripcion_completa': True, 'publicada': stamp, 'vista_primera_vez': (now-timedelta(days=i)).isoformat(),
            'vista_ultima_vez': stamp, 'revision': {'status': status, 'checked_at': stamp, 'location_source': 'original', 'remote_source': 'original', 'reason': 'SIMULACIÓN: no representa comprobación real'},
            'perfiles': {pid: {'estado': 'cumple', 'prioridad': 1, 'motivo': 'Ejemplo ficticio',
                'filtro': [{'regla': 'Sin llamadas', 'resultado': 'cumple', 'detalle': 'Email y tickets: ejemplo ficticio'}]} for pid in profiles}})
    destination.mkdir(parents=True)
    (destination / 'data').mkdir()
    (destination / 'index.html').write_text(html, encoding='utf-8')
    for asset in ASSETS + (('pro-storage.js', 'pro-privacy.js') if protegido else ()):
        content = (ROOT / 'docs' / asset).read_text(encoding='utf-8')
        if asset == 'intelligence-ui.js':
            content = content.replace('Luz y Cristian:', 'Perfiles ficticios:')
        if asset == 'shortlist.js':
            content = content.replace("'Anuncio identificado automáticamente; confirma el formulario al decidir postular.'", "'SIMULACIÓN: sin comprobación real.'")
        (destination / asset).write_text(content, encoding='utf-8')
    (destination / 'pilot-data.js').write_text('window.RADAR_PILOT='+json.dumps({'store': store}, ensure_ascii=False)+';\n', encoding='utf-8')
    (destination / 'data/vacantes.json').write_text(json.dumps({'actualizado': stamp, 'simulacion': True, 'fuentes': {}, 'vacantes': vacancies}, ensure_ascii=False, indent=2), encoding='utf-8')
    (destination / 'robots.txt').write_text('User-agent: *\nDisallow: /\n', encoding='utf-8')
    return destination


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--destino', required=True)
    parser.add_argument('--protegido', action='store_true', help='Incluye protección cifrada con perfiles ficticios; usar otro origen de prueba')
    args = parser.parse_args()
    print(build(args.destino, args.protegido))
