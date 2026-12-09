# Radar Empleo 2.0

## Alcance y protección de producción

Rama exclusiva: `radar-empleo-2.0`. Base inspeccionada: `2664a971723a3ffdf916735e528b6f04a91424af`.
Al iniciar, `main` y la rama de desarrollo apuntaban a esa misma revisión.
No se modifica `main`, no se fusiona, no se cambia Pages ni se ejecuta un despliegue.

El workflow diario conserva cron, secretos, cuotas, avisos, historial y mecanismo de rebase.
Se añade una condición de rama: solo corre en `main`; un despacho manual desde 2.0 se omite.
La validación de 2.0 tiene permisos de lectura, sin secretos, notificaciones ni publicación.
La programación de producción existente en `main` no recibe estos cambios.

## Arquitectura inspeccionada

| Componente | Contrato y conservación |
|---|---|
| `README.md` | Guía original conservada bajo advertencia de rama de desarrollo. |
| `.github/workflows/buscar.yml` | Ejecución diaria 11:17 UTC; Python 3.12; ntfy mediante Secrets; guarda solo `docs/data`. |
| `buscador/buscar.py` | Biblioteca estándar; ocho fuentes: Remotive, Himalayas, Jobicy, Remote OK, WWR, Working Nomads, Sagan y Scale Army/Ashby. El README histórico listaba siete. |
| `config/perfiles.json` | Se conserva byte a byte: Luz y Cristian, mínimos, antigüedad, exclusiones, voz, idiomas, credenciales y búsquedas. |
| `docs/data/vacantes.json` | Datos públicos originales intactos. La próxima búsqueda de prueba añade `schema_version: 2` y `intelligence`, sin quitar campos existentes. |
| `docs/index.html` | App sin framework; perfiles y reglas, CVs base/adaptados, DOCX/PDF, IA copiar/pegar, Ollama y Gemini opcional, análisis doble, notas, compartir y seguimiento conservados. |
| Almacenamiento | Esquema interno v1 conservado dentro de `radar-pro.encrypted.v1`; migración comprobada de `radar-libre.v1` y generación anterior recuperable. |
| Respaldo | Exportación cifrada Pro, importación confirmada de copias cifradas y antiguas v1, fusión por fechas; Gemini y token GitHub excluidos de exportación. Véase [SEGURIDAD-PRO.md](SEGURIDAD-PRO.md). |
| Bóveda | Archivo cifrado existente intacto; PBKDF2 y AES-GCM conservados. Las lecturas/escrituras API de esta versión apuntan solo a `radar-empleo-2.0`; token de prueba con clave local diferente. No se descifra ni publica ningún CV durante el desarrollo. |

`sources/` y las otras copias locales del proyecto no se modifican.

## Implementación

La separación Pro/Comunidad y sus límites de privacidad se documentan en [COMUNIDAD.md](COMUNIDAD.md).
La ampliación a veintiuna fuentes, auditoría y diagnóstico se documentan en [FUENTES.md](FUENTES.md).
Pro mantiene las funciones anteriores; Comunidad no recibe su almacenamiento ni su bóveda.

### Bandeja automática, sin delegar el filtrado a la usuaria

La vista inicial es **Preseleccionadas**, sin límite artificial: pueden ser 50 o más si hay evidencia suficiente.
Las vacantes dudosas o excluidas quedan en un archivo secundario; nunca se borran sus notas, CVs o seguimiento.
La selección exige país explícito, reglas individuales sin dudas, mínimo salarial cuando corresponde,
canal no-voz, descripción suficiente, CV local con matching ≥75 y cobertura ≥60, experiencia confirmada
cuando se pide un mínimo y comprobación del anuncio reciente (48 h), o verificación manual conservada.
La ventana de novedades automática es 10 días desde la primera aparición; el historial sigue disponible.
No se rellena la bandeja con vacantes dudosas para aparentar volumen.

`buscador/verification.py` abre publicaciones por HTTPS, con timeout y tamaño limitados. Sigue enlaces
desde agregadores hacia ATS admitidos. Un HTTP 200 o una copia de agregador no bastan: exige JobPosting
del mismo título en el ATS, y revisa señales de cierre, expiración o bloqueo. Reevalúa las reglas sobre
la descripción original y los países admitidos en sus datos estructurados. Nunca se autentica, envía
formularios ni sortea bloqueos. Dominios externos no admitidos quedan sin recomendar, no como verificados.
La lista de ATS admitidos es ampliable; un empleador con dominio propio no admitido queda fuera por prudencia.
Los campos estructurados no garantizan que el formulario interactivo funcione: eso se muestra como límite,
sin presentar las ofertas incomprobables como una lista de tareas de la usuaria.

