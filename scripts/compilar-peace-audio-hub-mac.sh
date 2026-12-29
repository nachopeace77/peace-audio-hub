#!/bin/bash
# ============================================================================
#  Peace Audio Hub · Compilación para macOS (Mac mini Apple Silicon)
#  Peace Audio Labs · Designed by Nacho Peace
#
#  Uso (desde la Terminal):
#     cd ~/Downloads
#     bash compilar-peace-audio-hub-mac.sh
#
#  Qué hace:
#   1. Comprueba que estén Node.js, git y gh (GitHub CLI con sesión iniciada).
#   2. Descarga una copia limpia del código de peace-audio-hub en Descargas.
#   3. Compila la app universal (Apple Silicon + Intel) y la firma ad-hoc.
#   4. Crea el instalador .dmg y el .zip + latest-mac.yml (avisos de versión).
#   5. Te pregunta "SI" antes de subir nada a GitHub.
#   6. Sube los archivos de Mac a la Release de la versión (gh release upload).
#
#  No usa sudo, no cambia código, no hace commit ni push.
#  Todo queda registrado en Descargas (PeaceAudioHub-mac-AAAAMMDD-HHMMSS.log).
#  Si algo falla, se detiene y te dice en qué paso.
# ============================================================================

# Mantener la Mac despierta mientras compila
if [ -z "$PAH_CAFFEINATED" ]; then
  export PAH_CAFFEINATED=1
  exec caffeinate -dimsu /bin/bash "$0" "$@"
fi

set -euo pipefail

REPO="nachopeace77/peace-audio-hub"
BASE="$HOME/Downloads"
WORK="$BASE/peace-audio-hub-build"
LOG="$BASE/PeaceAudioHub-mac-$(date +%Y%m%d-%H%M%S).log"

exec > >(tee -a "$LOG") 2>&1

GOLD=$'\033[38;5;178m'; RED=$'\033[31m'; GREEN=$'\033[32m'; DIM=$'\033[2m'; RESET=$'\033[0m'
PASO="inicio"
paso() { PASO="$1"; echo; echo "${GOLD}━━━ $1 ━━━${RESET}"; }
fallo() {
  echo
  echo "${RED}✖ La compilación se detuvo en el paso: ${PASO}${RESET}"
  echo "  Registro completo: $LOG"
  echo "  Mándame el registro y lo revisamos."
}
trap fallo ERR

echo "${GOLD}PEACE AUDIO HUB · COMPILACIÓN PARA MACOS${RESET}"
echo "${DIM}Registro: $LOG${RESET}"

# ---------------------------------------------------------------- 1
paso "1/6 · Comprobando herramientas"
if ! command -v node >/dev/null 2>&1; then
  echo "${RED}Falta Node.js.${RESET} Instala la versión LTS desde https://nodejs.org (instalador .pkg)"
  echo "y vuelve a ejecutar este script."
  exit 1
fi
NODE_MAJOR=$(node -p "process.versions.node.split('.')[0]")
if [ "$NODE_MAJOR" -lt 18 ]; then
  echo "${RED}Node.js $(node -v) es muy antiguo.${RESET} Instala la versión LTS desde https://nodejs.org"
  exit 1
fi
command -v git >/dev/null 2>&1 || { echo "${RED}Falta git.${RESET} Ejecuta: xcode-select --install"; exit 1; }
command -v gh  >/dev/null 2>&1 || { echo "${RED}Falta GitHub CLI (gh).${RESET} Instálalo desde https://cli.github.com"; exit 1; }
if ! gh auth status >/dev/null 2>&1; then
  echo "${RED}gh no tiene sesión iniciada.${RESET} Ejecuta tú mismo: gh auth login"
  exit 1
fi
echo "Node $(node -v) · npm $(npm -v) · $(git --version) · $(gh --version | head -1)"
echo "Mac: $(sw_vers -productName) $(sw_vers -productVersion) · $(uname -m)"

# ---------------------------------------------------------------- 2
paso "2/6 · Descargando el código (copia limpia)"
rm -rf "$WORK"
git clone --depth 1 "https://github.com/$REPO.git" "$WORK"
cd "$WORK"
VERSION=$(node -p "require('./package.json').version")
TAG="v$VERSION"
echo "Versión a compilar: ${GOLD}$VERSION${RESET} (commit $(git rev-parse --short HEAD))"

# ---------------------------------------------------------------- 3
paso "3/6 · Instalando dependencias y comprobando el proyecto"
npm ci --no-audit --no-fund
npm run check

# ---------------------------------------------------------------- 4
paso "4/6 · Compilando la app universal (Apple Silicon + Intel)"
export CSC_IDENTITY_AUTO_DISCOVERY=false
npx electron-builder --mac --universal --dir --publish never
APP=$(ls -d dist/mac-universal/*.app | head -1)
[ -d "$APP" ] || { echo "${RED}No se encontró la app compilada.${RESET}"; false; }
echo "App: $APP"
echo "Firmando ad-hoc (necesario en Apple Silicon sin cuenta de Apple Developer)…"
codesign --force --deep --sign - "$APP"
codesign --verify --deep --strict "$APP" && echo "${GREEN}✔ Firma ad-hoc correcta${RESET}"

# ---------------------------------------------------------------- 5
paso "5/6 · Creando el instalador .dmg y el paquete de actualización"
npx electron-builder --mac dmg zip --universal --prepackaged "$APP" --publish never
echo
echo "Archivos generados:"
ls -lh dist/*.dmg dist/*.zip dist/latest-mac.yml 2>/dev/null
for f in dist/PeaceAudioHub-macOS.dmg dist/latest-mac.yml; do
  [ -f "$f" ] || { echo "${RED}Falta $f${RESET}"; false; }
done

# ---------------------------------------------------------------- 6
paso "6/6 · Publicar en GitHub"
if ! gh release view "$TAG" --repo "$REPO" >/dev/null 2>&1; then
  echo "${RED}No existe la Release $TAG en GitHub.${RESET} Primero hay que compilar esa versión para Windows."
  echo "Los archivos de Mac quedaron en: $WORK/dist"
  exit 1
fi
echo "Se van a subir a la Release ${GOLD}$TAG${RESET} de $REPO:"
ls -1 dist/PeaceAudioHub-macOS.dmg dist/PeaceAudioHub-macOS*.zip dist/*.blockmap dist/latest-mac.yml 2>/dev/null | sed 's/^/   • /'
echo
read -r -p "¿Publicar estos archivos de Mac en GitHub? Escribe SI para continuar: " RESP
if [ "$RESP" != "SI" ]; then
  echo "No se publicó nada. Los archivos quedaron en: $WORK/dist"
  trap - ERR
  exit 0
fi
gh release upload "$TAG" --repo "$REPO" --clobber \
  dist/PeaceAudioHub-macOS.dmg \
  $(ls dist/PeaceAudioHub-macOS*.zip 2>/dev/null) \
  $(ls dist/*.blockmap 2>/dev/null) \
  dist/latest-mac.yml

trap - ERR
echo
echo "${GREEN}✔ Listo. Peace Audio Hub $VERSION para Mac publicado.${RESET}"
echo "  Descarga: https://github.com/$REPO/releases/download/$TAG/PeaceAudioHub-macOS.dmg"
echo "  Registro: $LOG"
