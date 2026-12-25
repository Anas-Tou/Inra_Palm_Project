#!/bin/sh
# Daily backup of the database.  Run from the project folder, e.g. with cron:
#   0 2 * * *  cd /path/to/project && ./scripts/backup.sh
set -eu
mkdir -p backups
FILE="backups/hydro_$(date +%Y%m%d_%H%M%S).sql.gz"
docker compose exec -T db pg_dump -U hydro hydro | gzip > "$FILE"
echo "Backup written: $FILE"
# keep the last 30 backups
ls -1t backups/hydro_*.sql.gz | tail -n +31 | xargs -r rm --
# restore into a fresh, empty database (docker compose down -v; docker compose up -d db; then):
#   gunzip -c backups/FILE.sql.gz | docker compose exec -T db psql -U hydro hydro
