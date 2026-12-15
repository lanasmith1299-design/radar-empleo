"""Reevalúa catálogos públicos completos para ambos perfiles, sin CVs ni consultas de red."""
import argparse
from collections import Counter
import copy
import datetime as dt
import json
from pathlib import Path

import buscar
from prueba_real import ROOT, fingerprints, output_directory


def read_catalog(path):
    path = Path(path).resolve()
    baseline = (ROOT / 'docs/data/vacantes.json').resolve()
    if path != baseline and (not path.is_relative_to((ROOT / 'test-results').resolve()) or path.name != 'vacantes.json'):
        raise ValueError('Usa catálogos públicos vacantes.json dentro de test-results; no respaldos')
    data = json.loads(path.read_text(encoding='utf8'))
    if not isinstance(data, dict) or not isinstance(data.get('vacantes'), list) or not isinstance(data.get('fuentes'), dict):
        raise ValueError('No es un catálogo público del buscador')
    return data


def evaluate(raw, profile, common):
    # Una incompatibilidad explícita basta para descartar; no se vuelven a
    # recorrer requisitos de miles de puestos técnicos fuera del perfil.
    title = ' ' + buscar.norm(raw['puesto']) + ' '
    forbidden = buscar.contiene(title, profile['titulo_no'])
    recognized = buscar.contiene(title, profile['titulo_si'] + buscar.SEARCHES)
    if forbidden or not recognized:
        detail = 'El título dice: ' + forbidden[0] if forbidden else 'El título no coincide con los puestos del perfil'
        return {'estado': 'excluida', 'motivo': 'No cumple: tipo de puesto (' + detail + ')',
                'prioridad': 4, 'filtro': [buscar.regla('Tipo de puesto', 'no cumple', detail)]}
    geo = buscar.geography(raw.get('ubicacion'), raw['descripcion_txt'])
    if geo['status'] == 'ineligible':
        return {'estado': 'excluida', 'motivo': 'No cumple: país (' + geo['evidence'] + ')',
                'prioridad': 4, 'filtro': [buscar.regla('Acepta RD', 'no cumple', geo['evidence'])]}
    return buscar.evaluar(raw, profile, common)


def reanalyze(catalogs, config, on_progress=None):
    rows, sources = {}, {}
    for catalog in catalogs:
        sources.update(copy.deepcopy(catalog.get('fuentes', {})))
        for original in catalog['vacantes']:
            if not isinstance(original, dict) or not original.get('id') or not original.get('puesto'):
                continue
            item = copy.deepcopy(original)
            old = rows.get(item['id'], {})
            dates = [value for value in (old.get('vista_primera_vez'), item.get('vista_primera_vez')) if value]
            if dates:
                item['vista_primera_vez'] = min(dates)
            rows[item['id']] = item
    now = dt.datetime.now(dt.timezone.utc).isoformat()
    summary = {}
    for index, item in enumerate(rows.values(), 1):
        raw = dict(item, descripcion_txt=buscar.limpiar_html(item.get('descripcion')))
        if item.get('pago_texto'):
            raw['pago_min_hora'], raw['pago_max_hora'] = buscar.pago_desde_texto(item['pago_texto'])
            raw['pago_origen'] = 'texto' if raw['pago_max_hora'] else None
        raw.setdefault('descripcion_completa', len(raw['descripcion_txt'].split()) >= 80)
        item['perfiles'] = {pid: evaluate(raw, profile, config['comunes']) for pid, profile in config['perfiles'].items()}
        if any(profile.get('criterios_version') == buscar.PERSONAL_VERSION for profile in config['perfiles'].values()):
            item['criterios_version'] = buscar.PERSONAL_VERSION
        if item.get('revision', {}).get('status') == 'closed':
            for evaluation in item['perfiles'].values():
                evaluation.update(estado='excluida', prioridad=4, motivo='El anuncio original indica que está cerrado')
        item['costos'] = buscar.equipment_policy(raw['descripcion_txt'])
        item.setdefault('publicada_fuente', item.get('publicada'))
        item.update(pago_min_hora=raw.get('pago_min_hora'), pago_max_hora=raw.get('pago_max_hora'),
                    intelligence=buscar.analyze(raw), reanalizada_en=now)
        if on_progress and (index % 250 == 0 or index == len(rows)):
            on_progress(index, len(rows))
    for pid in config['perfiles']:
        counts = Counter(item['perfiles'][pid]['estado'] for item in rows.values())
        summary[pid] = {'evaluadas': len(rows), 'reglas': dict(counts)}
    # La fecha de búsqueda y la evidencia de cada original permanecen intactas.
    return {'actualizado': catalogs[-1].get('actualizado'), 'fuentes': sources, 'vacantes': list(rows.values()),
            'reanalisis': {'fecha': now, 'modo': 'Reglas actuales sobre catálogo completo; matching privado en el navegador',
                          'peticiones_red': 0, 'perfiles': summary}}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--catalogo', action='append', required=True, help='Repetir de más antiguo a más reciente')
    parser.add_argument('--destino', required=True)
    args = parser.parse_args()
    output = output_directory(args.destino)
    before = fingerprints()
    catalogs = [read_catalog(path) for path in args.catalogo]
    config = json.loads(Path(buscar.CONFIG).read_text(encoding='utf8'))
    result = reanalyze(catalogs, config, lambda done, total: print(f'Reanalizadas {done}/{total} para ambos perfiles', flush=True))
    output.mkdir(parents=True)
    (output / 'vacantes.json').write_text(json.dumps(result, ensure_ascii=False), encoding='utf8')
    unchanged = fingerprints() == before
    report = dict(result['reanalisis'], vacantes=len(result['vacantes']), datos_produccion_intactos=unchanged,
                  comprobaciones_nuevas_del_original=0, notificaciones_enviadas=0)
    (output / 'resumen.json').write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding='utf8')
    if not unchanged:
        raise RuntimeError('Los datos protegidos cambiaron; detener y revisar')
    print(json.dumps(report, ensure_ascii=False, indent=2))
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
