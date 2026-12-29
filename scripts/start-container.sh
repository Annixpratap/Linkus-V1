#!/bin/sh
# Hosts often mount a disk owned by root. Hand the résumé folder to the
# unprivileged user, then run the command as that user.
set -eu
if [ "$(id -u)" = "0" ]; then
  if [ -n "${RESUME_STORAGE_DIR:-}" ]; then
    mkdir -p "$RESUME_STORAGE_DIR"
    chown -R node:node "$RESUME_STORAGE_DIR"
  fi
  exec setpriv --reuid=node --regid=node --init-groups "$@"
fi
exec "$@"
