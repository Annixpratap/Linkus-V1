#!/bin/sh
# Hosts often mount a disk owned by root. Hand the résumé folder to the
# unprivileged user, then run the command as that user.
set -eu
# Hosts without a pre-deploy step (such as Render's free plan) set
# MIGRATE_ON_START=true so pending migrations run before the server starts.
if [ "${MIGRATE_ON_START:-}" = "true" ]; then
  node node_modules/prisma/build/index.js migrate deploy
fi
if [ "$(id -u)" = "0" ]; then
  if [ -n "${RESUME_STORAGE_DIR:-}" ]; then
    mkdir -p "$RESUME_STORAGE_DIR"
    chown -R node:node "$RESUME_STORAGE_DIR"
  fi
  exec setpriv --reuid=node --regid=node --init-groups "$@"
fi
exec "$@"
