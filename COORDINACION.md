# Coordinación de Radar Empleo 2.0

El punto común de revisión es este repositorio y su rama `radar-empleo-2.0`.
No se ha establecido un canal directo entre este chat y el asistente Jarvis;
no se presupone que ambos reciban automáticamente los mismos mensajes.

## Reparto propuesto

- Jarvis: revisar fuentes, publicaciones originales, elegibilidad por país,
  canales de trabajo y coherencia de salarios. Aportar casos reproducibles.
- Integración: revisar esos casos, preparar correcciones, ejecutar pruebas y
  mantener la protección de datos y la compatibilidad de la aplicación.

## Prioridad y uso de recursos

La prioridad actual es Pro para Luz y Cristian: búsquedas y postulación reales.
La apertura de Comunidad y los instaladores nativos se posponen. El piloto PWA personal continúa. No repetir auditorías
completas cuando un reporte reciente o una prueba aislada permite resolver el caso.

Actualización 9 dic 2026: el usuario priorizó cerrar el flujo personal y preparar la
versión instalable antes de Comunidad. Se prepara el piloto PWA y paquete local para
PC; no se autoriza por ello publicar producción, fusionar main, subir CVs ni abrir
Comunidad. El enlace HTTPS móvil privado está preparado; las pruebas físicas
siguen pendientes. Véase `ANDROID.md`.

- Integración trabaja en los conectores, reglas, pruebas y compatibilidad. Las
  comprobaciones de red se limitan a fuentes cambiadas; los textos ya consultados
  se pueden reevaluar sin presentarlos como una nueva verificación del original.
- El frente propuesto para Jarvis es contrastar anuncios originales y reportar
  evidencias de país, salario y voz. Un reporte breve por caso basta; evitar
  volver a revisar los mismos anuncios o editar los archivos de integración.
- Un anuncio dudoso no se convierte en oportunidad para aumentar la cifra. Los
  hallazgos y reportes compartidos contienen solo datos públicos de las ofertas.
- Usar este documento como coordinación no acredita conexión entre chats ni
  acceso de Jarvis al repositorio. Solo contar una tarea suya cuando exista un
  reporte o cambio que pueda revisarse.

Antes de editar el mismo archivo hay que acordar el responsable. Un hallazgo
puede revisarse sin modificarlo; no asumir que otro asistente terminó una tarea.
Conservar cambios ajenos y comprobar la versión actual de la rama antes de guardar.

## Cómo comunicar un hallazgo

Indicar identificador o enlace público de la vacante, fuente, texto que demuestra
el problema, resultado observado, resultado esperado y pasos para reproducirlo.
Separar una comprobación actual de una copia antigua guardada. Los CVs, contraseñas,
tokens, respaldos y datos personales no se incluyen en reportes ni commits.

## Estado para retomar sin repetir trabajo

- La Pro local funciona en `127.0.0.1:8768`; sus datos privados viven en el
  navegador de ese origen. No se necesitan CVs ni respaldos en este repositorio.
- Catálogo completo reevaluado para ambos perfiles: 4905 anuncios públicos;
  resultados y límites en `FUENTES.md`. Los archivos de trabajo permanecen
  ignorados bajo `test-results/reanalisis-catalogo-10`.
- La interfaz diferencia revisión manual de comprobación automática y presenta
  categorías, campos faltantes y aceptación manual explícita por perfil.
- Prioridad siguiente para Jarvis: aportar evidencias originales que resuelvan
  país, salario y canales, con URL y cita breve. Evitar repetir la descarga del
  catálogo o trabajar sobre CVs. Una evidencia inexistente sigue desconocida.
- Integración mantiene código y pruebas. No se da por realizado trabajo de
  Jarvis sin reporte verificable. La coordinación entre chats sigue sin conexión
  automática y no se ha autorizado merge ni producción.

## Caso de llamadas y salario

El reporte visible de Jarvis señaló una vacante de asistente con llamadas y
salario inflado. Se reprodujo en el registro público guardado
`coalition-technologies-remote-office-assistant`:

- `Answering phones and emails` no estaba cubierto por los patrones de llamadas.
  Ahora las obligaciones telefónicas explícitas excluyen ambos perfiles, incluso
  si otra sección contiene una frase de no-voz. Se prueban negaciones y requisitos
  de equipo para no excluir indebidamente trabajo escrito.
- `$35,3k- $52k` se interpretaba como 353000–52000. Se corrige la coma decimal
  en Python y en el análisis de la interfaz. Si el período fuera anual, el
  equivalente sería aproximadamente 17–25 por hora bajo el supuesto de 2080
  horas/año; esto no confirma moneda, período, salario aplicable a RD ni vigencia.

Los registros guardados y la configuración de perfiles permanecen intactos.
La corrección es de código en 2.0; no cambia la versión de producción ni actualiza
sus datos históricos. Pruebas: `tests/test_reported_filters.py` y
`tests/intelligence.test.cjs`.

`main`, GitHub Pages de producción y la apertura del piloto a la comunidad
requieren autorización explícita. Los CVs siguen fuera del repositorio público.


