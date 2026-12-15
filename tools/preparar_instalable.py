"""Empaqueta solo Pro y un catálogo público; nunca CVs, bóvedas ni respaldos."""
import argparse
import hashlib
import importlib.util
import json
from pathlib import Path
import shutil
import sys
import zipfile

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT/'buscador'))
from reanalizar_catalogo import read_catalog


def build(destination, catalog=None):
    output=Path(destination).resolve()
    boundary=(ROOT/'test-results').resolve()
    if output.exists() or output==boundary or not output.is_relative_to(boundary):
        raise ValueError('Usa una carpeta nueva dentro de test-results para no mezclar datos')
    spec=importlib.util.spec_from_file_location('radar_local_assets', ROOT/'tools/servir_pro.py')
    server=importlib.util.module_from_spec(spec);spec.loader.exec_module(server)
    feed=read_catalog(catalog or ROOT/'docs/data/vacantes.json')
    folder=output/'Radar-Pro'
    for asset in server.ASSETS:
        target=folder/'docs'/asset;target.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(ROOT/'docs'/asset,target)
    data=folder/'docs/data';data.mkdir()
    # Una proyección cerrada impide llevar claves/bóvedas añadidas al contenedor.
    public={key:feed[key] for key in ('actualizado','fuentes','reanalisis') if key in feed}
    fields={'id','puesto','empresa','fuente','fuentes_detectadas','url','url_original','url_fuente','ubicacion','descripcion','descripcion_completa','descripcion_truncada','pago_texto','pago_min_hora','pago_max_hora','pago_origen','tipo','publicada','publicada_fuente','publicada_original','vista_primera_vez','vista_ultima_vez','revision','intelligence','costos','descubrimiento','tipo_oportunidad','restricciones_mercor','ya_no_aparece','solo_historial'}
    public['vacantes']=[]
    for item in feed['vacantes']:
        row={key:item[key] for key in fields | {'criterios_version','busqueda_personal','competencia'} if key in item}
        row['perfiles']={pid:{key:p[key] for key in ('estado','motivo','prioridad','filtro') if key in p}
                         for pid,p in item.get('perfiles',{}).items() if pid in ('luz','cristian') and isinstance(p,dict)}
        public['vacantes'].append(row)
    (data/'vacantes.json').write_text(json.dumps(public,ensure_ascii=False),encoding='utf8')
    (folder/'tools').mkdir()
    for name in ['servir_pro.py','abrir_pro.py']:shutil.copyfile(ROOT/'tools'/name,folder/'tools'/name)
    (folder/'Iniciar Radar.cmd').write_text('@echo off\r\nsetlocal\r\ncd /d "%~dp0"\r\nif exist "%USERPROFILE%\\.cache\\codex-runtimes\\codex-primary-runtime\\dependencies\\python\\python.exe" (\r\n  "%USERPROFILE%\\.cache\\codex-runtimes\\codex-primary-runtime\\dependencies\\python\\python.exe" -X utf8 "tools\\abrir_pro.py"\r\n  exit /b\r\n)\r\nwhere py >nul 2>nul\r\nif not errorlevel 1 (py -3 "tools\\abrir_pro.py" & exit /b)\r\npython "tools\\abrir_pro.py"\r\nif errorlevel 1 pause\r\n',encoding='utf8',newline='')
    (folder/'Iniciar Radar.sh').write_text('#!/bin/sh\ncd "$(dirname "$0")" || exit 1\nexec python3 tools/abrir_pro.py\n',encoding='utf8',newline='')
    instructions='''Radar Empleo Pro · piloto instalable

1. Descomprime la carpeta completa. Requiere Python 3.10 o posterior para el primer arranque local.
2. Windows: abre Iniciar Radar.cmd. Linux: ejecuta sh "Iniciar Radar.sh".
3. Abre http://127.0.0.1:8768/ en Edge o Chrome y pulsa Instalar Radar.
4. Abre la app una vez con conexión para guardar el código y el catálogo público. Después puedes desbloquear, editar CVs y registrar seguimiento sin conexión.
5. Buscar novedades, comprobar originales, IA externa y enviar postulaciones necesitan conexión. Las descargas Word/PDF actuales requieren cargar sus librerías; Descargar texto funciona localmente.

Tus CVs y seguimientos NO están incluidos en este paquete. Se mantienen cifrados en el navegador de origen. Si utilizas otro navegador/dispositivo, descarga allí tu respaldo cifrado y recupéralo en Ajustes del destino. Conserva la contraseña fuera del chat. No borres los datos del navegador antes de comprobar tu copia.

Fotos: en Ajustes puedes elegir una imagen para cada perfil. Se guarda cifrada y puedes mostrarla u ocultarla en la vista y en las descargas Word/PDF. El paquete no contiene fotos personales. Cada exportación conserva la foto del perfil que la inició, incluso si cambias de perfil mientras se prepara.

Audios y videos: guarda grabaciones generales del CV maestro o vinculadas a una vacante. Los archivos se cifran en este dispositivo y no están incluidos en este paquete. El respaldo habitual de CVs contiene sus referencias, pero para trasladar los archivos necesitas Descargar respaldo multimedia en esa sección y recuperar el archivo .radarmedia en el destino. Máximo 100 MB por archivo y 500 MB por respaldo; puedes respaldar selecciones. No se sincronizan solos. Descargar/compartir un archivo crea una copia normal para adjuntarla; el respaldo multimedia sigue cifrado.

Esta dirección es exclusiva de esta PC. Un teléfono no puede entrar al servidor de esta PC mediante 127.0.0.1. Android/iOS requieren una dirección HTTPS de Pro, aún pendiente de publicación autorizada y prueba en teléfono real. La instalación no sincroniza datos automáticamente.

Android es la primera plataforma móvil que se validará. Cuando esté disponible la dirección HTTPS de prueba, ábrela en Chrome y usa Instalar Radar o Instalar aplicación. Recupera allí tu respaldo cifrado; después comprueba fotos, CVs, bloqueo, descargas y seguimiento. La prueba de vista móvil en PC no sustituye esa comprobación en el teléfono. Este ZIP se inicia en PC; no es un APK de Android.

El paquete es una app web instalable con arranque local, no un EXE/APK firmado ni un paquete de App Store. No crea servicios ni tareas de inicio de Windows. No instala IA local, APIs pagadas ni extensiones. El catálogo incluido conserva su fecha y no actualiza vacantes por sí solo. El buscador diario existente sigue siendo independiente.
'''
    (folder/'LEEME.txt').write_text(instructions,encoding='utf8')
    output.mkdir(exist_ok=True)
    archive=output/'Radar-Pro-2.0-PC.zip'
    with zipfile.ZipFile(archive,'w',zipfile.ZIP_DEFLATED) as zipped:
        for path in sorted(folder.rglob('*')):
            if path.is_file():zipped.write(path,path.relative_to(output))
    return {'archivo':str(archive),'sha256':hashlib.sha256(archive.read_bytes()).hexdigest(),'bytes':archive.stat().st_size,'cv_incluidos':0}


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--destino',required=True)
    parser.add_argument('--catalogo')
    args=parser.parse_args()
    print(json.dumps(build(args.destino,args.catalogo),ensure_ascii=False,indent=2))