Presupuesto: hasta 80 candidatos y 240 segundos de comprobaciones por búsqueda, configurables mediante
`RADAR_MAX_COMPROBACIONES` y `RADAR_SEGUNDOS_COMPROBACION` (la última consulta puede consumir su timeout).
Es un límite de consultas, no de ofertas recomendadas; no promete verificar todas las vacantes del mundo ni
producir 50 diarias. Los avisos de nuevas vacantes solo incluyen anuncios originales comprobados que pasan
las reglas del servidor. El matching privado se aplica al abrir la app, porque el servidor no recibe los CVs.
Para aumentar cobertura se debe ampliar el conjunto de ATS y el presupuesto sin exceder cuotas o límites.
El botón principal usa el enlace ATS comprobado, conservando `url_fuente` como procedencia.
El salario se reextrae del anuncio original: un importe del agregador no se conserva como certeza si el original no lo confirma.

Cada tarjeta y ficha muestran **En Radar desde** (primera aparición, nunca sustituida por la última búsqueda)
y **Última comprobación**, en hora RD. La fecha de publicación del empleador sigue siendo un dato separado.
Fechas históricas ausentes aparecen como no registradas: no se inventan.
El seguimiento incluye contratación, entrenamiento e incorporación completada, sin eliminar etapas previas.

- `buscador/intelligence.py`: metadatos públicos de experiencia, categoría y elegibilidad.
- `docs/intelligence.js`: análisis conservador de vacantes y matching léxico local, sin red ni dependencia externa.
- `docs/intelligence-ui.js`: filtros por perfil, explicación y comparación de CVs ya guardados. No requiere enviar un CV a este chat.
- `docs/radar-2.css`: nueva identidad violeta, tarjetas, jerarquía visual, diseño móvil y escritorio, tema oscuro y foco accesible.
- `docs/theme.js`: selector visible Sistema / Claro / Oscuro, persistencia por dispositivo y aplicación antes de pintar la interfaz. Sigue cambios del sistema cuando se selecciona Sistema; actualiza el color del navegador sin tocar CVs ni respaldos.
- Experiencia: sin experiencia, opcional/deseable, 1–2, 3–5, más de 5 años y desconocida. Los rangos se agrupan por mínimo y conservan su evidencia; 1–3 se muestra en 1–2 con su rango original.
- Países y territorios separados, incluido Puerto Rico. Exclusiones y listas explícitas prevalecen sobre regiones. LATAM/Caribe/Worldwide se mantienen por confirmar, no como aceptación automática desde RD. Ubicación vacía es desconocida.
- Salario: moneda, período publicado y mínimo equivalente USD/h; desconocidos pueden conservarse o quitarse. No se presupone que `$` signifique USD; no se usan tipos de cambio. Comparación mensual/anual con 173.3/2080 h, sin prometer horas garantizadas.
- Corrección de conversión: un período explícitamente anual usa 2080 h incluso si el importe es inferior a 15000; antes se interpretaba como mensual por heurística.
- Nuevas consultas administrativas/operativas se añaden a Himalayas después de las consultas existentes. Remotive mantiene sus cuatro consultas. Se amplían títulos permitidos con esas frases, sin eliminar ninguna exclusión ni requisito duro de cada perfil. No se alteran reglas personales guardadas.
- Matching: herramientas e idiomas reconocidos (40), experiencia confirmada manualmente (20), ubicación (20), mínimo salarial (10), no-voz (10). Solo se puntúan dimensiones conocidas; se muestra cobertura, coincidencias, falta de evidencia y restricciones. Sin CV no se muestra porcentaje.
- Sugiere CV base por coincidencias, sin reescribirlo ni inventar experiencia. No estima antigüedad a partir de fechas ni considera que una habilidad ausente del texto no exista.
- Formación se deja expresamente pendiente de revisión, sin puntuación automática. Se conservan los controles de títulos y licencias del buscador y la revisión con IA opcional.
- Seguimiento añade `contratada` como etapa cerrada sin cambiar estados previos.

