#!/usr/bin/env bash
# ==============================================================================
# SIGETRAP - Restauración de Base de Datos PostgreSQL (UFPS)
# Uso: DIRECT_URL="postgresql://<USER>:<PASS>@<HOST>:5432/<DB>" \
#        ./deploy/scripts/restore-db.sh /var/backups/sigetrap/sigetrap_YYYYMMDD_HHMMSS.dump
# ==============================================================================
set -euo pipefail

DUMP_FILE="${1:-}"
if [[ -z "${DUMP_FILE}" || ! -f "${DUMP_FILE}" ]]; then
  echo "[ERROR] Debe especificar la ruta a un archivo .dump válido." >&2
  exit 1
fi

if [[ -z "${DIRECT_URL:-}" ]]; then
  echo "[ERROR] Variable DIRECT_URL no definida." >&2
  exit 1
fi

if [[ -f "${DUMP_FILE}.sha256" ]]; then
  echo "[INFO] Verificando integridad criptográfica SHA-256..."
  sha256sum -c "${DUMP_FILE}.sha256"
fi

echo "[WARN] Restaurando respaldo sobre base de datos destino..."
pg_restore --clean --if-exists --no-owner --no-privileges --dbname="${DIRECT_URL}" "${DUMP_FILE}"
echo "[OK] Restauración finalizada correctamente. Ejecute 'npm run smoke:test' para validar."
