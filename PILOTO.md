# Piloto Pro privado

Esta copia es una prueba de interfaz con datos completamente ficticios. No es el
Radar de producción ni una nueva búsqueda de ofertas reales. El propietario
puede probar el modo claro/oscuro, filtros, matching explicable y seguimiento
de una postulación simulada hasta contratación y entrenamiento.

## Exportación

Ejecutar `python tools/preparar_piloto.py --destino RUTA_NUEVA/dist` desde la
rama `radar-empleo-2.0`. El destino debe ser nuevo: el exportador falla si existe
para evitar mezclar archivos antiguos o privados. Solo lee la plantilla HTML,
seis recursos públicos explícitos y el código de protección del piloto.
Nunca lee `docs/data`, CVs, configuraciones personales, bóveda ni respaldos.

El paquete incluye seis anuncios inventados, dos perfiles genéricos y un CV
marcado como ficticio. Incluye ejemplos de país restringido, país incierto,
pago inferior al mínimo y anuncio cerrado; los dos ejemplos restantes permiten
probar la bandeja preseleccionada. Las fechas pertenecen a la generación del
ejemplo, no a anuncios reales. La comprobación simulada caduca con la misma
ventana de 48 horas que utiliza la app: regenerar el paquete para otra prueba.

## Protección y límites

El alojamiento debe quedar privado y en un origen distinto de producción. Los
datos de demostración usan otra clave de almacenamiento. No se deben introducir
datos personales; esta copia no sirve para trabajar con CVs reales. No se copian
archivos cifrados ni datos reales de seguimiento.

Las pantallas de archivos, ajustes privados e IA muestran avisos de prueba.
Las acciones y cambios permitidos se limitan explícitamente a navegación,
filtros y etapas; los campos de texto ajenos a filtros quedan desactivados.
Se bloquean enlaces salientes, la consulta inicial de la bóveda y los servicios
externos mediante CSP. No hay tokens, notificaciones ni envíos a empresas.
Los cambios simulados de etapa se guardan localmente en el navegador: no hay
sincronización ni importación/exportación en este piloto.

La edición Comunidad se mantiene aparte y no se publica en este paquete. La
app original conserva íntegramente sus funciones. Esta prueba no certifica la
seguridad de la app Pro para compartir CVs reales. Instalarla en distintos
sistemas y sincronizar datos privados siguen siendo trabajos separados.

## Validación

`python -m unittest discover -s tests -p 'test_pilot.py'` verifica la lista de
archivos, ausencia de nombres originales/bóveda y rechazo de destinos usados.
`node tests/pilot-browser.cjs URL` comprueba la app en escritorio y móvil,
temas, filtros, perfiles, etapas y persistencia; requiere Playwright y Edge
disponibles localmente. No añade dependencias obligatorias a Radar.

También deben pasar los controles Python/Node existentes. La publicación privada
se realiza desde un repositorio de alojamiento separado: no requiere modificar
`main`, activar búsquedas diarias ni desplegar GitHub Pages.

El piloto pasó 23 pruebas Python, 26 pruebas Node y el recorrido de navegador
en anchos de 1440 y 390 píxeles. En este entorno, la publicación quedó pendiente:
el helper rechazó dos credenciales recién emitidas como vencidas. El sitio se
registró con audiencia exclusiva del propietario, sin grupos ni visitantes,
y quedó sin publicar. La vista previa local sí funciona. No cambiar la hora
del dispositivo ni ampliar permisos para remediar este fallo.

## Demostración posterior con cifrado Pro

El bloqueo de alojamiento anterior se resolvió al recibir credenciales con una
hora de vencimiento válida. Se publicó una demostración cifrada exclusiva del
propietario, con perfiles anónimos y CVs ficticios, en un origen separado. No se
modificó producción, el reloj ni los permisos de acceso. El sitio no tiene grupos
ni visitantes invitados.

`python tools/preparar_piloto.py --protegido --destino RUTA_NUEVA/build` incluye
los módulos de protección Pro y permite probar crear contraseña, bloquear,
desbloquear y recuperar respaldos de los perfiles ficticios. Los archivos de CV,
claves de servicios y conexiones de IA continúan desactivados. La lista de acciones
de protección permitidas es explícita y no habilita los botones de IA.

El modo predeterminado del exportador conserva el piloto ficticio anterior y su
almacenamiento de demostración. No debe usarse para CVs reales. La variante
protegida debe servirse desde otro origen. Los detalles de cifrado, recuperación,
compatibilidad y límites figuran en [SEGURIDAD-PRO.md](SEGURIDAD-PRO.md).

### Descarga de la copia cifrada

Se corrigió una interacción específica del piloto: el bloqueo de enlaces ficticios
también cancelaba el enlace Blob que genera la descarga del respaldo. Solo se
permite ahora la descarga local Blob del mismo origen, con atributo `download` y
nombre de respaldo cifrado Pro. Los enlaces externos, incluso con un nombre de
archivo de respaldo, permanecen bloqueados.

`node tests/pilot-protection-browser.cjs URL` prueba la demostración protegida
exportada, no solo la app Pro original: descarga real del archivo, comprobación
del cifrado y ambos perfiles, restauración confirmada y bloqueo de enlaces
externos. Usa únicamente datos y contraseñas ficticios. Los resultados quedan
en `test-results/`, fuera del repositorio. La corrección no cambia la contraseña
ni el almacenamiento de la sesión existente.
