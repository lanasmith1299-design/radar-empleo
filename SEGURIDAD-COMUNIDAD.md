# Guardado y recuperación de Radar Comunidad

## Qué protege este cambio

Preferencias y seguimiento comunitarios se cifran antes de persistirse en el navegador o descargarse.
No se añaden cuentas, servidores privados, sincronización, CVs ni servicios de pago. No se toca Pro,
su bóveda, sus CVs, sus configuraciones ni la rama `main`. No se despliega producción.

La implementación utiliza Web Crypto del navegador, sin dependencias externas ni algoritmos criptográficos
implementados manualmente. El formato es específico de Comunidad; un respaldo Pro no se admite como importación.
Esto no es una auditoría criptográfica independiente ni una garantía absoluta de seguridad.

## Uso sencillo

1. Primera apertura: elige una contraseña propia con al menos cuatro palabras y veinte caracteres,
   repítela y pulsa **Proteger mis datos**. No reutilices contraseñas de otros servicios.
2. En próximas aperturas: **Desbloquear mis datos** con esa contraseña. Los campos de contraseña se vacían
   después de la operación y no se guardan en localStorage, JSON, logs ni servidores de Radar.
3. Preferencias y cambios de etapa se guardan automáticamente cifrados. Espera el mensaje de confirmación
   antes de cerrar. Si aparece un error, no se presenta como un guardado correcto.
4. Después de cambios importantes: **Descargar copia cifrada**. Verifica la descarga y conserva el archivo
   fuera de los datos del navegador, en un lugar privado. No lo compartas con el grupo ni compartas la contraseña.
5. Para usar otro equipo o recuperar una pérdida: abre **Recuperar mis datos desde una copia**, elige el
   archivo, escribe su contraseña y pulsa **Comprobar archivo de copia**. Revisa el resumen y confirma.
   Cancelar o usar una contraseña incorrecta no sustituye los datos existentes.
6. Al terminar en un equipo compartido: **Bloquear mis datos**. Se ocultan las preferencias y postulaciones
   y se retiran las referencias de sesión a la clave y al estado descifrado. No se promete borrado forense de memoria.

Restaurar sustituye la instantánea comunitaria, no combina dos historiales. Se exige confirmación explícita
y se conserva la copia cifrada anterior cuando existe. Si el archivo pertenece a una copia con otra contraseña,
esa contraseña será la que abra los datos restaurados; la generación anterior puede requerir la contraseña previa.

## Formato, claves y persistencia

- Datos: esquema lógico v1 (`profile`, `tracking`) validado antes de guardar y después de descifrar.
- Contenedor: `app: radar-community`, formato 2, PBKDF2-SHA-256, 600000 iteraciones, salt aleatorio de 16 bytes.
- Cifrado autenticado AES-GCM de 256 bits, IV aleatorio de 12 bytes en cada guardado/descarga. La etiqueta
  detecta contraseña incorrecta, contenido modificado y cambios de cabecera autenticada.
- Cabecera autenticada: aplicación, formato, iteraciones, salt, revisión y fecha; el IV es parámetro de GCM.
- Clave derivada no extraíble, solo en memoria de la sesión. La aplicación no guarda una contraseña recuperable.
  Un gestor de contraseñas del navegador, si el usuario decide usarlo, es una función externa a Radar.
- Claves locales: `radar-community.v2` y `radar-community.v2.previous`. Ambas contienen solo contenedores cifrados.
- Guardados serializados, bloqueo exclusivo de escritura mediante Web Locks y comparación de la instantánea
  esperada antes de escribir. Una pestaña obsoleta no sobrescribe cambios más recientes de otra.
- Se copia la generación previa antes de cambiar la principal. Si falla el espacio, los permisos o el guardado,
  la principal anterior permanece y se informa del error. No se crea una copia vacía para ocultar un fallo.
- Una copia descargada puede incluir cambios en memoria que aún no pudieron guardarse localmente.
- Límites de importación: 4 MiB de estado, hasta 2000 registros, formato/KDF estrictos, tipos y nombres de campo
  validados y rechazo de claves de prototipo peligrosas. No se permite que un archivo fuerce iteraciones arbitrarias.

Se necesita un navegador actualizado con Web Crypto, Web Locks y contexto seguro (HTTPS; localhost para pruebas).
Sin capacidad de escritura segura no se guarda en claro como alternativa. No se instalan módulos ni hay claves API.
Se solicita almacenamiento persistente al navegador si está disponible, pero su concesión no se garantiza.

