# Biblioteca privada de audios y videos

Cada perfil dispone de **Audios y videos** para guardar grabaciones existentes,
reproducirlas, descargarlas y, cuando el navegador lo permite, compartir un
archivo mediante el menú del dispositivo que abre el usuario.

## Guardar y reutilizar

1. Elige Luz o Cristian y abre **Audios y videos**.
2. Indica título e idioma. En **Usar para**, elige **CV maestro / presentación
   general** o **Una vacante específica**.
3. Elige el CV relacionado y la vacante, si corresponde. Añade notas o un guion.
4. Selecciona tu archivo ya grabado; se cifra y guarda en ese navegador.
5. En **Postular** aparecen las presentaciones generales y las vinculadas a esa
   vacante. Tú eliges cuál descargar o adjuntar.

**Editar datos** cambia título, idioma, notas y vínculos conservando la grabación.
La biblioteca no genera automáticamente voces o videos adaptados ni graba
el micrófono o la cámara.

## Trasladar la biblioteca

1. En el perfil de origen pulsa **Descargar respaldo multimedia**. Para un grupo
   concreto, marca **Incluir en la selección para respaldo → Respaldar selección**.
2. Conserva el archivo `.radarmedia` y la contraseña actual de Pro con la que se
   exportó. Pasa el archivo al otro equipo por un medio privado.
3. En el destino abre Pro y desbloquea o recupera sus datos. En **Audios y videos
   → Recuperar audios y videos en este dispositivo**, elige el archivo, introduce
   su contraseña y pulsa **Comprobar respaldo multimedia**.
4. Revisa el resumen, marca la confirmación y pulsa **Confirmar recuperación
   multimedia**. Se conservan los CVs y seguimientos existentes.

Este respaldo contiene los archivos cifrados y sus registros del perfil activo
o de la selección. Para trasladar ambas bibliotecas exporta cada perfil. El
respaldo habitual de CVs conserva las referencias, pero no incluye los archivos
de audio/video: la interfaz señala cuáles faltan en el dispositivo de destino.
La recuperación multimedia confirmada permite volver a añadir material quitado;
una combinación ordinaria de datos conserva sus marcas de eliminación.

## Privacidad y límites

- Los archivos se cifran con AES-GCM y se guardan en IndexedDB, fuera del almacén
  de CVs. Cada archivo tiene una clave e identidad propias vinculadas al perfil;
  sus claves, nombres y vínculos viven dentro de la bóveda cifrada.
- No se publican archivos personales ni claves con el código o el sitio. No se
  cargan al servidor ni se envían a una IA.
- Descargar o compartir crea una copia normal para adjuntarla a una postulación.
  El respaldo `.radarmedia` permanece cifrado.
- Hasta **100 MB por archivo**, **200 registros por perfil**, **500 MB por
  respaldo multimedia**. Para bibliotecas mayores exporta selecciones pequeñas.
  El espacio disponible depende del dispositivo.
- Formatos: MP3, M4A, WAV, OGG, WebM, MP4 y MOV. La reproducción depende de los
  códecs del navegador; descargar permite usar otro reproductor. No se convierte
  ni comprime automáticamente el material.
- Se puede reproducir sin conexión una vez guardados la app y los archivos.
  El piloto HTTPS privado todavía requiere probar su instalación con la sesión
  normal del propietario en un teléfono real.
- Los dispositivos conservan copias propias. No hay sincronización automática
  ni enlaces públicos de presentaciones. Borrar datos del navegador puede borrar
  la biblioteca; conserva su respaldo.
- Las cargas se cifran en memoria. Se probó con archivos ficticios pequeños;
  falta comprobar tamaño y códecs de los videos reales en el teléfono. No se
  accedió a videos de otros chats.

## Pruebas

`tests/private-media.test.cjs` y `tests/media-browser.cjs` comprueban cifrado,
separación de perfiles, reproducción real de WAV/WebM ficticios, edición de
vínculos, descarga exacta, uso offline, recuperación en un navegador nuevo,
contraseña incorrecta, archivos dañados/incompletos, referencias sin archivo,
eliminación y recuperación confirmada, reversión por fallo de guardado y bloqueo
durante una carga pendiente. También pasó el flujo personal de la PWA.
