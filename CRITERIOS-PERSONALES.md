# Búsqueda personal y app local - 15 diciembre 2026

Se aplica exclusivamente en la rama `radar-empleo-2.0`. No cambia main, GitHub Pages,
la edición Comunidad ni las automatizaciones de producción. No se envían solicitudes.

## Reglas actuales

- Luz y Cristian se evalúan por separado. Operaciones, coordinación, formación,
  onboarding, liderazgo y supervisión se admiten cuando la experiencia individual lo respalda.
- Llamadas administrativas solo en supervisión o niveles superiores. Un título de Lead
  no permite convertir trabajo personal de agente telefónico en llamadas administrativas.
  Cuando el anuncio no distingue las funciones, la clasificación conserva la duda.
- Base fija objetivo USD 1,400-2,500 por persona; se aceptan importes superiores.
  OTE/comisiones no son base fija. La conversión horaria exige horas garantizadas
  y usa tarifa por horas semanales por 52/12. Moneda o periodicidad desconocidas
  siguen pendientes. Un rango cuyo mínimo queda bajo el objetivo requiere confirmación.
- Se acepta RD o una región amplia sin exclusión de RD, según los criterios personales.
  No se ignoran listas cerradas de países, exclusiones expresas ni permisos obligatorios.
  Esta excepción regional no modifica el motor general de Comunidad.
- Novedades hasta 7 días: se prioriza la fecha del original frente a la del agregador.
  Las publicaciones antiguas quedan conservadas. La vista «Compatibles recientes»
  es preliminar y no certifica los originales ni las brechas del CV.
- LinkedIn: contador desconocido o mayor de 50 fuera de la preselección automática
  principal. El contador público no acredita solicitudes completadas. No se añade
  una API ni scraping autenticado de LinkedIn; se conservan enlaces públicos revisados.

## Datos y actualización

`docs/personal-criteria.js` migra las reglas una sola vez al normalizar los perfiles
desbloqueados. Conserva las reglas anteriores y el mínimo horario anterior dentro
del perfil cifrado. El nuevo objetivo mensual reemplaza el mínimo horario antiguo;
los CVs, fotos, biblioteca multimedia, paquetes y seguimientos no se reescriben.
Las reglas anteriores pueden consultarse en Ajustes. La experiencia personal
permanece exclusivamente en el CV del usuario y no se incorpora al código público.

La app ofrece refrescar solo el catálogo público y vuelve a intentarlo al recuperar
la conexión. Esto no ejecuta una búsqueda ni guarda cambios en la bóveda. Mantiene
el origen `http://127.0.0.1:8768/`. La actualización de código requiere bloquear los
datos y activar «Actualizar Radar»; no se fuerza una recarga con datos desbloqueados.

El servidor admite un catálogo aislado en `test-results` y lo vuelve a leer en cada
solicitud. Un archivo incompleto devuelve 503, permitiendo conservar la caché anterior.
Solo escucha en 127.0.0.1 y no sirve CVs, respaldos, bóvedas ni carpetas privadas.
El paquete portátil lleva únicamente código y catálogo público. No es una búsqueda
diaria automática nueva; no se ha modificado la tarea diaria que corre en main.

## Comprobación real de fuentes

Una ejecución aislada consultó Himalayas, Scale Army, SupportYourApp, Pavago,
HireHawk, Globaltize/Torre y Mercor. Hubo 669 registros conservados antes de añadir
un original adicional, con límites de consultas y detalles. No son 669 ofertas aptas.
Se conservó el catálogo anterior y se reevaluó con las nuevas reglas sin borrar historia.

Se comprobaron además originales de Motum, TalentCross y Simple Life App. El formulario
de Motum respondió con campos visibles; el de TalentCross devolvió 403. La fecha del
JobPosting de TalentCross es septiembre, aunque el agregador lo presenta como reciente.
Motum figura en la fuente desde octubre; no se etiqueta como novedad. Simple Life App
no publica salario en su anuncio. No se presenta ninguna de estas comprobaciones como
contratación probable, validación de todas las condiciones ni formulario enviado.

El catálogo real y las páginas descargadas permanecen en `test-results`, excluido de
Git. Los originales bloqueados y los datos que el empleador no publica siguen señalados.
La revisión pública del original no prueba que el perfil cumpla todos los requisitos.

## Validación

Pruebas Python: llamadas administrativas/frente telefónico, moneda, períodos, OTE,
horas garantizadas, países, títulos, identidad de portales y cierre explícito;
catálogo público dinámico, rutas privadas y recuperación ante actualización incompleta.

Pruebas Node: migración idempotente que conserva CVs y seguimientos separados, reglas
anteriores y campos personalizados; excepción regional acotada y exclusiones intactas.
Regresiones existentes de cifrado, recuperación, fotos, multimedia y proyección pública.

`tests/personal-search-browser.cjs` usa exclusivamente datos ficticios y un puerto
temporal: comprueba migración, supervisión administrativa, refresco público con
cifrado idéntico, ambos perfiles y bloqueo/desbloqueo, sin solicitudes externas.
`tests/pwa-flow-browser.cjs` comprueba el ciclo de actualización, uso sin conexión,
respaldo cifrado y seguimiento hasta incorporación. No se accede al navegador real
ni se solicita la contraseña del usuario.