## Migración y fallos

Solo se lee el piloto comunitario `radar-community.v1`. Tras validarlo, se cifra, descifra para comprobarlo,
se guarda la nueva instantánea y después se retira el original sin cifrar si no cambió. Cierra otras pestañas
del piloto antiguo antes de migrar: esa versión no participa en el bloqueo de escritura nuevo.
Si los datos son inválidos o el guardado falla, no se elimina el original. Nunca se lee almacenamiento Pro.

Si el navegador no permite retirar la copia antigua, la interfaz muestra la advertencia y permite reintentar
retirar una copia idéntica ya protegida. Si contiene cambios distintos, no la borra: puede descargarse cifrada
por separado para decidir qué conservar. No se presenta una copia antigua todavía en claro como totalmente protegida.

Si se daña o desaparece la principal pero existe una generación anterior, se ofrece comprobar y restaurar esa
generación con contraseña y confirmación. Puede faltar el último cambio: no se promete recuperar datos que nunca
se guardaron. La generación anterior validada no se reemplaza por una principal dañada durante esa recuperación.

Cambiar, eliminar o restaurar datos en otra pestaña bloquea una sesión sin cambios pendientes. Si hay cambios
locales pendientes, se advierte del conflicto y se mantiene la posibilidad de descargarlos cifrados.
El navegador puede advertir al cerrar con cambios pendientes; las plataformas móviles no garantizan ese aviso.
Bloquear manualmente con cambios no guardados requiere aceptar expresamente su pérdida o cancelar y descargarlos.
Se intenta bloquear tras 15 minutos sin interacción si no hay cambios pendientes ni operaciones en curso.
Los temporizadores pueden retrasarse en segundo plano; no sustituyen bloquear manualmente.

## Límites que deben quedar claros

- Sin contraseña no hay recuperación ni restablecimiento por correo. La copia cifrada necesita su contraseña.
- Sin copia descargada, borrar datos del navegador, perder el dispositivo o desinstalarlo puede eliminar ambas
  generaciones. No hay sincronización entre dispositivos ni garantía de una descarga efectivamente conservada.
- Una contraseña predecible sigue siendo débil aunque el cifrado sea correcto. No se promete resistencia ilimitada
  frente a alguien que obtiene el archivo e intenta adivinar la contraseña sin conexión.
- El cifrado en reposo no protege contra malware, extensiones maliciosas, capturas, una sesión desbloqueada ni
  código comprometido mientras se usa la app. No se puede prometer eliminación física de datos antiguos del disco.
- Pro conserva su implementación actual: su almacenamiento local y sus respaldos en claro no se cifran con este cambio.
- Un subdirectorio no crea un origen de seguridad diferente. Antes de distribuir Comunidad, separar su alojamiento
  del origen de Pro y hacer una revisión de seguridad. No se crea ese alojamiento ni se cambian dominios en este trabajo.
- La CSP comunitaria limita scripts, estilos y conexiones al propio origen, bloquea formularios sin manejador y objetos
  incrustados; no sustituye validación, auditoría ni aislamiento de origen. Los enlaces a empleadores siguen siendo externos.
- El tema visual es una preferencia no secreta compartida en `radar.theme`; no está dentro de la bóveda.

## Pruebas

```text
node --test tests/*.test.cjs
python -m unittest discover -s tests -p 'test_*.py'
node --check docs/community/storage.js
node --check docs/community/protection.js
```

Con Edge/Playwright y servidor local en 8765:

```text
node tests/community-browser-smoke.cjs
node tests/community-recovery-browser.cjs
node tests/browser-smoke.cjs
```

Se prueban migración, clave no extraíble, nonce nuevo, cifrado/descifrado, manipulación, contraseña errónea,
rechazo de respaldos Pro y datos corruptos, falta de espacio, conservación del último estado guardado,
guardados rápidos, conflictos, restauración sin sobrescritura previa a confirmar, cancelación y recuperación
de una principal dañada. En navegador se descargan/restauran copias ficticias, se abren dos pestañas reales,
se simula una cuota agotada y se comprueba que contraseñas/seguimiento no salen en peticiones de red.
Los tests no usan datos reales ni publican copias: todo archivo generado va a `test-results/`, ignorado por Git.

La validación de escritorio y tamaño Android no sustituye pruebas en Android/iOS físicos, navegadores antiguos,
Linux, gestores de contraseña reales ni una revisión independiente de seguridad antes de distribuir el piloto.
