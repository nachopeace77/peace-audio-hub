# Historial de cambios · Peace Audio Hub

## 1.0.0 · pendiente de compilar (Windows)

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
- Las actualizaciones se buscan solo al abrir el hub (ya no cada cierto tiempo) y con el nuevo botón de actualización manual junto al estado del sistema.
- Al abrir el hub aparece un aviso por cada versión nueva disponible.

### Corregido
- Logo oficial de Unity Vocal Pro (horizontal, fondo transparente).
- Nuevo logo de Unity Flow con la tipografía de la serie Unity (Barlow SemiBold), igual que Unity Vocal Pro.
- Logos de los productos igualados: se recortó el espacio vacío de cada imagen y las letras «UNITY» (y «PEACE MONITOR») tienen ahora la misma altura en todas las tarjetas y en el historial.
- Logo de Peace Monitor: el oficial, sin fondo, en una sola línea («PEACE MONITOR») y con «MONITOR» en el mismo dorado de la marca.
- El aviso de actualización quedaba pegado a las tarjetas de la biblioteca: ahora hay separación entre ambos.
- La etiqueta «NUEVO» no se veía.
- Logos de distinto tamaño en el historial de versiones.