## Privacidad y prueba local

No se incorporan CVs, credenciales, respaldos privados ni datos personales nuevos al repositorio.
`.gitignore` protege rutas de respaldos, documentos y archivos privados habituales, pero no sustituye una revisión antes de publicar.
Los tests usan exclusivamente registros ficticios y dominios `example.invalid`.

La clave original solo se lee para migrar; no se escriben nuevos CVs en claro. Para aislar pruebas de la versión estable se usa un origen diferente y exclusivamente datos ficticios.
No conectar la bóveda para pruebas si no se desea modificar la copia cifrada de la rama de desarrollo.
La sincronización mantiene la restricción del origen oficial de GitHub Pages; desde localhost se prueban solo respaldo y almacenamiento local, no escrituras GitHub reales.
No incluir respaldos reales en capturas, fixtures, informes ni commits.

Para abrir la prueba sin despliegue, desde la raíz del repositorio:

```powershell
python -m http.server 8765 --bind 127.0.0.1 --directory docs
```

Abrir `http://127.0.0.1:8765`. Sin cuenta nueva, API ni servicio de pago obligatorio.
Las opciones de IA y carga opcional de librerías DOCX/PDF conservan el comportamiento anterior.
El matching y los filtros nuevos no envían solicitudes externas; las fuentes y las opciones de IA existentes sí necesitan conexión cuando se utilizan.

## Pruebas y resultados

Ejecutadas localmente:

```text
python -m py_compile buscador/buscar.py buscador/intelligence.py
python -m unittest discover -s tests -p 'test_*.py'
node --test tests/*.test.cjs
git diff --check
```

Veintiún grupos Python y veintiséis grupos Node aprobados tras ampliar las fuentes. Se comprueban experiencia, elegibilidad, países/territorios separados,
exclusiones, salarios, monedas desconocidas, matching sin CV, cobertura, bloqueo geográfico, sintaxis JS integrada,
renderizado de todas las secciones, escape HTML, perfiles v1, exportación/importación real con datos sintéticos,
exclusión de clave API, fusión de bóveda, cifrado/descifrado y rechazo de contraseña incorrecta.
El flujo completo prueba ocho adaptadores con fixtures sin red, segunda búsqueda estable,
fallo de fuentes y conservación del historial. La salida se escribe en un directorio temporal, no en los datos públicos.

`tests/browser-smoke.cjs` ejecutado con Playwright ya disponible y Edge headless:
1440×1000 y 390×844, navegación, filtros, temas claro/oscuro/sistema, persistencia tras recargar, capturas y ausencia de desbordamiento horizontal y errores JS.
Solicitudes externas bloqueadas. Ambas capturas inspeccionadas visualmente.
Para repetirlo, con Playwright y Edge instalados y servidor local abierto: `node tests/browser-smoke.cjs`.
No se añade Playwright como dependencia obligatoria ni se requiere para la validación básica de CI.

## Límites y validaciones pendientes

### Conteos y procedencia de la verificación

La bandeja preseleccionada no equivale a todas las pendientes ni al filtro
antiguo de mejor encaje. Se aplican además evidencia del original, país, modalidad,
salario cuando corresponde, matching y experiencia. El archivo secundario muestra
sus cantidades de pendientes sin evidencia, excluidas e historial completo.
Las búsquedas de desarrollo y producción tienen fuentes, fechas y cobertura
distintas: sus totales no son una comparación directa de oportunidades válidas.

La cabecera y las fichas distinguen comprobación automática reciente de
verificación manual conservada. Un HTTP 403 es un intento fallido, no una
comprobación correcta. Las fechas indican cuál ocurrió. Se conservan los estados
y las revisiones manuales importadas sin atribuirlas a Radar ni certificar de
nuevo su vigencia. Una evidencia vencida, futura o sin fecha no cuenta como
comprobación automática reciente; un original cerrado impide preselección.
Dos regresiones nuevas prueban etiquetas, contadores y conservación de datos.

`docs/catalog-analysis.js` clasifica todo el catálogo visible para el perfil:
listas para decidir, compatibles preliminares, información por confirmar,
revisión manual guardada, descartadas con motivo, originales cerrados y seguimiento.
Las categorías son excluyentes y sus cantidades cubren los registros públicos y
las vacantes manuales privadas importadas. El matching usa el CV con contenido
disponible del perfil; un maestro vacío no oculta otras versiones importadas.
Las decisiones y CVs no se escriben en el catálogo público.

