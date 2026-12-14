# Radar Pro: prueba personal en Android

Enlace exclusivo del piloto:
https://radar-pro-android-prueba-1211.lana-smith-1299.chatgpt.site

El sitio requiere la misma cuenta de ChatGPT que lo creó. No está abierto a la
comunidad. Esta publicación es independiente de GitHub Pages y de `main`.

## Instalar

1. En el celular abre el enlace directamente en **Chrome**, sin modo incógnito.
   Si se abre dentro de otra app, copia el enlace y pégalo en Chrome.
2. Entra con tu cuenta de ChatGPT si lo solicita. Espera a que cargue Radar.
3. Pulsa **Instalar Radar** y confirma. También puedes abrir el menú **⋮** de
   Chrome y elegir **Instalar y crear acceso directo → Instalar** (en otras
   versiones, **Añadir a pantalla de inicio → Instalar**). El nombre puede
   variar ligeramente según Chrome y el teléfono.
4. Abre Radar desde su nuevo icono. La primera carga necesita conexión.

Referencia de instalación: [Ayuda de Chrome para Android](https://support.google.com/chrome/answer/9658361?co=GENIE.Platform%3DAndroid&hl=es).

## Recuperar tus CVs, fotos y seguimientos

Si el icono muestra **ERR_FAILED**, abre en Chrome el [enlace de reparación](https://radar-pro-android-prueba-1211.lana-smith-1299.chatgpt.site/recuperar),
pulsa **Reparar apertura de Radar** y luego **Abrir Radar Pro**. Mantiene la
instalación y el almacenamiento privado; no hace falta borrar Chrome ni reinstalar.
Después vuelve a abrir el icono. Si Radar ofrece una actualización, guarda y
bloquea tus datos antes de activarla.

1. En la Pro de la PC, guarda los cambios y pulsa **Descargar respaldo cifrado**.
2. Pasa ese archivo al celular por un medio privado, por ejemplo un cable USB.
   No hace falta adjuntarlo al chat ni compartir la contraseña.
3. En Radar del celular abre **Recuperar o combinar un respaldo**. No necesitas
   crear un perfil vacío antes. Selecciona el archivo en **Archivo de respaldo Pro**.
4. Escribe la contraseña de ese respaldo y pulsa **Comprobar respaldo cifrado**.
5. Comprueba el resumen de Luz y Cristian, marca la confirmación y pulsa
   **Confirmar restauración**. Verifica ambos perfiles antes de borrar una copia.

Los CVs y las fotos se descifran localmente en ese navegador. El enlace contiene
solo código y vacantes públicas. Cada dispositivo conserva su copia cifrada:
instalar la app no sincroniza automáticamente los cambios de la PC y el celular.
En la prueba usa respaldos cifrados para trasladar cambios y conserva el origen
como copia hasta comprobar el destino.

## Comprobación en el teléfono

Para presentaciones y notas de voz utiliza **Audios y videos**. Tienen un respaldo
multimedia propio, distinto del respaldo de CVs. Consulta [MULTIMEDIA.md](MULTIMEDIA.md)
para guardarlos, vincularlos a una vacante y trasladarlos entre PC y Android.

- Abre los CVs de Luz y de Cristian y comprueba sus fotos opcionales.
- Descarga un CV en PDF y Word y ábrelo en el celular.
- Bloquea y desbloquea los datos con la contraseña local.
- Tras una carga completa con conexión, cierra Radar, activa modo avión y vuelve
  a abrirla. Comprueba CVs y seguimiento; para enviar postulaciones o buscar
  novedades se necesita internet.

La validación automática usa datos ficticios. La instalación física y las
descargas en el teléfono quedan pendientes de esta prueba del usuario.
El enlace HTTPS cargó las 5,309 ofertas en la comprobación automática, pero
su acceso temporal no autorizó el componente de instalación del navegador.
Esa parte debe comprobarse con la sesión normal del propietario en Chrome;
no se abrió el sitio al público para omitir la protección.

## Límites del piloto

- Es una app web instalable; no requiere APK ni Play Store.
- El catálogo conserva la búsqueda del **9 de diciembre de 2026**: 5,309 anuncios,
  con 6 partes verificadas antes de mostrarlo. No es una búsqueda nueva del día.
- El enlace no ejecuta búsquedas en segundo plano ni envía postulaciones.
- El respaldo de Pro de la PC no cambia al recuperarlo en el teléfono.
- Borrar los datos de Chrome puede eliminar la copia local; instalar no sustituye
  los respaldos.

Preparación reproducible: `tools/preparar_android.py`; carga compatible con los
catálogos anteriores y las partes estáticas: `docs/public-feed.js`. El código
de desarrollo permanece en `radar-empleo-2.0`; la publicación usa un repositorio
de alojamiento independiente y no cambia la versión vieja.
