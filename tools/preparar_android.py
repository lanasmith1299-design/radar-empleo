"""Prepara un piloto web Android aislado, con catálogo público completo dividido."""
import argparse
import hashlib
import json
from pathlib import Path
import shutil

from preparar_instalable import ROOT, build


def split_catalog(feed, directory, limit=6000000):
    encoded=[json.dumps(row,ensure_ascii=False,separators=(',',':')).encode('utf8') for row in feed['vacantes']]
    seed=hashlib.sha256(b''.join(encoded)).hexdigest()[:12]
    groups=[];current=[];size=20
    for row in encoded:
        if len(row)+20>limit:raise ValueError('Una vacante excede el tamaño permitido')
        if current and size+len(row)+1>limit:groups.append(current);current=[];size=20
        current.append(row);size+=len(row)+1
    if current or not groups:groups.append(current)
    if len(groups)>16:raise ValueError('El catálogo necesita demasiadas partes')
    parts=[]
    for i,rows in enumerate(groups,1):
        body=b'{"vacantes":['+b','.join(rows)+b']}'
        name=f'catalogo-{seed}-{i:03}.json'
        (directory/name).write_bytes(body)
        parts.append({'archivo':name,'sha256':hashlib.sha256(body).hexdigest()})
    index={key:value for key,value in feed.items() if key!='vacantes'}
    index.update(radar_catalogo=1,total=len(encoded),partes=parts)
    (directory/'vacantes.json').write_text(json.dumps(index,ensure_ascii=False,separators=(',',':')),encoding='utf8')
    return len(parts)


def prepare(destination,catalog,staging):
    target=Path(destination).resolve()
    if target.exists() or target.parent!=ROOT.parent or not target.name.startswith('radar-pro-android-'):
        raise ValueError('Usa una carpeta nueva radar-pro-android-* junto al repositorio')
    package=build(staging,catalog)
    source=Path(package['archivo']).parent/'Radar-Pro/docs'
    shutil.copytree(source,target/'dist')
    public=target/'dist/data'
    feed=json.loads((public/'vacantes.json').read_text(encoding='utf8'))
    parts=split_catalog(feed,public)
    page=target/'dist/index.html';html=page.read_text(encoding='utf8')
    banner='Versión de prueba: sincroniza únicamente con radar-empleo-2.0. Exporta un respaldo antes de probar. Ninguna oferta se verifica ni se postula automáticamente.'
    if html.count(banner)!=1:raise ValueError('No se encontró el aviso esperado')
    html=html.replace(banner,'Prueba Android · datos cifrados en este dispositivo. Trasládalos con un respaldo cifrado. El catálogo conserva su fecha de búsqueda; no se envían postulaciones automáticamente.')
    html=html.replace('<a class="btn small" href="community/">Edición Comunidad ↗</a>','')
    page.write_text(html,encoding='utf8')
    (target/'dist/404.html').write_text('<!doctype html><html lang="es"><meta charset="utf-8"><title>Radar Pro</title><p>Esta ruta no está disponible en la prueba Android.</p></html>',encoding='utf8')
    (target/'dist/_headers').write_text('/sw.js\n  Cache-Control: no-cache\n  Service-Worker-Allowed: /\n/manifest.webmanifest\n  Content-Type: application/manifest+json\n/data/*\n  Cache-Control: no-store\n/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: no-referrer\n',encoding='utf8')
    return {'destino':str(target),'vacantes':len(feed['vacantes']),'partes':parts,'fecha_catalogo':feed.get('actualizado'),'cv_incluidos':0,'fotos_incluidas':0}


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--destino',required=True);parser.add_argument('--catalogo',required=True);parser.add_argument('--staging',required=True)
    args=parser.parse_args()
    print(json.dumps(prepare(args.destino,args.catalogo,args.staging),ensure_ascii=False,indent=2))