La lista y la ficha muestran los campos faltantes. En información insuficiente
o compatibilidad preliminar, «Marcar como verificada por mí» pide confirmación y
guarda fecha y datos pendientes aceptados dentro del seguimiento cifrado del
perfil activo. No cambia reglas globales, inventa datos o envía postulaciones.
La incertidumbre permanece visible y no se convierte en comprobación automática.
Los anuncios cerrados o con incompatibilidad explícita no ofrecen esta acción.
La categoría manual y la lista de verificadas conservan esa decisión.

Las pruebas cubren catálogo completo, vacantes antiguas sin evaluar, ambos
perfiles, datos faltantes, confirmación explícita, aislamiento y conservación de
fechas. `tests/catalog-analysis-browser.cjs` valida el flujo en escritorio/móvil
con CVs ficticios y sin solicitudes externas. La reevaluación pública y el
matching local son heurísticos: las reglas de texto libre no se reinterpretan
con IA y un término no reconocido puede requerir enriquecimiento posterior.
Validación de esta entrega: 54 grupos Python y 51 Node aprobados, sintaxis Python
compilada y prueba de navegador de categorías/decisión manual con datos ficticios
en un origen temporal separado del utilizado por el usuario. No se han leído los
CVs reales importados ni se han incluido resultados de trabajo en el commit.

### Navegación y orden de resultados

Seleccionar una categoría desplaza la página a su lista y enfoca un encabezado
con categoría, perfil y número de resultados de los filtros actuales. La lista
vuelve a su inicio. Cambiar de perfil vuelve al resumen de categorías; abrir
una tarjeta en una ventana estrecha lleva a su ficha respetando la cabecera fija.
Se conserva el acceso a filtros, diagnóstico y vuelta al resumen.

El orden inicial es compatibilidad y evidencia. Las tarjetas se enumeran según
la vista actual y muestran el encaje léxico estimado y la cobertura de datos
comparables. No hay datos para calcular probabilidades reales de respuesta o
contratación y no se muestran como tales. El orden prioriza país, ausencia de
incompatibilidades explícitas, reglas y comprobación del original; dentro de
esos grupos combina porcentaje de encaje y cobertura, con criterios estables
de fecha/prioridad para desempatar. Los casos incompatibles no reciben un
porcentaje que sugiera una oportunidad válida. Los porcentajes son orientativos,
no validan requisitos fuera del vocabulario ni garantizan una entrevista.

El ranking calcula cada matching una vez por vacante y contexto, reutilizando sus
resultados al ordenar y pintar las tarjetas. Cambiar CV, perfil, país, años,
mínimo salarial, catálogo o ventana temporal invalida la caché en memoria.
No se persisten probabilidades ni se envía el CV a servicios externos.
La regresión de navegador incluye una ventana de 978 px, selección de categoría,
foco visible, numeración, cambio de perfil y acceso a la ficha. Se ejecuta con
datos ficticios en un origen de prueba distinto al utilizado por el usuario.

### Conservación del maestro

`docs/cv-adaptation.js` muestra un aviso rojo en Vacantes y en la ficha cuando
una oferta con original y reglas comprobables menciona términos reconocidos sin
evidencia en el CV base principal del perfil. No usa el porcentaje como prueba
de habilidades y no propone resolver una restricción geográfica editando el CV.
Las ofertas excluidas, cerradas, dudosas, con evidencia caducada o ya postuladas
no generan estos avisos. El vocabulario de herramientas/idiomas es finito.

El botón prepara una copia `tipo: ajustado`, enlazada a la vacante y al maestro,
y conserva las brechas como notas. Solo prioriza viñetas existentes dentro de
su bloque: no reescribe ni añade habilidades, empleos, fechas, estudios o cifras.
Los bloques con continuaciones o niveles de sangría distintos se conservan.
No interviene IA ni se envía el CV fuera del navegador. El maestro, las otras
versiones y el seguimiento de ambos perfiles se conservan.

