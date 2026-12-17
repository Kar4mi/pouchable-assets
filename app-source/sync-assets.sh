#!/bin/bash
set -e
mkdir -p /tmp/pouchable-assets-repo/pouches
rsync -a --delete assets/pouches/ /tmp/pouchable-assets-repo/pouches/
cd /tmp/pouchable-assets-repo
git add .
if ! git diff --cached --quiet; then
  git commit -m "chore: actualizar assets $(date '+%Y-%m-%d %H:%M')"
  git push origin main
  echo "Assets sincronizados con GitHub."
else
  echo "Sin cambios nuevos en assets."
fi
