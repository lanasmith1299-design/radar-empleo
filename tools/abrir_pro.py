"""Abre Radar Pro en esta PC sin cambiar el origen de sus datos cifrados."""
import argparse
import socket
import subprocess
import sys
import time
import urllib.error
import urllib.request
import webbrowser
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
URL = 'http://127.0.0.1:8768/'


def available():
    try:
        with urllib.request.urlopen(URL, timeout=1) as response:
            return b'Radar Empleo Pro' in response.read(6000)
    except (OSError, urllib.error.URLError):
        return False


def launch(open_browser=True, catalog=None):
    if not available():
        with socket.socket() as probe:
            if probe.connect_ex(('127.0.0.1', 8768)) == 0:
                raise RuntimeError('Otro programa utiliza la dirección de Radar. Ciérralo antes de abrir Pro; no se cambiará el origen de tus datos.')
        flags = subprocess.CREATE_NO_WINDOW if sys.platform == 'win32' else 0
        command = [sys.executable, '-X', 'utf8', str(ROOT/'tools/servir_pro.py'), '--puerto', '8768']
        if catalog:
            command.extend(['--vacantes', str(Path(catalog).resolve())])
        subprocess.Popen(command, cwd=ROOT,
                         stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                         creationflags=flags, start_new_session=sys.platform != 'win32')
        for _ in range(20):
            if available():
                break
            time.sleep(.25)
        else:
            raise RuntimeError('Radar no pudo iniciar. Conserva tus respaldos y comprueba que la carpeta de la app esté completa.')
    if open_browser:
        webbrowser.open(URL)
    print('Radar Pro: '+URL+' · datos guardados por navegador y dispositivo')


if __name__ == '__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--sin-abrir', action='store_true')
    parser.add_argument('--vacantes', help='Catálogo público de la búsqueda local; nunca un respaldo')
    args=parser.parse_args()
    launch(not args.sin_abrir, args.vacantes)