Tras preparar la copia, el aviso pasa a revisión del borrador. Cambiar el texto
del maestro o de la vacante invalida esa asociación y permite otra preparación.
La marca de cambios no es una firma criptográfica. La copia y sus notas se
guardan dentro del almacenamiento cifrado y se incluyen en el respaldo Pro.
La preparación no eleva artificialmente el matching ni confirma requisitos;
el flujo existente de adaptación con IA sigue siendo opcional y separado.

Pruebas nuevas: alertas y exclusiones, conservación del maestro y de otro perfil,
rechazo de duplicados, revisión de versiones obsoletas y cifrado. La prueba de
navegador `tests/cv-adaptation-browser.cjs` utiliza datos ficticios y comprueba
el aviso, la copia con un clic, los diseños oscuro de escritorio/móvil y cero
solicitudes externas.
Los años requeridos sin confirmar o superiores a la experiencia declarada no
se presentan como problemas que se resuelvan editando el CV. Validación de este
cambio: 51 grupos Python, 42 Node y las pruebas de navegador de avisos e importación
de archivos, siempre con datos ficticios. No se inspeccionan los CVs importados
por el usuario ni se modifica producción.

### Resultados recientes en el piloto local

`tools/servir_pro.py --vacantes test-results/PRUEBA/vacantes.json --puerto 8768`
sirve únicamente Pro y el resultado público indicado, ligado a `127.0.0.1`.
No ofrece carpetas, bóvedas, respaldos, recepción de CVs ni escritura por HTTP.
Conservar exactamente protocolo, host y puerto mantiene el origen del navegador
que contiene sus datos cifrados. Cambiar el resultado público no modifica los
CVs, las postulaciones ni el archivo de vacantes publicado en Git.
Se conserva la primera aparición previa y los anuncios anteriores se mantienen
como historial, sin marcar su comprobación como nueva. Una postulación activa
cuyo anuncio falte también permanece visible con los datos de seguimiento
guardados, sin inventar título o empresa y sin entrar en recomendaciones.

El servidor es para una sesión local: requiere mantener el proceso abierto,
no ejecuta el buscador al abrir la página ni comparte datos con otros equipos.
La edición Comunidad permanece fuera de este servidor personal; su código y
sus pruebas no cambian. Se prueban rutas privadas, datos públicos, HEAD y POST.

- Las pruebas automatizadas usan fixtures. Las ejecuciones reales aisladas de fuentes y originales, sus resultados parciales y la reevaluación sin red se documentan en [FUENTES.md](FUENTES.md); no se han probado CVs privados ni formularios completos.
- Países y estados reconocidos forman un vocabulario finito, no un motor migratorio. Por ahora se reconocen algunos estados habituales; restricciones no reconocidas deben revisarse manualmente. No se deduce permiso laboral de residencia.
- Clasificación y matching son heurísticos, no semánticos ni una garantía ATS. Pueden no entender negaciones, requisitos complejos, equivalencias, traducciones o términos fuera del vocabulario. Se exige abrir anuncio y formulario.
- Los años relevantes confirmados se guardan solo en este dispositivo por perfil; filtros y selección de CV son temporales. No se añaden datos personales al JSON público ni se cambia el esquema de respaldo.
- Una oferta con buen matching puede quedar bloqueada geográficamente. Nunca se etiqueta como verificada por el algoritmo.
- No se prueban envíos reales de ntfy, llamadas reales de Gemini/Ollama, descarga real de Word/PDF ni sincronización GitHub autenticada: se preserva su implementación y no se utilizan secretos.
- Prueba Android realizada en viewport de escritorio; pendiente comprobación en teléfono físico y revisión manual de flujos con CVs privados.
- La validación remota en Actions se comprueba para cada commit de desarrollo publicado. Nada de esto autoriza merge ni producción.
# Integración del chat «Mejoras a Radar 2.0» · 9 de diciembre de 2026

Los acuerdos se incorporan en `radar-empleo-2.0`, sin desplegar ni modificar `main`. Los datos de CV y seguimiento siguen cifrados y separados por perfil en el navegador. Ninguna consulta nueva necesita CVs, cuenta de Mercor, claves de pago ni servicios de IA.

