"""Recomprueba originales de un catálogo público sin CVs, avisos ni publicación."""
import argparse
import datetime as dt
import json
import time
from pathlib import Path
import buscar
from equipment import equipment_policy
from prueba_real import fingerprints, output_directory
from reanalizar_catalogo import read_catalog, reanalyze
from verification import clear_originals, clean_url, verify


def run(path, destination, maximum=30, seconds=180):
    output = output_directory(destination)
    before = fingerprints()
    data = read_catalog(path)
    config = json.loads(Path(buscar.CONFIG).read_text(encoding='utf8'))
    rows = data['vacantes']
    def priority(job):
        states = [value.get('estado') for value in job.get('perfiles', {}).values()]
        # A known closed original is only retried after unresolved promising jobs.
        return (job.get('revision', {}).get('status') == 'closed', not any(s == 'cumple' for s in states), not any(s != 'excluida' for s in states), job.get('revision', {}).get('checked_at', ''))
    deadline, count = time.monotonic()+seconds, 0
    clear_originals()
    for job in sorted(rows, key=priority):
        if count >= maximum or time.monotonic() >= deadline:
            break
        if all(p.get('estado') == 'excluida' for p in job.get('perfiles', {}).values()):
            continue
        raw = dict(job, url=job.get('url_original') or job.get('url_fuente') or job.get('url'))
        revision, posting = verify(raw)
        count += 1
        # Unknown attempts do not erase earlier evidence; they do invalidate freshness.
        if job.get('revision'):
            job['revision_anterior'] = job['revision']
        job['revision'] = revision
        if posting:
            buscar.aplicar_original(job, posting, revision)
            job['descripcion'] = job['descripcion_txt'][:5000]
            job['descripcion_truncada'] = len(job['descripcion_txt']) > 5000
            job['publicada_original'] = posting.get('datePosted')
            job['url_original'] = revision['url']
            job['url'] = clean_url(revision['url'])
            job['costos'] = equipment_policy(job['descripcion_txt'])
        print(f'Comprobados {count}: {revision["status"]}', flush=True)
    result = reanalyze([data], config)
    result['recomprobacion'] = {'fecha': dt.datetime.now(dt.timezone.utc).isoformat(), 'consultadas': count, 'limite': maximum, 'publicacion': False, 'cv_enviados': 0}
    if fingerprints() != before:
        raise RuntimeError('Los datos protegidos cambiaron; detener')
    output.mkdir(parents=True)
    (output/'vacantes.json').write_text(json.dumps(result, ensure_ascii=False), encoding='utf8')
    return result


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--catalogo', required=True)
    parser.add_argument('--destino', required=True)
    parser.add_argument('--maximo', type=int, default=30)
    parser.add_argument('--segundos', type=int, default=180)
    args = parser.parse_args()
    if not 1 <= args.maximo <= 100 or not 1 <= args.segundos <= 600:
        parser.error('Presupuesto fuera de rango')
    run(args.catalogo, args.destino, args.maximo, args.segundos)
