# Radar Pro y Radar Comunidad — piloto 2.0

## Decisión de producto

Pro significa herramientas avanzadas, no una suscripción obligatoria. Conserva todas las funciones
de Luz y Cristian, incluida IA opcional local, CVs, reglas, bóveda, respaldos y fases de postulación.
La edición Comunidad usa la misma búsqueda pública, pero tiene su propia pantalla y almacenamiento.
No se modifica `main` ni se despliega ninguna de las dos ediciones sin autorización.

La comunidad incluye personas que trabajan desde diferentes países y planean mudarse a República Dominicana.
Su objetivo no es solo encontrar empleo remoto en RD: también necesitan evaluar desde dónde pueden comenzar.
No se trata de asumir que toda persona de mayor edad busca puestos junior o carece de experiencia.

## Alcance implementado

- Ruta independiente `/community/` desde el servidor de prueba; enlace desde Pro.
- Interfaz de letra grande (18 px), controles de al menos 50 px, texto directo, temas claro/oscuro/sistema y pasos cortos.
- Un dato inicial obligatorio: país desde el que se trabajaría ahora. Destino de mudanza: RD.
- Países habituales con nombres en español y una opción de otro país con nombre en inglés; vocabulario geográfico finito, por ampliar según los miembros del piloto.
- Área, años relevantes (no edad), mínimo USD/h y medio tiempo publicado como preferencias opcionales.
- Se aceptan puestos con experiencia y liderazgo aunque estén excluidos por las reglas personales de Pro.
- Sin fecha de nacimiento, edad, datos de pensión, nombre, CV, cuenta de IA, token de GitHub ni instalación de modelos.
- Etapas: interés, postulación, evaluación, entrevista, oferta, contratación, entrenamiento, incorporación, rechazo y descarte.
- Primera aparición en Radar, última comprobación y fecha de publicación del empleador se muestran por separado, en hora RD.
- Carga progresiva de 20 tarjetas, sin límite artificial de ofertas: en las pruebas hay 60 resultados y se cargan por grupos.
- Una pregunta preparada sobre continuidad del puesto tras mudarse, para solicitar confirmación al empleador.

## Países admitidos no equivale a traslado autorizado

Se calculan por separado elegibilidad desde el país actual y desde RD. Un anuncio restringido a EE. UU.
no se recomienda para una mudanza a RD solo porque el candidato sea estadounidense o trabaje remoto.

Hay dos etiquetas distintas:

1. **Ambos países incluidos**: la ubicación publicada incluye expresamente los dos.
2. **Alcance global anunciado**: el anuncio original declara Worldwide / trabajar desde cualquier parte, sin restricciones detectadas incompatibles.

En ambos casos la continuidad del contrato al mudarse queda **no confirmada**: el software no puede
autorizarla por el empleador, comprobar la situación personal migratoria, interpretar la pensión ni
garantizar que salario, impuestos, horarios o modalidad contractual se mantengan. No se recomienda
ocultar la ubicación ni usar VPN para evadir restricciones. No se automatizan mensajes a empleadores.

Solo se muestran anuncios con evidencia original de trabajo remoto y ámbito geográfico, comprobación
reciente (48 h), descripción suficiente, sin señal de cierre y que pasan las preferencias declaradas.
Los anuncios incomprobables no generan una cola de tareas de la comunidad. No se inventan 50 ofertas diarias.
Sin CV, esta edición **no ofrece evaluación integral del encaje profesional** ni garantiza cumplir
licencias, formación u otros requisitos personales. Presenta los requisitos originales en cada ficha.

## Catálogo y búsqueda

`buscador/community.py` proyecta únicamente campos públicos en `docs/data/comunidad.json`, generado
al ejecutar el buscador actualizado. Excluye explícitamente perfiles, evaluaciones individuales, CVs,
tokens y seguimiento. La página comunitaria solo consulta este catálogo; nunca descarga la bóveda.
No se crea un catálogo ficticio ni se ejecuta una búsqueda real durante los tests.

Las consultas comunitarias adicionales son worldwide remote, part time remote, remote consultant y
remote advisor en Himalayas. No se incrementan las cuatro consultas de Remotive.
Hay hasta 20 comprobaciones adicionales de candidatos comunitarios por ejecución, configurables con
`RADAR_MAX_COMUNIDAD`; no heredan las exclusiones personales de Luz/Cristian. El tiempo consumido por
estas consultas no resta el presupuesto temporal de comprobación Pro. La ejecución global conserva
el timeout del workflow. Estas son comprobaciones limitadas, no una garantía de cobertura universal.

