import argparse
import datetime as dt
import json
from pathlib import Path

import buscar
from verification import clear_originals, has_original


def main():
    parser = argparse.ArgumentParser(description='Comprueba las fuentes adicionales configuradas sin guardar vacantes ni enviar avisos.')
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument('--live', action='store_true')
    mode.add_argument('--fixtures')
    parser.add_argument('--output')
    args = parser.parse_args()
    buscar.FIXTURES = args.fixtures
    clear_originals()
    result = {'comprobado_utc': dt.datetime.now(dt.timezone.utc).isoformat(), 'modo': 'online' if args.live else 'fixtures', 'aviso': 'Una fuente accesible no garantiza vacantes compatibles. Los filtros individuales siguen aplicándose.', 'fuentes': {}}
    for name, callback in buscar.fuentes_extra().items():
        try:
            jobs = callback()
            result['fuentes'][name] = dict(ok=True, recibidas=len(jobs), originales_con_descripcion=sum(has_original(job) for job in jobs), web=callback.web, **getattr(jobs, 'metadata', {}))
        except Exception as error:
            result['fuentes'][name] = {'ok': False, 'error': str(error)[:200], 'web': callback.web}
    encoded = json.dumps(result, ensure_ascii=False, indent=2)
    if args.output:
        path = Path(args.output)
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(encoded, encoding='utf8')
    print(encoded)
    return 0 if all(info['ok'] for info in result['fuentes'].values()) else 1


if __name__ == '__main__':
    raise SystemExit(main())
