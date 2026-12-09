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
Comunidad. El enlace HTTPS móvil y las pruebas físicas siguen pendientes.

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
