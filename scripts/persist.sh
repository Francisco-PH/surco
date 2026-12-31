#!/usr/bin/env bash
# Copia HEAD a una carpeta que sobrevive entre sesiones de agentes:
#   surco.bundle -> repositorio completo (git clone surco.bundle surco)
#   source/      -> árbol de HEAD para leerlo sin git
# Uso: PERSIST_DIR=/ruta bash scripts/persist.sh
set -euo pipefail
DEST="${PERSIST_DIR:-/mnt/project-files/habits-app}"
cd "$(dirname "$0")/.."
mkdir -p "$DEST/source"
git bundle create /tmp/surco.bundle --all >/dev/null 2>&1
cp /tmp/surco.bundle "$DEST/surco.bundle"
git archive --format=tar HEAD | tar -x -C "$DEST/source"
git log --oneline -1 > "$DEST/LAST_COMMIT.txt"
echo "persistido en $DEST: $(cat "$DEST/LAST_COMMIT.txt")"
