# Historial de cambios · Peace Audio Hub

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
