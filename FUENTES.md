# Cobertura de fuentes — Radar Empleo 2.0

## Diagnóstico del estado anterior

La versión inspeccionada no tenía solo Himalayas: contenía ocho adaptadores. El JSON público examinado
incluía anuncios de Remotive, Himalayas, Jobicy, Remote OK, We Work Remotely, Working Nomads, Sagan y Scale Army.
Himalayas predominaba entre los anuncios que pasaban los filtros. Sagan presentaba un error de respuesta XML.
No se atribuye ese predominio a un fallo único sin evidencia: reglas, país, fecha, descripción disponible,
duplicados, prioridad de consultas y método de comprobación afectan a qué ofertas se muestran.

El código anterior recorría las fuentes en bloque y conservaba la primera copia con igual empresa/título.
Una copia incompleta podía preceder a la original, y las páginas sin JobPosting legible no se comprobaban
aunque existiera un API público original. Añadir nombres a la interfaz no resolvería esos cuellos de botella.

## Tres empleadores adicionales para la prioridad Pro

La prioridad actual es el uso personal de Luz y Cristian. Se integran tres
tableros originales que aparecían entre las coincidencias de Himalayas:

| Empleador | Procedencia original | Límite por búsqueda |
|---|---|---|
| [Pavago](https://apply.workable.com/pavago/) | Widget público y detalle activo de Workable | Ocho detalles recientes |
| [FreedUp](https://www.freedup.life/careers) | Página de carreras con enlaces Workable; widget y detalle activo | Ocho detalles recientes |
| [HireHawk](https://hirehawk.com/jobs/) | Portal propio sincronizado con Workable; widget y detalle activo | Ocho detalles recientes |

Se reutiliza el adaptador de Workable: consolida filas del mismo shortcode,
conserva países y requisitos del detalle original y registra evidencia por
URL/título. No necesita acceder a la página bloqueada de Himalayas. La cobertura
actual es **21 fuentes**: ocho anteriores, las diez de la primera ampliación y
estos tres empleadores. Las cifras de 18 en auditorías anteriores son históricas.

Para aprovechar las consultas limitadas, Workable ordena primero por posibilidad
geográfica en RD, después por las áreas operativas/administrativas ya definidas
en Radar y finalmente por fecha. La prioridad no aprueba un anuncio ni elimina
los demás registros. El informe sigue marcando cobertura parcial si faltan detalles.

La prueba aislada `prueba-real-empleadores-04` del 9 de diciembre de 2026 consultó
solo estos tres tableros: 1121 registros normalizados, 156 recientes únicos tras
los filtros de antigüedad/deduplicación y 15 anuncios originales accesibles. No
hubo fallos al consultar los 20 detalles seleccionados; Pavago y HireHawk quedaron
parciales. **Cero candidatas con evidencia suficiente para matching local**.
No se consultaron CVs, enviaron avisos ni modificaron los archivos protegidos.
Los reportes y anuncios de prueba permanecen en `test-results/`, fuera de Git.

La primera prueba detectó otro falso positivo: un puesto con RD explícito y
trabajo documental también pedía comunicación verbal y coordinación de llamadas.
Ahora esas señales dejan el canal en duda, aunque aparezcan palabras como
`written`, `documents` o `records`. No se afirma que coordinar una llamada sea
contestarla, ni se excluyen entrevistas de selección o reuniones internas por
esa sola razón. Las dudas quedan fuera de recomendaciones. Las obligaciones
telefónicas explícitas conservan su exclusión y las negaciones se prueban.

Validación local: 47 grupos Python y 36 Node aprobados; sintaxis Python compilada
y JSON leído por las pruebas. La prueba de extremo a extremo recorre todas las
fuentes configuradas con datos ficticios y sin red ni avisos. Las nuevas pruebas
cubren el cupo de detalles de Workable y el falso positivo de comunicación oral.
No se publica el cambio en producción ni se actualiza el piloto ficticio alojado.

## Países explícitos y reducción de dudas

### Reanálisis completo del catálogo anterior

`buscador/reanalizar_catalogo.py` combina el historial público conservado, el
catálogo público actual de main leído sin modificarlo y la última búsqueda
aislada. Reevalúa todos los registros para ambos perfiles, sin la ventana de
antigüedad que limitaría una búsqueda de novedades. Conserva primera aparición,
última observación y evidencia del original: reevaluar reglas no es volver a
comprobar que una publicación siga abierta.

La ejecución local `reanalisis-catalogo-10` contiene 4905 anuncios por perfil:

| Reglas actuales | Luz | Cristian |
|---|---:|---:|
| Pasa preliminarmente | 26 | 80 |
| Información insuficiente | 298 | 200 |
| Incompatibilidad explícita | 4581 | 4625 |

Los motivos faltantes pueden solaparse. En Luz: país 188, pago 210 y canales 98;
en Cristian: país 162, pago 119 y canales 71. Un dato desconocido no bloquea por
igual todos los perfiles; el importe mínimo y los demás filtros individuales
siguen determinando su efecto. El matching privado puede cambiar la categoría
visible y no forma parte de estas cifras públicas de reglas.

No hubo peticiones de red, notificaciones ni cambios en archivos protegidos.
Los puestos con una incompatibilidad explícita de título o país se descartan
con su motivo sin recorrer innecesariamente otros requisitos. Los candidatos
restantes pasan por las mismas reglas completas del buscador.

La Pro local muestra también las vacantes manuales privadas del respaldo y sus
decisiones guardadas. No se envían al servidor para esta reevaluación. El CV se
compara en el navegador del perfil activo. No se marca un anuncio como cerrado
ni desaparecido por no figurar en una búsqueda parcial; se conserva como historial.

El siguiente enriquecimiento debe priorizar anuncio original, país/territorio,
salario y canales. No se convierte una duda en aprobación sin evidencia; los
datos no publicados o sitios bloqueados siguen identificados como tales.

La ejecución aislada `prueba-real-pro-06`, posterior a esas correcciones, consultó
20 fuentes (Remotive omitida para evitar repetir su consulta limitada), todas
respondieron. Tras antigüedad/deduplicación quedaron 1215 anuncios, 104 originales
accesibles y 3 cerrados. Ninguna candidatura reunió toda la evidencia necesaria
para matching local; cumplir las reglas preliminares del feed no equivale a
comprobar el original. No se consultaron CVs, enviaron avisos ni modificaron los
archivos protegidos. El resultado local puede servirse con `tools/servir_pro.py`
sin copiar datos privados ni actualizar los JSON públicos del repositorio.

Se incorporan Filipinas, Sudáfrica y Sri Lanka, con sus nombres en inglés y los
alias españoles aplicables, al mismo vocabulario de Python y del navegador.
Antes, una lista limitada a esos países podía quedar como elegibilidad desconocida.
Ahora se excluye para RD y recibe menor prioridad en las descargas limitadas de
Workable. Si RD también figura en la lista, se conserva su elegibilidad; una
restricción de residencia explícita en la descripción mantiene su precedencia.
Los nombres de países aún no reconocidos siguen como desconocidos, sin aprobarse.

Se reevalúan los 156 anuncios públicos ya guardados de la prueba anterior sin
peticiones de red, sin cambiar la fecha de comprobación original y sin acceder a
CVs. En esa instantánea, las dudas de Luz pasan de 26 a 8 y las de Cristian de 5 a 1;
los casos restantes siguen fuera de recomendaciones. Esto reduce falsos pendientes,
no crea oportunidades ni certifica de nuevo los anuncios. Los archivos protegidos
permanecen intactos. Reporte local ignorado: `test-results/reevaluacion-geografia-05.json`.

Validación: 48 grupos Python y 36 Node aprobados. Se cubren listas extranjeras,
listas mixtas con RD, restricción de residencia, selección del propio país y el
orden de prioridad de detalles. No hay despliegue ni cambio del historial público.

## Primera ampliación: diez fuentes adicionales

| Fuente | Acceso de lectura | Alcance y límites |
|---|---|---|
| [Arbeitnow](https://www.arbeitnow.com/api/job-board-api) | API pública, primera página | Solo registros con `remote: true`; suele incluir restricciones europeas. No se presume Worldwide. |
| [Jobspresso](https://jobspresso.co/feed/?post_type=job_listing) | RSS público, 20 publicaciones actuales | Conserva empresa, ubicación publicada y descripción. Es agregador, no prueba original automática. |
| [SupportYourApp](https://apply.workable.com/supportyourapp/) | Widget público Workable y detalle por publicación | Soporte; consolida filas repetidas por país y limita detalles a ocho por ejecución. No se admiten idiomas/llamadas que contradigan el perfil. |
| [Boldr](https://apply.workable.com/boldr-1/) | Widget público Workable y detalle por publicación | Operaciones, cuentas y soporte; países y contratos dependen del anuncio. Ocho detalles como máximo. |
| [Wing Assistant](https://jobs.lever.co/getwingapp) | Postings API pública de Lever | Solo modalidad `remote`; salario estructurado conserva moneda y período. No se acepta Filipinas/EE. UU. como si fuera RD. |
| [5CA](https://jobs.5ca.com/jobs-at-5ca/) | Job Board API pública Greenhouse | Gaming/soporte. Listas LATAM se respetan: la consultada no incluía RD, por lo que no basta la etiqueta regional. |
| [Canonical](https://canonical.com/careers) | Job Board API pública Greenhouse | Incluye áreas administrativas además de técnicas. Se mantienen exclusiones de ingeniería, títulos, idiomas y demás reglas. |
| [GitLab](https://about.gitlab.com/jobs/) | Job Board API pública Greenhouse | Publicaciones originales de distintos departamentos; no se confunde empresa distribuida con países sin restricciones. |
| [Customer.io](https://customer.io/careers) | Job Board API pública Greenhouse | SaaS, operaciones y soporte; las restricciones por región siguen vigentes. |
| [WeTravel](https://jobs.ashbyhq.com/wetravel) | Public Job Posting API de Ashby | Solo publicaciones listadas y con `isRemote: true`. No se añade LATAM ni Worldwide como valor por defecto. |

Son **dos bolsas y ocho empleadores**, no diez bolsas ni tres sistemas ATS contados artificialmente como diez fuentes.
Se mantienen intactas las ocho fuentes anteriores: total configurado, **18**.
Las interfaces son de lectura sin claves ni servicios de pago obligatorios; su disponibilidad puede cambiar.
No se utiliza LinkedIn/Indeed con scraping, ni APIs de pago, cuentas ajenas, CAPTCHA o mecanismos de evasión.
Endpoints antiguos de SupportNinja/ModSquad devolvían 404 y otras alternativas estaban vacías; no se añadieron para inflar la cifra.

## Comprobación del original

Las APIs públicas de empleadores publican puestos activos, descripciones y ubicaciones. Cuando un adaptador
admitido obtiene una publicación completa, se registra en memoria su URL, título, fuente y URL de evidencia.
Solo esa publicación exacta puede comprobarse por ese resultado. La evidencia se descarta al iniciar otra búsqueda
y al volver a consultar esa fuente; no se conserva como si fuera una verificación nueva tras un fallo posterior.
Las APIs no se vuelven a descargar por cada puesto: una respuesta completa del empleador puede validar sus anuncios
sin gastar el cupo de comprobaciones HTML. No se utilizan datos personales ni CVs en el servidor.

El resultado indica `method: employer_public_api`, fecha real de consulta y `proof_url`. Significa anuncio activo
en la API original, **no** formulario interactivo probado, adecuación al CV o autorización para mudarse.
Después se vuelven a aplicar las mismas reglas sobre la descripción original y el salario confirmado.
No se suman requisitos de publicaciones distintas ni se deduce que todos los puestos de una empresa acepten RD.

Las bolsas siguen necesitando llegar al anuncio original: HTTP 200 o una copia del agregador no bastan.
Se pueden seguir enlaces de postulación a ATS admitidos desde una página que identifique el mismo puesto,
incluso si el agregador no publicó JobPosting. La comprobación final conserva sus validaciones originales.
Las URLs usan HTTPS, lista de dominios admitidos, ausencia de credenciales y límites de tamaño/tiempo.

## Cobertura sin monopolizar el presupuesto

- Candidatos intercalados entre fuentes, no todos los de Himalayas antes que el resto.
- Deduplicación compatible con el identificador anterior de empresa/título. Se prefiere información geográficamente
  no excluida, original comprobable y descripción más completa; se conserva `fuentes_detectadas` para la procedencia.
- No se mezclan países, salarios ni requisitos de copias distintas. Dentro de Workable sí se consolidan filas con el
  **mismo shortcode original**, evitando varias descargas del mismo anuncio por aparecer bajo distintos países.
- Workable prioriza detalles con posibilidad geográfica desde RD y los más recientes, con tope configurable por fuente.
  Una publicación repetida no recibe una fecha nueva: se conserva la fecha del detalle original cuando está disponible.
- Himalayas conserva resultados de consultas que sí respondieron cuando otras fallan y se marca como parcial.
  Tiene presupuesto de 120 segundos (`RADAR_TIEMPO_HIMALAYAS`), timeout por consulta de hasta 20 segundos y no reintenta
  indefinidamente. Un fallo no elimina los resultados de las demás fuentes.
- Nuevas peticiones: timeout de 12 segundos, una tentativa y máximo de 12 MB por respuesta. Se mantienen las cuatro
  consultas de Remotive. No se introducen dependencias Python nuevas.
- Trabajo original reciente y datos suficientes no garantizan pasar las reglas individuales: salario no confirmado,
  llamadas, licencias, idiomas o países incompatibles siguen excluyendo o dejando fuera de recomendaciones.

## Diagnóstico visible

La pantalla principal incluye cobertura por fuente y filtro de procedencia. Distingue:

- Respuesta recibida, parcial o fuente no disponible.
- Publicaciones remotas normalizadas recibidas, recientes, únicas guardadas y anuncios originales comprobados.
- Resultados que pasan reglas, tienen dudas o quedan excluidos para el perfil activo.
- Datos ausentes de búsquedas antiguas se muestran con una raya, no como cero.

Las estadísticas se refieren a esa búsqueda, no al archivo histórico completo ni a un matching CV realizado en servidor.
El filtro por fuente también reconoce procedencias de duplicados. No se cambian claves de almacenamiento, CVs,
respaldos o reglas del usuario para lograr más resultados.

## Auditoría real y pruebas

Se ejecutó `python buscador/auditar_fuentes.py --live --output test-results/source-health.json`.
Las diez fuentes adicionales respondieron y sus adaptadores devolvieron registros remotos. En esa instantánea:

| Fuente | Registros remotos normalizados recibidos |
|---|---:|
| Arbeitnow | 18 |
| Jobspresso | 20 |
| SupportYourApp | 72 |
| Boldr | 11 |
| Wing Assistant | 364 |
| 5CA | 5 |
| Canonical | 290 |
| GitLab | 215 |
| Customer.io | 18 |
| WeTravel | 18 |

Son conteos de acceso y normalización, **no 1031 ofertas compatibles ni ofertas recomendadas**. Incluyen
publicaciones antiguas o con países/requisitos que pueden excluirlas. El resultado es una instantánea, no una promesa
de disponibilidad futura. SupportYourApp, Arbeitnow y Jobspresso tienen cobertura parcial por cupo/paginación.

El auditor solo consulta fuentes y escribe estadísticas en la ruta indicada; no modifica `docs/data`, no abre CVs,
no sincroniza bóvedas y no envía ntfy. También acepta `--fixtures` para pruebas sin internet. El JSON de diagnóstico
queda en `test-results/`, ignorado por Git; no se han subido los anuncios descargados en la auditoría.

```text
python -m compileall -q buscador
python -m unittest discover -s tests -p 'test_*.py'
node --test tests/*.test.cjs
```

21 grupos Python y 26 Node aprobados: formatos de los seis tipos de adaptador, 18 fuentes extremo a extremo sin red,
detalle Workable activo/coincidente, deduplicación por shortcode, fecha original, procedencias, fallo parcial de Himalayas,
prueba original ligada a URL/título, descarte de evidencia anterior, país, salario, voz y credenciales sin relajar reglas,
renderizado seguro del diagnóstico y filtro de fuentes combinado con salario.
La vista de escritorio/Android se comprueba con `tests/browser-smoke.cjs`; se conservan las pruebas de privacidad y recuperación.

No se ha ejecutado otra búsqueda Remotive para la auditoría, no se han generado avisos y no se ha desplegado ni fusionado
con `main`. Para que la app de producción muestre las nuevas fuentes hace falta autorizar su actualización y ejecutar
el buscador actualizado. Hasta entonces, los datos públicos guardados pueden seguir mostrando las ocho fuentes anteriores.

## Prueba real aislada del buscador

`auditar_fuentes.py` comprueba adaptadores; para probar también deduplicación,
reglas individuales y anuncios originales se utiliza:

```text
python buscador/prueba_real.py --live --destino test-results/prueba-real-nueva
```

El destino debe ser una carpeta nueva dentro de `test-results`. Se rechazan
`docs`, respaldos, destinos externos y carpetas existentes. Por defecto se
consultan 17 fuentes; Remotive se omite para evitar repetir consultas con límite
diario. Para una comprobación acotada se puede repetir `--fuente "Nombre exacto"`.
Una selección desconocida falla antes de consultar la red.

La prueba usa el mismo buscador y configuración de perfiles, sin abrir CVs.
Bloquea las llamadas de notificación además de activar `RADAR_SIN_AVISOS`.
Guarda `vacantes.json`, `comunidad.json`, `resumen.json` e `integridad.json`
exclusivamente en el destino de prueba. Compara huellas antes/después de los
datos públicos, la bóveda cifrada y la configuración de perfiles; no copia esos
archivos al resultado. Los resultados descargados permanecen ignorados por Git.

Límites de esta pasada: 60 segundos para consultas de Himalayas, 20 comprobaciones
HTML Pro en una ventana de 120 segundos y 5 para candidatos de Comunidad. Las
publicaciones originales ya recibidas por API se reutilizan sin otra consulta.
Los límites no garantizan una búsqueda exhaustiva ni un tiempo total fijo:
las distintas fuentes tienen sus propias esperas y reintentos. Los fallos y la
cobertura parcial permanecen visibles en el resumen; no se cuentan como fuentes
plenamente verificadas.

`candidatas_para_matching_local` exige anuncio original accesible, país y modalidad
procedentes del original, país específico compatible, reglas cumplidas y texto
completo conservado. No equivale a una recomendación final: sin un CV local no
se evalúa el encaje personal, y leer un anuncio no comprueba su formulario. La
vista previa ficticia no se sustituye automáticamente por estos datos reales.

Las pruebas de aislamiento comprueban rechazo de destinos inseguros, selección
inválida sin red, bloqueo de avisos y ausencia de candidaturas cuando falta
evidencia geográfica original. La búsqueda diaria normal mantiene las 18 fuentes
y su ruta de salida; solo la prueba usa la selección opcional de fuentes.

### Resultado de la primera pasada real (8 de diciembre de 2026, UTC-4)

Las 17 fuentes seleccionadas respondieron. Se recibieron 2441 registros y se
conservaron 1035 después de antigüedad y deduplicación. Cuatro fuentes tuvieron
cobertura parcial: Himalayas, Arbeitnow, Jobspresso y SupportYourApp. Remotive
no se volvió a consultar.

Se comprobaron 38 anuncios mediante publicaciones originales de los empleadores:
SupportYourApp (5), Boldr (1), Wing Assistant (12), Canonical (1), GitLab (10) y
WeTravel (9). Esto no comprueba sus formularios ni los convierte en recomendaciones.
Solo uno de estos originales tenía país explícito compatible con RD; no reunía
todas las reglas individuales. El resultado fue **cero candidatas listas para
matching local** en esta pasada, sin cargar un CV.

Los enlaces restantes conservaron estado incierto: 972 quedaron fuera del cupo
de comprobación, 11 devolvieron HTTP 403, 6 requirieron interacción, 6 solo
permitieron leer la copia de una bolsa, 1 quedó fuera de los dominios admitidos y
1 no pudo comprobarse. No se interpretan como vacantes verificadas, como una
búsqueda exhaustiva ni como prueba de que no existan ofertas compatibles.
Los motivos individuales de descarte incluyen tipo de puesto, llamadas, idiomas,
país y formación; se mantuvieron los filtros.

La comparación de huellas confirmó datos de producción y configuración intactos.
Se bloquearon las dos llamadas de notificación del buscador: cero avisos enviados.
Los resultados reales permanecen solo en `test-results/prueba-real-01/`; la vista
previa aprobada conserva sus datos ficticios. Pasaron 27 pruebas Python y 26 Node,
incluidos los controles de compatibilidad y respaldos.

Trabajo pendiente identificado: mejorar la recuperación de enlaces originales y
la prioridad de comprobación de candidatos prometedores. Las restricciones 403 o
interactivas no se evaden y las dudas no se trasladan a la bandeja recomendada.

### Mejora de comprobación posterior a la primera pasada

El buscador evalúa todos los registros antes de gastar el cupo de comprobación.
Reutiliza primero las publicaciones originales ya recibidas por API; después
comprueba los candidatos que cumplen reglas, seguidos de aquellos con dudas y
del archivo de Comunidad. Dentro del mismo grupo favorece enlaces directos a
sistemas de contratación. Los empates conservan el orden intercalado de fuentes;
no se eliminan registros por esta prioridad ni se limita la cantidad recomendada.

Si la descripción o página de una bolsa contiene enlaces explícitos de postulación
a ATS admitidos, se siguen hasta tres enlaces distintos por candidato. No se
construyen URLs a partir de nombres de empresas. El destino debe publicar un
JobPosting con el mismo título y descripción; una página accesible, un enlace
roto o el título de otro puesto no bastan. No se confunde comprobar el anuncio
con comprobar el formulario.

Dos respuestas 403 o desafíos interactivos pausan ese host durante la búsqueda;
un 429 lo pausa inmediatamente. La oferta queda incierta y fuera de recomendaciones.
La pausa se limpia al comenzar otra búsqueda. Las comprobaciones evitadas y las
pruebas de API reutilizadas indican cero peticiones de red adicionales y no
consumen el cupo HTML; no se sortea ningún bloqueo.

Scale Army reutiliza la publicación activa y su descripción de la API pública de
Ashby. La región genérica añadida por el adaptador no se incluye como evidencia de
país. Si el original no aporta ubicación, se elimina la ubicación heredada de la
bolsa al reevaluar: se conserva la incertidumbre. Los salarios se toman del original.

La [documentación de Ashby](https://developers.ashbyhq.com/docs/public-job-posting-api)
aclara que `isRemote` también puede ser verdadero para puestos híbridos. Los dos
adaptadores Ashby descartan `workplaceType=Hybrid/OnSite`; una marca ambigua no
certifica modalidad totalmente remota. La bandeja Pro ahora exige evidencia de
país y modalidad procedente del original para preselecciones automáticas. Los
registros antiguos sin esa evidencia requieren una nueva comprobación; se
preservan verificaciones manuales y seguimiento existentes.

Himalayas conserva `applicationLink` para postular, conforme a su
[referencia de API](https://himalayas.app/docs/remote-jobs-api). El nuevo campo
opcional `url_original` guarda el destino comprobado para consultar evidencia sin
sustituir ese enlace. Los registros viejos y respaldos siguen siendo compatibles.

La comprobación real acotada posterior consultó únicamente Scale Army: 53 anuncios
originales accesibles reutilizados desde la API, cero peticiones adicionales a
sus páginas individuales, cero candidatas con todas las reglas cumplidas, cero
avisos y datos de producción intactos. Este resultado es una prueba de verificación,
no una lista de 53 ofertas recomendadas. Los resultados permanecen en
`test-results/prueba-real-scale-army-02/`, ignorados por Git.

Pasaron 38 pruebas Python y 26 Node. Los casos nuevos comprueban que un cupo de
una sola revisión llegue al candidato prometedor, que el enlace Himalayas se
conserve, que los originales de API no consuman otra consulta, que no se hereden
países de respaldo y que los bloqueos, enlaces incorrectos e híbridos no se
conviertan en recomendaciones. La vista previa sigue usando exclusivamente
perfiles y CVs ficticios.
