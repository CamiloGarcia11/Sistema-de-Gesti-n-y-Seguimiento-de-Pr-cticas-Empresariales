#!/usr/bin/env bash
# ==============================================================================
# SIGETRAP - Respaldo Automatizado de Base de Datos PostgreSQL (UFPS)
# Cron sugerido (diario 02:00 AM):
#   0 2 * * * /opt/sigetrap/deploy/scripts/backup-db.sh >> /var/log/sigetrap/backup.log 2>&1
# ==============================================================================
set -euo pipefail

BACKUP_DIR="${BACKUP_DIR:-/var/backups/sigetrap}"
RETENTION_DAYS="${RETENTION_DAYS:-30}"
TIMESTAMP="$(date +%Y%m%d_%H%M%S)"
DUMP_FILE="${BACKUP_DIR}/sigetrap_${TIMESTAMP}.dump"
HASH_FILE="${DUMP_FILE}.sha256"

if [[ -z "${DIRECT_URL:-}" ]]; then
  echo "[ERROR] Variable DIRECT_URL no definida. Exporte .env antes de ejecutar." >&2
  exit 1
fi

mkdir -p "${BACKUP_DIR}"
chmod 700 "${BACKUP_DIR}"

echo "[$(date -Is)] Iniciando respaldo PostgreSQL -> ${DUMP_FILE}"
pg_dump --format=custom --compress=9 --no-owner --no-privileges --file="${DUMP_FILE}" "${DIRECT_URL}"
sha256sum "${DUMP_FILE}" > "${HASH_FILE}"
chmod 600 "${DUMP_FILE}" "${HASH_FILE}"

# Retención de respaldos antiguos
find "${BACKUP_DIR}" -type f \( -name "sigetrap_*.dump" -o -name "sigetrap_*.sha256" \) -mtime +"${RETENTION_DAYS}" -delete

echo "[$(date -Is)] Respaldo completado y verificado: $(du -h "${DUMP_FILE}" | cut -f1)"
