#!/usr/bin/env bash
# Ejecuta los scripts de db/scripts en orden contra el contenedor "db".
# Lo usa el servicio db-init de docker-compose.yml. Es idempotente.
set -euo pipefail

SQLCMD=/opt/mssql-tools18/bin/sqlcmd
[ -x "$SQLCMD" ] || SQLCMD=/opt/mssql-tools/bin/sqlcmd

HOST="${DB_HOST:-db}"

echo "Esperando a que SQL Server ($HOST) acepte conexiones..."
for i in $(seq 1 60); do
  if "$SQLCMD" -S "$HOST" -U sa -P "$MSSQL_SA_PASSWORD" -C -l 5 -b -Q "SELECT 1" > /dev/null 2>&1; then
    break
  fi
  if [ "$i" -eq 60 ]; then
    echo "SQL Server no respondió a tiempo." >&2
    exit 1
  fi
  sleep 2
done

for script in /scripts/*.sql; do
  echo "==> Ejecutando $(basename "$script")"
  "$SQLCMD" -S "$HOST" -U sa -P "$MSSQL_SA_PASSWORD" -C -b -I -f 65001 \
    -v APP_DB_PASSWORD="$APP_DB_PASSWORD" \
    -i "$script"
done

echo "Base de datos PromocionesDB lista."
