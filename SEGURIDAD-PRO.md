# Protección local de Radar Pro 2.0

La rama 2.0 cifra perfiles, CVs, postulaciones, notas, paquetes y configuración
privada antes de guardarlos en el navegador. No se ha actualizado producción ni
se han utilizado CVs reales para desarrollar o probar esta protección.

## Abrir, migrar y bloquear

La app comienza bloqueada. Si existe `radar-libre.v1`, el usuario crea una
contraseña de al menos cuatro palabras y veinte caracteres. Se comprueba la
estructura de ambos perfiles, se cifra, se descifra de prueba y se verifica que
el navegador conservó la copia cifrada antes de retirar la copia antigua.
Una contraseña incorrecta, datos corruptos, un fallo de espacio o una migración
concurrente no provocan una sustitución por datos vacíos.

Los datos cifrados quedan en `radar-pro.encrypted.v1` y una generación anterior
en `radar-pro.encrypted.v1.previous`. Las claves de Comunidad siguen separadas.
El token de sincronización antiguo, si existe, se traslada a la configuración
cifrada después de desbloquear y solo se retira su copia antigua si se confirmó
el guardado. Los fallos al retirar una copia sin cifrar se muestran expresamente.
Una copia antigua diferente se conserva y requiere revisión/importación explícita.

Al bloquear se retiran los CVs, notas, resultados y credenciales de las referencias
de la sesión y de la pantalla. No se conserva una contraseña para desbloquear
automáticamente. Los borradores pendientes necesitan guardarse antes: si el
usuario decide descartarlos al bloquear, la app pide confirmación. Las copias
cifradas conservan el estado guardado de la sesión, incluidos cambios en memoria
pendientes de persistir, pero no los campos del editor que todavía son borradores.

## Formato y cifrado

El sobre usa `app=radar-pro`, `format=1`, PBKDF2-SHA-256 con 600000 iteraciones,
sal aleatoria de 16 bytes y AES-256-GCM con IV aleatorio de 12 bytes por escritura.
Los metadatos de formato, sal, revisión y fecha se autentican como datos asociados.
La clave derivada no es exportable y se mantiene en memoria durante la sesión.
Se usa [Web Crypto para cifrar](https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/encrypt)
y [derivar claves](https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/deriveKey).

Se requiere HTTPS o localhost, Web Crypto y Web Locks. Si falta una capacidad,
no se activa un guardado alternativo sin cifrar. Los cambios se serializan y se
comparan con la versión cifrada que abrió cada pestaña. Una pestaña con cambios
pendientes no sobrescribe silenciosamente una versión más reciente de otra.
Si hay borradores, se mantienen abiertos al detectar el conflicto y se avisa de
que no están incluidos en los respaldos hasta guardarlos.

El límite de entrada es 12 MB y el de datos Pro es 8 MB. El espacio disponible
en localStorage puede ser menor, sobre todo al conservar dos generaciones. Si
se agota, la app conserva la última copia válida, mantiene los cambios de sesión
en memoria y permite descargar un respaldo cifrado. No se recortan CVs para caber.

## Copias y recuperación

La importación del archivo antiguo se comprueba también en navegador con dos
perfiles ficticios: seleccionar archivo, crear contraseña, previsualizar sin
escribir, confirmar, conservar CVs y etapas por perfil, descargar copia cifrada
y bloquear/desbloquear. La prueba `tests/pro-import-browser.cjs` usa un contexto
aislado y exige cero solicitudes externas durante ese flujo. No lee respaldos
del usuario. Se retiran los enlaces de Google Fonts de Pro; el diseño ya utiliza
fuentes del sistema mediante su hoja de estilo local. Las integraciones externas
opcionales siguen requiriendo su configuración y uso explícito.

Para repetir la prueba con Edge y Playwright disponibles y un servidor local
abierto: `node tests/pro-import-browser.cjs http://127.0.0.1:8768`.
La dirección local solo funciona en la PC donde se ejecuta ese servidor; no es
un despliegue web ni sincroniza el almacenamiento de la versión estable.

`Descargar respaldo cifrado` genera un archivo JSON que contiene el sobre cifrado.
La clave Gemini y el token GitHub se excluyen de la copia exportada; los CVs y el
seguimiento permanecen dentro del cifrado. El formato interno de datos continúa
en versión 1. La versión 2.0 puede importar respaldos antiguos sin cifrar mediante
una comprobación y confirmación; la versión estable antigua no abre el nuevo sobre.

Un archivo o la generación anterior del navegador se descifra y valida antes de
mostrar una vista previa con cantidades por perfil. No se restaura nada antes de
confirmar. Con una sesión abierta, la importación combina por fechas y conserva
las credenciales y contraseña actuales. Con la sesión bloqueada, se restaura la
copia comprobada y se conserva una generación cifrada anterior. Una copia inválida
o una contraseña incorrecta no cambia el almacenamiento.

La normalización de valores por defecto al abrir no genera otra escritura que
pueda pisar la generación anterior. Consultar una postulación tampoco crea paquetes
vacíos ni falsos cambios pendientes. Se corrigió el caso de una vacante manual con
seguimiento antiguo que podía reponer una etapa anterior después de editarla.

## Límites y privacidad

- El almacenamiento local cifrado no sincroniza dispositivos. Se puede trasladar
  un respaldo cifrado a otro navegador compatible y usar su contraseña.
- La sincronización GitHub existente sigue siendo opcional y requiere configuración
  explícita desde el origen oficial. Ninguna prueba envía datos a GitHub, IA o ntfy.
- El cifrado protege datos guardados y copias mientras están bloqueados. Una página
  comprometida, una extensión con permisos o un equipo comprometido puede acceder
  a una sesión desbloqueada. La clave no exportable no impide esos accesos.
- No se pueden retirar automáticamente CVs ya descargados, copias antiguas externas,
  datos del portapapeles ni copias previas creadas por el navegador o el sistema.
- No existe recuperación de una contraseña olvidada. Conservar contraseña y respaldo.
- No es una auditoría externa ni una garantía de seguridad absoluta. No se incorporan
  servicios pagos, claves de API obligatorias ni CVs reales al repositorio.

## Verificación y demostración

Pasaron 39 pruebas Python y 35 Node, incluidas nueve de persistencia Pro y la
prueba de exportación/restauración real de la app. Se probaron también migración,
contraseña incorrecta, copia dañada, confirmación/cancelación, copia anterior,
dos pestañas, cuotas y separación de perfiles en Edge con datos ficticios.
Comunidad conserva sus pruebas de recuperación independientes. Las pruebas móviles
son emulación del navegador, no verificación en dispositivos Android/iOS físicos.

El exportador admite `--protegido` para una demostración con perfiles anónimos y
CVs ficticios. Se publica en un origen independiente, privado y exclusivo del
propietario. El problema previo de credenciales vencidas se resolvió al recibir
un vencimiento válido; no se modificaron relojes ni se eludieron comprobaciones.
El sitio privado de pruebas contiene solamente recursos ficticios permitidos por
la lista del exportador. No contiene el archivo de bóveda, CVs reales ni respaldos.

Abrir el HTML directamente desde el disco ahora muestra una explicación en vez de
dejar la pantalla de carga. La app debe usarse desde su dirección HTTPS o servidor
local. Se ajustó la impresión para evitar la cabecera fija y mejorar el contraste.