- **Destino directo:** la ficha y la preparación de postulación priorizan el original identificado sobre la copia del agregador, también para Himalayas. La fuente de descubrimiento queda como enlace secundario. Sin identidad comprobada se muestra «destino sin confirmar». Se eliminan parámetros `utm_*`; no se inventa una URL sin referido ni se eliminan parámetros de acceso sin comprobarla.
- **Disponibilidad e identidad:** se distinguen publicación original accesible, misma identidad, solicitudes habilitadas/publicación activa, cierre explícito, otro puesto/portal general y banco de talento. Un HTTP 200, una copia, un formulario genérico o un puesto distinto no bastan. La preselección automática exige evidencia reciente del mismo puesto; las revisiones manuales existentes conservan su atribución. No se envían formularios.
- **Cero gastos adelantados:** BYOD es preferencia, no obligación. Se aceptan declaraciones de gratuidad y equipos gratuitos; se excluyen cobros al candidato, depósitos, cheques para comprar equipos, adelantos reembolsables, envío/aduanas a su cargo y capacitación o verificaciones pagadas. Política desconocida permanece por confirmar. Las negaciones de cobros se evalúan en contexto; esto no certifica la legitimidad de una empresa.
- **Fechas y ranking:** publicación en fuente, publicación original, primera detección en Radar e intento de comprobación son campos distintos. Se muestran fecha exacta y antigüedad; ante discrepancias se prioriza el empleador. La recencia desempata después de la elegibilidad, el encaje y la cobertura. No se infiere la publicación a partir de la primera detección ni se muestran probabilidades de contratación.
- **Mercor directo:** `https://work.mercor.com/explore` aporta JSON público renderizado y un ItemList con URLs oficiales. Se exige estado activo, solicitudes habilitadas, ausencia de borrado/privacidad, trabajo remoto y enlace publicado para el mismo ID. No se adivinan rutas. Restricciones de residencia y demás condiciones geográficas se conservan. Las oportunidades `evergreen`/talento tienen categoría separada. Se consultan hasta seis detalles pertinentes para obtener salario/moneda y fecha original; los bonos de referido no son salario. No se asume USD a partir de `$`. Las vacantes activas comprobadas en este catálogo no se pierden solo por superar diez días de publicación.
- **Expansión honesta:** 27 consultas configuradas: las 21 anteriores, Mercor, Globaltize/Torre, Cyberbacker/Torre y tres portales corporativos de descubrimiento. Los portales que no exponen anuncios extraíbles lo declaran como cobertura parcial, no como ausencia de empleo. `config/fuentes-candidatas.json` conserva 139 referencias identificables de la propuesta de 165; son candidatas o referencias, no 165 conectores. Omni y Cyberbacker siguen en observación para RD. Las fuentes sociales requieren publicaciones públicas o enlaces compartidos, sin acceso a grupos/cuentas privados.

La búsqueda diaria existente utiliza estos conectores y reglas cuando se ejecute el código de esta rama; no se ha cambiado el workflow de producción ni creado una nueva automatización de seis horas. En sitios estáticos no se puede comprobar en tiempo real cada clic: se muestra el último intento y no se inventa una actualización. Los dominios admitidos, bloqueos HTTP, CAPTCHA, paginación y presupuestos de consulta limitan la cobertura.

Para recomprobar un catálogo público anterior con límites explícitos, sin avisos ni escrituras de producción:

```powershell
python buscador/reverificar_catalogo.py --catalogo test-results/mi-catalogo/vacantes.json --destino test-results/mi-recomprobacion --maximo 30 --segundos 180
```

Este comando solo admite catálogos públicos en las rutas de prueba previstas. Conserva las fechas iniciales, reevalúa ambos perfiles y distingue intento reciente de evidencia anterior. No lee respaldos de usuario ni CVs. No certifica de nuevo todas las vacantes por haber cargado el archivo.

Validación: pruebas de reglas y conectores con datos sintéticos, cierres con formulario alternativo, bancos de talento, identidad/estado de Mercor, negaciones de cobros, país/salario original frente a copia, fechas y destinos; regresiones de cifrado/restauración, ambos perfiles y navegación a 978/390 px. Búsqueda real aislada de las seis nuevas consultas: Mercor devolvió 363 registros extraíbles (360 tras deduplicación); Globaltize/Torre y Cyberbacker/Torre devolvieron 30 tarjetas cada una, con coincidencias deduplicadas. Los tres portales corporativos no expusieron vacantes remotas estructuradas en el formato consultado. Esto no equivale a vacantes compatibles listas para postular ni a formularios completados. Los archivos de producción permanecieron intactos, sin notificaciones ni transmisión de CVs.
# Flujo personal y piloto instalable Pro · 9 de diciembre de 2026