No se amplían países permitidos solo porque una persona planea mudarse. Ante contradicciones o ausencia
de evidencia, no se presenta el anuncio como compatible. El catálogo actual no tiene cobertura universal
de todas las fuentes o sectores y los ATS admitidos siguen siendo los documentados en `RADAR-2.md`.

## Privacidad y persistencia real del piloto

`radar-community.v2` y `radar-community.v2.previous` contienen exclusivamente datos comunitarios cifrados.
El piloto anterior `radar-community.v1` se migra después de validar y guardar una copia cifrada recuperable.
No se migra ni se importa nada de Pro ni se lee `radar-libre.v1`.
Solo el tema visual puede compartirse mediante `radar.theme`. No hay red para IA ni un backend con CVs.
Las preferencias y las etapas de cada navegador no se envían al repositorio ni a otra persona.

El guardado automático cifra preferencias y etapas con AES-256-GCM, clave derivada con PBKDF2-SHA-256
(600000 iteraciones), salt de 16 bytes y nonce nuevo de 12 bytes por guardado. La clave de sesión no es
extraíble y se conserva solo en memoria; Radar no guarda ni envía la contraseña. La interfaz requiere
desbloquear los datos y permite descargar/restaurar copias cifradas con confirmación antes de sustituir datos.
Se mantiene una generación anterior cifrada y se detectan conflictos entre pestañas. Ver
[seguridad y recuperación](SEGURIDAD-COMUNIDAD.md) para los detalles y límites.

**Limitaciones importantes:** no hay sincronización ni cuentas. La copia anterior del navegador no es
un respaldo externo: borrar sus datos puede eliminar ambas. Hay que descargar una copia y conservar su
contraseña. Si se olvida, no podemos recuperar el contenido. No se protege una sesión desbloqueada frente
a software malicioso ni a alguien con acceso al dispositivo. Comunidad sigue sin guardar CVs.
Un enlace estático compartido no restringe acceso a un grupo: esta edición todavía no implementa invitaciones
ni control de acceso. El catálogo contiene únicamente datos públicos de vacantes.

La separación entre claves Pro y Comunidad no es aislamiento de origen: si se alojan en el mismo dominio,
una vulnerabilidad en código de ese origen podría alcanzar otros datos del navegador. Antes de compartir
la edición comunitaria se recomienda un origen diferente para su alojamiento, sin desplegarlo todavía.
Este cambio no cifra el almacenamiento local ni los respaldos históricos de Pro: no los modifica.

Antes de compartir un piloto estable con miembros reales, revisar el modelo de amenazas, realizar una
revisión de seguridad independiente, probar usabilidad/recuperación con el grupo y sus países reales,
y acordar una política de distribución/privacidad y alojamiento separado.
No hay instaladores, publicación en tiendas ni PWA offline implementados en este cambio.
Tampoco se pretende ejecutar la búsqueda diaria en el teléfono: sigue siendo responsabilidad del servidor.

## Validación

```text
python -m unittest discover -s tests -p 'test_*.py'
node --test tests/*.test.cjs
node --check docs/community/community.js
```

Los tests cubren: evaluación de ambos países, Worldwide sin inventar aprobación de traslado, exclusiones,
caducidad, evidencia original, preferencias, independencia de edad/pensión y reglas Pro, y proyección
del catálogo sin campos privados. El flujo Python comprueba un puesto senior excluido de Pro pero admitido
para comprobación comunitaria. No escribe datos de prueba en el repositorio: todo va a un directorio temporal.

`tests/community-browser-smoke.cjs`, con Edge/Playwright disponibles, comprueba escritorio 1440×1000 y
móvil 390×844, 60 ofertas ficticias, carga por grupos, persistencia hasta entrenamiento, temas, aislamiento
de claves Pro, ausencia de peticiones a bóveda/perfiles personales y ausencia de errores JS/desbordamiento.
También se vuelven a ejecutar las pruebas visuales Pro. Ninguna prueba usa CVs o credenciales reales.

`tests/community-storage.test.cjs` verifica cifrado autenticado, clave no extraíble, nonce nuevo, datos
antiguos, rechazo de archivos manipulados/Pro, errores de cuota, orden de guardados, conflictos y recuperación.
`tests/community-recovery-browser.cjs` comprueba migración, descarga real de una copia ficticia cifrada,
contraseña incorrecta, cancelación, restauración confirmada, copia local dañada, dos pestañas reales y
fallo simulado de almacenamiento con rescate de cambios aún no guardados. Comprueba que contraseñas y
datos de seguimiento no aparecen en peticiones de red.

Próximos pasos requieren validación de producto y autorización de distribución, no un despliegue automático.
