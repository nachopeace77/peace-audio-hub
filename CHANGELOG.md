# Historial de cambios · Peace Audio Hub

## 1.0.8 · 01/01/2027 · Windows y Mac

### Corregido
- Mac: el recuadro «NUEVA VERSIÓN DEL HUB · No se pudo instalar la actualización» aparecía aunque ya estuviera instalada la última versión. La búsqueda de versiones fallaba porque a la app de Mac le faltaba el archivo que indica dónde buscar; ahora el hub lo sabe por sí mismo.
- Si la búsqueda de versiones falla y no se había encontrado ninguna versión nueva, ya no se muestra ningún aviso.

### Cambiado
- Mac: cuando hay una versión nueva del hub, el aviso muestra el botón DESCARGAR, que abre el instalador en GitHub (la app no lleva firma de Apple y no puede actualizarse sola).
- Windows: la actualización automática sigue igual («Reiniciar y actualizar»).

## 1.0.7 · 01/01/2027 · Windows (Mac pendiente)

### Corregido
- Los botones de minimizar, maximizar y cerrar de Windows ya no quedan encima del contenido: ahora tienen su propia franja superior negra, integrada al diseño.
- La barra de desplazamiento blanca de Windows se sustituye por una barra fina dorada sobre fondo negro, que empieza debajo de la franja de los botones.
- El aviso de actualización ya no parte la línea "ACTUALIZACIÓN DISPONIBLE · VERSIÓN" en dos renglones.

## 1.0.6 · 31/12/2026 · Windows

### Corregido
- Al instalar o actualizar un producto, la tarjeta se quedaba en «Instalando…» hasta cerrar el programa recién instalado: el hub esperaba también al programa que el instalador abre al terminar. Ahora espera solo al instalador.
- El programa que el instalador abre al terminar ya no queda abierto como administrador (el instalador pide el permiso de Windows por sí mismo).

### Cambiado
- Logo de Unity Blind Pro en la biblioteca al mismo tamaño y estilo que los demás productos.

## 1.0.5 · 29/12/2026 · compilada para Windows y Mac

### Cambiado
- Etiquetas más legibles en todo el hub («ACTUALIZACIÓN DISPONIBLE», «COLECCIÓN PRIVADA», «INSTALADO», «PLUGIN · VST3 · AU», versiones, estado, historial…): letra más gruesa y un poco más grande, con los mismos colores. Las etiquetas doradas pequeñas usan el mismo dorado sin los extremos oscuros.

### Corregido
- UnityLink Studio volvía a aparecer como desactualizado cada vez que se reinstalaba el hub (al reinstalar se borraba el registro de la versión instalada). Ahora el hub compara la fecha de instalación de UnityLink Studio con la fecha de su última versión publicada, sin depender de ese registro.

## 1.0.4 · 29/12/2026 · compilada para Windows

### Corregido
- El hub tardaba unos 4 segundos en mostrar la ventana al abrir: esperaba una señal de «lista» que en Windows no llegaba. Ahora la ventana se muestra al instante.

## 1.0.3 · 29/12/2026 · compilada para Windows

### Corregido
- El hub abría la primera vez y después no volvía a abrir: si quedaba una copia trabada en segundo plano (sin ventana), las siguientes se cerraban solas. Ahora, al intentar abrirlo, la copia existente muestra su ventana (o la crea si no la tiene), y al cerrar la ventana el hub termina por completo.
- Cerrar el hub ya no intenta instalar una actualización pendiente (podía dejarlo colgado): la actualización del hub se instala solo con «Reiniciar y actualizar».
- Si la actualización automática falla, el hub lo avisa en lugar de quedarse en «Descargando… 100 %».
- La ventana se muestra aunque la interfaz tarde en cargar.

### Añadido
- Registro de diagnóstico (main.log en la carpeta de datos del hub) para encontrar fallos más rápido.

## 1.0.2 · pendiente de compilar (Windows)

### Corregido
- La autoactualización del hub no se aplicaba cuando el hub estaba instalado para todos los usuarios (Archivos de programa). Ahora el instalador siempre instala en Archivos de programa y las actualizaciones piden permiso de administrador y se instalan en el mismo lugar.
- El botón «Reiniciar y actualizar» quedaba cortado dentro de su recuadro.

## 1.0.1 · 29/12/2026 · compilada para Windows

### Cambiado
- Tarjetas de la biblioteca más grandes: la captura de cada producto ocupa más espacio y se ve mucho más de su interfaz.
- La ventana del hub abre un poco más grande (1360 × 900).

### Corregido
- UnityLink Studio aparecía siempre con «Actualización disponible» aunque estuviera al día: su app declara la versión 1.0.0 mientras sus Releases usan la etiqueta de UnityLink (v1.1.x). Ahora el hub usa la versión que registró al instalarlo.
- Mientras un producto se descargaba, desaparecía de «Actualizaciones» y los contadores mostraban «todo al día» e instalados de menos. Ahora sigue en la lista con su barra de progreso y los contadores no cambian.

## 1.0.0 · 29/12/2026 · compilada para Windows

Primera versión.

### Añadido
- Pantalla de acceso con contraseña verificada en el servidor de UnityLink Studio (`link.peaceaudiolabspro.com`). Se solicita solo la primera vez; la autorización queda cifrada en el equipo y se borra al desinstalar.
- Biblioteca con seis productos: Unity Vocal Pro (nuevo), Unity Flow, Peace Monitor, Unity Session Pro, UnityLink y UnityLink Studio, con logos oficiales y capturas de su interfaz.
- Detección de la versión instalada de cada producto (lista de programas de Windows y carpeta VST3).
- Descarga con progreso, cancelación e instalación con permisos de administrador.
- Aviso destacado de actualización, botón «Actualizar todo», búsqueda, historial de versiones con notas, descargas de la sesión y preferencias.
- Catálogo remoto (`catalog.json`): los productos nuevos aparecen sin compilar otro hub.
- Autoactualización del hub desde las Releases de este repositorio.
- Compilación manual (workflow_dispatch) para Windows y macOS.

### Cambiado
- Las actualizaciones se buscan solo al abrir el hub (ya no cada cierto tiempo) o con el botón «Comprobar».
- Recuadro de sincronización más compacto.
- Al abrir el hub aparece un aviso por cada versión nueva disponible.

### Corregido
- Nuevo logo de Unity Vocal Pro con la tipografía de Unity Flow (UNITY en Barlow SemiBold + VOCAL PRO en Barlow Regular).
- Logos de los productos igualados: se recortó el espacio vacío de cada imagen y las letras «UNITY» (y «PEACE MONITOR») tienen ahora la misma altura en todas las tarjetas y en el historial.
- Logo de Peace Monitor: el oficial, sin fondo, en una sola línea («PEACE MONITOR») y con «MONITOR» en el mismo dorado de la marca.
- El aviso de actualización quedaba pegado a las tarjetas de la biblioteca: ahora hay separación entre ambos.
- La etiqueta «NUEVO» no se veía.
- Logos de distinto tamaño en el historial de versiones.
