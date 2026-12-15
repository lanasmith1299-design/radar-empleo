"""Sirve Pro solo en esta PC; permite cargar una búsqueda aislada sin publicar datos."""
import argparse
from functools import partial
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ('index.html', 'theme.js', 'radar-2.css', 'intelligence.js', 'personal-criteria.js',
          'intelligence-ui.js', 'job-evidence.js', 'shortlist.js', 'source-status.js',
          'cv-adaptation.js', 'application-flow.js', 'catalog-analysis.js', 'pro-storage.js', 'pro-privacy.js',
          'app-install.js', 'public-feed.js', 'private-media.js', 'media-ui.js', 'recuperar.html', 'launch-recovery.js', 'sw.js', 'manifest.webmanifest', 'icons/radar-192.png',
          'icons/radar-512.png', 'icons/radar-maskable-512.png', 'icons/apple-touch-icon.png')


def public_data(path):
    path = Path(path).resolve()
    if not path.is_relative_to((ROOT / 'test-results').resolve()) or path.name != 'vacantes.json':
        raise ValueError('Usa el archivo vacantes.json de una búsqueda aislada en test-results')
    data = json.loads(path.read_text(encoding='utf8'))
    if not isinstance(data, dict) or not isinstance(data.get('vacantes'), list) or not isinstance(data.get('fuentes'), dict):
        raise ValueError('La búsqueda no tiene el formato público esperado')
    # Conserva anuncios anteriores como historial, sin certificar otra vez el original.
    baseline = ROOT / 'docs/data/vacantes.json'
    previous = json.loads(baseline.read_text(encoding='utf8')).get('vacantes', []) if baseline.is_file() else []
    old = {job['id']: job for job in previous if isinstance(job, dict) and job.get('id')}
    jobs = []
    for job in data['vacantes']:
        item = dict(job)
        before = old.pop(item.get('id'), {})
        dates = [value for value in (before.get('vista_primera_vez'), item.get('vista_primera_vez')) if value]
        if dates:
            item['vista_primera_vez'] = min(dates)
        jobs.append(item)
    jobs.extend(dict(job, solo_historial=True) for job in old.values())
    # Solo datos públicos del buscador; nunca archivos de respaldo.
    result = {key: data[key] for key in ('actualizado', 'fuentes')}
    result['vacantes'] = jobs
    candidates = ROOT / 'config/fuentes-candidatas.json'
    if candidates.is_file():
        result['fuentes_candidatas'] = json.loads(candidates.read_text(encoding='utf8'))['fuentes']
    if isinstance(data.get('reanalisis'), dict):
        result['reanalisis'] = data['reanalisis']
    return json.dumps(result, ensure_ascii=False).encode('utf8')


class ProHandler(BaseHTTPRequestHandler):
    def __init__(self, *args, vacancy_data=None, vacancy_path=None, **kwargs):
        self.vacancy_data = vacancy_data
        self.vacancy_path = vacancy_path
        super().__init__(*args, **kwargs)

    def send_resource(self, head=False):
        path = urlsplit(self.path).path
        if path in ('/', '/index.html'):
            name = 'index.html'
        elif path.lstrip('/') in ASSETS:
            name = path[1:]
        elif path == '/data/vacantes.json':
            if self.vacancy_path:
                try:
                    return self.resource(public_data(self.vacancy_path), 'application/json; charset=utf-8', head)
                except (OSError, ValueError, KeyError):
                    self.send_error(503, 'El catalogo se esta actualizando; conserva la copia guardada')
                    return
            body = self.vacancy_data
            if body is None:
                body = (ROOT / 'docs/data/vacantes.json').read_bytes()
            return self.resource(body, 'application/json; charset=utf-8', head)
        else:
            # No lista carpetas, sirve bóvedas, respaldos ni rutas del disco.
            self.send_error(404)
            return
        mime = {'.html':'text/html','.css':'text/css','.png':'image/png','.webmanifest':'application/manifest+json'}.get(Path(name).suffix,'application/javascript')
        self.resource((ROOT / 'docs' / name).read_bytes(), mime + ('; charset=utf-8' if not name.endswith('.png') else ''), head)

    def resource(self, body, mime, head):
        self.send_response(200)
        self.send_header('Content-Type', mime)
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Cache-Control', 'no-store')
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('Referrer-Policy', 'no-referrer')
        self.end_headers()
        if not head:
            self.wfile.write(body)

    def do_GET(self):
        self.send_resource()

    def do_HEAD(self):
        self.send_resource(head=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--puerto', type=int, default=8768)
    parser.add_argument('--vacantes', help='Resultado público en test-results; no un respaldo')
    args = parser.parse_args()
    data = public_data(args.vacantes) if args.vacantes else None
    handler = partial(ProHandler, vacancy_data=data, vacancy_path=Path(args.vacantes).resolve() if args.vacantes else None)
    with ThreadingHTTPServer(('127.0.0.1', args.puerto), handler) as server:
        print(f'Radar Pro local: http://127.0.0.1:{args.puerto}/ (solo esta PC)', flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