Actualización local 10 dic 2026: se añadió foto opcional por perfil, cifrada con
la misma bóveda, con vista de CV y exportación PDF/Word. No hay fotos reales
en el código ni se ha publicado producción. La carga de fotos reales la realiza
el usuario en su propio navegador; las pruebas automatizadas usan imágenes ficticias.

Validación posterior del 10 dic: corregida una carrera en la descarga Word al
cambiar de perfil durante la carga de la librería. Se probaron ambos perfiles,
respaldo/recuperación cifrada de fotos, eliminación, opción sin foto, error de
guardado y conservación del texto en PDF/Word. Pasaron 63 pruebas Python,
59 Node y los flujos de navegador de fotos y de PWA. El PDF y la vista móvil se
inspeccionaron visualmente; Word se validó por estructura y foto incrustada,
pendiente revisión visual en un editor. El paquete local actualizado conserva
el catálogo con su fecha original y excluye archivos privados.

Prioridad confirmada: Android primero, flujo personal antes de Comunidad.
Se habilitó un origen HTTPS privado el 11 dic con autorización del usuario;
falta comprobar instalación/recuperación/exportación en un teléfono Android real. No presentar
el ZIP de PC como APK ni dar la prueba física del teléfono por completada.

## Piloto Android, 11 dic 2026

Enlace y guía: `ANDROID.md`. Sitio separado con acceso solo del propietario;
no se modificó GitHub Pages ni `main`. El alojamiento contiene código y 5,309
vacantes públicas de la búsqueda del 9 dic, repartidas en 6 archivos con SHA-256.
La carga rechaza partes alteradas, incompletas y rutas ajenas al catálogo;
los formatos anteriores siguen admitidos. Se mantiene una copia pública
completa para el modo sin conexión, sin CVs ni fotos en la caché pública.

Validación: 65 pruebas Python y 63 Node, flujo PWA con acceso autenticado y
catálogo dividido, restauración cifrada/fotos con datos ficticios y emulación
Pixel 7 con las 5,309 ofertas, manifiesto y catálogo offline. No equivale a
instalar la app en el teléfono del usuario. No hay sincronización automática
entre PC y Android ni búsqueda autónoma desde el enlace.

Comprobación del enlace HTTPS: cargó las 5,309 ofertas. El acceso temporal de
servicio no se propagó a la descarga del script del service worker (HTTP 401);
no se da por aprobada la instalación privada real ni el modo offline remoto.
El flujo completo con autenticación por cookie pasó en la prueba local.
La siguiente comprobación requiere sesión normal del propietario en Chrome.
Se conserva el acceso privado; no se debilitó para hacer pasar la prueba.

## Biblioteca multimedia de Pro

Se añadieron audios y videos privados por perfil, generales del CV maestro o
vinculados a una vacante/CV. Postular muestra el material pertinente. Se permite
editar título/notas/vínculo sin grabar otra vez, reproducir, descargar y abrir
el menú nativo de compartir si el navegador lo admite. No se generan voces ni
videos ni se accede a archivos reales de otros chats.

Los archivos están cifrados en IndexedDB; sus claves y referencias se incluyen
en la bóveda cifrada. Tienen respaldo `.radarmedia` propio: el JSON habitual
contiene referencias, no los binarios. Al recuperar solo el JSON se señalan
archivos faltantes. La recuperación multimedia confirmada conserva CVs y etapas
y permite restaurar archivos quitados. Guía y límites en `MULTIMEDIA.md`.

Validación: 65 pruebas Python y 67 Node, flujo PWA y flujo multimedia con WAV/WebM
ficticios reproducibles, perfiles aislados, offline, recuperación en contexto nuevo,
fallo de guardado y bloqueo durante carga. Los códecs/tamaños de los dos videos
reales y el teléfono físico siguen pendientes del usuario. No hay sincronización
automática. Los archivos personales no forman parte de la publicación.

## Apertura Android: ERR_FAILED, 14 dic

El usuario confirmó la instalación con la notificación App installed y después
reportó ERR_FAILED al abrir. Se comprobó en el alojamiento que `/index.html`
responde 307 hacia `/`. El worker anterior guardaba esa respuesta seguida como
inicio y la devolvía a una navegación: se reprodujo net::ERR_FAILED en Chromium.

Se normaliza la respuesta de inicio en la instalación y al servirla desde caché,
sin conservar la marca de redirección ni cabeceras de transporte del cuerpo
original. La página `/recuperar`, fuera de las rutas interceptadas por el worker
anterior, corrige únicamente el HTML de inicio de esta app y pide una actualización
sin forzar activación ni recargar sesiones ajenas. No borra cachés de otras apps,
localStorage, IndexedDB, claves, CVs, fotos, multimedia ni respaldos.

Pruebas: 65 Python, 68 Node y flujos de navegador de la PWA y de reparación.
El flujo de reparación reprodujo el fallo con el worker anterior, reparó desde
otra pestaña y verificó la bóveda cifrada exacta, ambos perfiles/CVs/etapas y el
archivo multimedia cifrado; después activó el arreglo y reabrió sin conexión.
Falta confirmación del usuario al aplicar el enlace en el teléfono real.
Las búsquedas diarias de Pro siguen como siguiente paso tras recuperar la apertura.
