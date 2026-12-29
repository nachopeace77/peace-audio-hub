# Peace Audio Hub

**Centro de gestión del software de Peace Audio Labs** · Windows y macOS · Designed by Nacho Peace

Programa privado para instalar, actualizar y controlar las versiones de todos los productos de Peace Audio Labs desde un solo lugar.

## Funciones

- **Acceso con contraseña** (la misma de UnityLink Studio). Se verifica en el servidor de UnityLink Studio y solo se pide la primera vez; la sesión queda activa en el equipo hasta que se desinstala el programa. La contraseña nunca se guarda.
- **Biblioteca** con todos los productos, su versión instalada y la última publicada.
- **Instalación y actualización con un clic** desde los instaladores oficiales publicados en GitHub.
- **Actualizaciones**, **Descargas**, **Historial de versiones** (con notas de cada versión) y **Preferencias**.
- **Autoactualización del propio hub.**

## Cómo se añade o actualiza un producto

- **Nueva versión de un producto existente:** basta con publicar la Release en su repositorio de instaladores, como siempre. El hub la detecta sola.
- **Producto nuevo:** se añade su entrada en `catalog.json` (rama `main`). Los hubs ya instalados leen el catálogo desde GitHub, así que el producto aparece sin compilar otro hub.

| Producto | Repositorio de instaladores |
|---|---|
| Unity Vocal Pro | `nachopeace77/unity-vocal-pro` |
| Unity Flow | `nachopeace77/unityflow-releases` |
| Peace Monitor | `nachopeace77/peace-monitor` |
| Unity Session Pro | `nachopeace77/unity-session-pro` |
| UnityLink | `nachopeace77/unitylink-releases` |
| UnityLink Studio | `nachopeace77/unitylink-releases` |

## Compilación

La compilación **solo se ejecuta a mano**, por orden expresa: *Actions → Build Peace Audio Hub → Run workflow*, eligiendo la plataforma (`windows` o `mac`). Subir código al repositorio no compila nada.

Con *Publicar como Release* = `true`, se crea la Release `vX.Y.Z` (versión de `package.json`) con el instalador y el archivo de autoactualización.

## Compilación para Mac (Mac mini, sin GitHub Actions)

1. Copia `scripts/compilar-peace-audio-hub-mac.sh` a la carpeta Descargas de la Mac.
2. En la Terminal: `cd ~/Downloads && bash compilar-peace-audio-hub-mac.sh`
3. El script compila la app universal (Apple Silicon + Intel), la firma ad-hoc, crea `PeaceAudioHub-macOS.dmg` y, solo si escribes `SI`, la sube a la Release de la versión actual con `gh release upload`.

Requisitos: Node.js LTS (nodejs.org), Command Line Tools (`xcode-select --install`) y GitHub CLI con sesión iniciada (`gh auth login`).

## Estructura

```
src/main.js         proceso principal (ventana, IPC, autoactualización)
src/auth.js         inicio de sesión contra UnityLink Studio
src/catalog.js      catálogo y versiones publicadas (GitHub Releases)
src/detect.js       productos instalados y sus versiones
src/installer.js    descarga y ejecución de instaladores
src/renderer/       interfaz
catalog.json        lista de productos
```

Historial de cambios: [CHANGELOG.md](CHANGELOG.md)
