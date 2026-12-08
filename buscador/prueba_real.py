"""Ejecuta una búsqueda aislada, sin notificaciones, CVs ni cambios en datos públicos."""
import argparse
from collections import Counter
import datetime as dt
import hashlib
import json
import os
from pathlib import Path
from unittest.mock import patch

import buscar

ROOT = Path(__file__).resolve().parents[1]
LEGACY = ['Himalayas', 'Jobicy', 'Remote OK', 'We Work Remotely',
          'Working Nomads', 'Sagan Recruitment', 'Scale Army']
PROTECTED = [ROOT / 'docs/data' / name for name in ('vacantes.json', 'comunidad.json', 'boveda.json')]
PROTECTED.append(ROOT / 'config/perfiles.json')


def fingerprints():
    return {str(path.relative_to(ROOT)): hashlib.sha256(path.read_bytes()).hexdigest()
            if path.is_file() else None for path in PROTECTED}


def output_directory(path):
    output = Path(path).resolve()
    boundary = (ROOT / 'test-results').resolve()
    if output == boundary or not output.is_relative_to(boundary) or output.exists():
        raise ValueError('Usa una carpeta nueva dentro de test-results; nunca docs, respaldos o carpetas existentes')
    return output


def summarize(data):
    jobs = data['vacantes']
    pids = sorted({pid for job in jobs for pid in job.get('perfiles', {})})
    profiles = {}
    for index, pid in enumerate(pids, 1):
        evaluated = [j for j in jobs if pid in j.get('perfiles', {})]
        # Sin CV no se puede declarar una recomendación personalizada final.
        candidates = [j for j in evaluated if j['perfiles'][pid]['estado'] == 'cumple'
            and j.get('revision', {}).get('status') == 'accessible'
            and j.get('revision', {}).get('location_source') == 'original'
            and j.get('revision', {}).get('remote_source') == 'original'
            and j.get('intelligence', {}).get('geography', {}).get('status') == 'eligible'
            and j.get('descripcion_completa') and not j.get('descripcion_truncada')]
        reasons = Counter(j['perfiles'][pid].get('motivo', 'Sin motivo') for j in evaluated
                          if j['perfiles'][pid]['estado'] != 'cumple')
        profiles['perfil_'+str(index)] = {'reglas': dict(Counter(j['perfiles'][pid]['estado'] for j in evaluated)),
            'candidatas_para_matching_local': len(candidates), 'motivos_principales': reasons.most_common(6)}
    return {'comprobado_utc': data['actualizado'], 'modo': 'búsqueda real aislada',
        'aviso': 'Accesibilidad y compatibilidad preliminar no equivalen a matching con CV ni a formulario comprobado. Sin CVs ni notificaciones.',
        'fuentes': {name: {k: value for k, value in source.items() if k != 'perfiles'} for name, source in data['fuentes'].items()},
        'vacantes_guardadas': len(jobs), 'anuncios_originales': dict(Counter(j.get('revision', {}).get('status', 'unknown') for j in jobs)),
        'perfiles': profiles}


def run(destination, sources=None):
    output = output_directory(destination)
    selected = sources if sources is not None else LEGACY + list(buscar.fuentes_extra())
    before = fingerprints()
    output.mkdir(parents=True)
    env = {'RADAR_SIN_AVISOS': '1', 'RADAR_TIEMPO_HIMALAYAS': '60',
           'RADAR_MAX_COMPROBACIONES': '20', 'RADAR_SEGUNDOS_COMPROBACION': '120',
           'RADAR_MAX_COMUNIDAD': '5'}
    started = dt.datetime.now(dt.timezone.utc).isoformat()
    try:
        with patch.object(buscar, 'SALIDA', str(output / 'vacantes.json')), \
             patch.object(buscar, 'FIXTURES', None), \
             patch.object(buscar, 'avisar') as notices, patch.dict(os.environ, env):
            buscar.main(fuentes_seleccionadas=selected)
            attempts = notices.call_count
    finally:
        unchanged = fingerprints() == before
        (output / 'integridad.json').write_text(json.dumps({'inicio_utc': started,
            'datos_produccion_intactos': unchanged, 'hashes_anteriores': before,
            'hashes_posteriores': fingerprints()}, indent=2), encoding='utf8')
        if not unchanged:
            raise RuntimeError('Los archivos protegidos cambiaron; detener y revisar')
    result = summarize(json.loads((output / 'vacantes.json').read_text(encoding='utf8')))
    result.update(datos_produccion_intactos=unchanged, notificaciones_enviadas=0,
                  llamadas_notificacion_bloqueadas=attempts,
                  remotive='consultada expresamente' if 'Remotive' in selected else 'omitida para evitar repetir consultas con límite diario')
    (output / 'resumen.json').write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding='utf8')
    print(json.dumps(result, ensure_ascii=False, indent=2))
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--live', action='store_true', required=True)
    parser.add_argument('--destino', required=True)
    parser.add_argument('--fuente', action='append', help='Nombre exacto; repetir para elegir varias fuentes')
    args = parser.parse_args()
    run(args.destino, args.fuente)
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