El usuario priorizó cerrar la experiencia de Luz y Cristian y preparar la versión instalable antes de ampliar Comunidad. Se conserva la rama de desarrollo y el origen local `http://127.0.0.1:8768/`.

- `docs/application-flow.js` añade copia local del CV desde Postular, sin IA, preservando cada hecho del maestro y las brechas aparte. Reutiliza la copia cuando base/vacante coinciden. La revisión explícita pertenece a una versión concreta y caduca al editar copia, maestro o anuncio. Descargar texto funciona localmente. Las etapas hasta incorporación se conservan; marcar como postulada no reinicia un proceso ya registrado.
- `docs/manifest.webmanifest`, iconos y `app-install.js` preparan instalación con ventana propia y ayuda para PC, Android y iOS. La instalación real depende del navegador. No se ha producido EXE, APK ni paquete de App Store, ni se ha probado un teléfono físico.
- `docs/sw.js` guarda exclusivamente el código de Pro y una proyección del catálogo público. No intercepta bóvedas, respaldos, métodos de escritura, solicitudes con autorización ni APIs externas. No recibe CVs, contraseñas ni claves privadas. Los espacios de caché se separan por ruta de instalación. Los datos privados siguen cifrados en `radar-pro.encrypted.v1`; no cambia la clave de almacenamiento.
- El catálogo sin conexión conserva su fecha y un indicador explícito. No cuenta como búsqueda nueva ni reverificación. Sin internet se pueden abrir los datos cifrados existentes, preparar copias locales, descargar texto, editar seguimiento y exportar un respaldo cifrado. Originales, postulaciones, IA externa y nuevas búsquedas necesitan conexión; Word/PDF requieren sus librerías actuales.
- Una actualización espera acción del usuario y requiere datos bloqueados, sin contraseña escrita, operaciones ni recuperación pendientes. No recarga una sesión desbloqueada para instalar una actualización. La versión anterior de la caché solo se retira después de instalar los recursos nuevos; una instalación incompleta no sustituye la activa.
- `tools/preparar_instalable.py` genera un ZIP de prueba dentro de una carpeta nueva de `test-results`, usando una lista cerrada de assets y catálogo público. Excluye CVs, notas de usuario, bóvedas, respaldos y credenciales. Incluye inicio para Windows/Linux; requiere Python 3.10 o posterior en el primer arranque local. No instala servicios ni tareas de inicio. `tools/abrir_pro.py` mantiene el puerto/origen y comprueba que no pertenezca a otro programa.

El paquete es una instantánea pública: no ejecuta búsquedas en segundo plano por sí solo. El buscador diario existente de main no se modifica. La app móvil necesita un enlace HTTPS accesible desde el teléfono; `127.0.0.1` en un teléfono apunta al propio teléfono. La publicación de producción continúa requiriendo autorización explícita. Cada navegador/dispositivo conserva una copia cifrada independiente; se traslada mediante respaldo cifrado comprobado. Instalar no añade sincronización automática ni sustituye los respaldos.

Pruebas: manifiesto e iconos, proyección sin campos privados, bypass de bóvedas/POST/autorización, separación de caché por ruta, empaquetado seguro, cambio de versión del CV y continuidad del seguimiento. Prueba de navegador en un servidor efímero aislado bajo `/pilot/`, con datos ficticios: ambos perfiles → copia del CV → revisión → descarga → postulación registrada → evaluación/entrevista/oferta/contratación/entrenamiento/incorporación; recarga y respaldo cifrado sin conexión; actualización bloqueada con sesión abierta y aplicada después de bloquear; persistencia tras actualizar y diseño móvil de 390 px. Sin solicitudes web externas. No se enviaron postulaciones reales ni se leyeron CVs de usuario.

Revisión de LinkedIn: la infografía distingue trabajo remoto y home-based, pero esas etiquetas no confirman por sí solas contrato, viajes o elegibilidad RD. El enlace de 25 asistentes virtuales dirige a Remoworkers, donde la ficha consultada el 9 dic 2026 muestra presupuesto fijo de US$1,300 y duración menor de un mes; no confirma el sueldo mensual del post ni identifica aquí un empleador oficial comprobado. Se mantiene como no verificada; no se incorpora como fuente confiable ni se envían datos.
