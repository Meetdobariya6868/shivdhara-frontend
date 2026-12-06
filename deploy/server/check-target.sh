#!/usr/bin/env bash
# Refuse to deploy unless the web folder is this environment's Shivdhara frontend.
# Run by .github/workflows/deploy.yml before any upload:
#   ssh target bash -s -- <web_root> shivdhara-frontend:<env> < deploy/server/check-target.sh
#
# The folder must exist, hold a .deploy-target marker with exactly that text (created once
# by hand when the environment is set up), and contain nothing that belongs to another
# app — so a wrong WEB_ROOT secret can never make `rsync --delete` wipe another site.
# Never prints the path.
set -euo pipefail

die() {
  echo "ERROR: $*" >&2
  exit 1
}

main() {
  local root="${1:-}" expected="${2:-}" actual name
  [ -n "$root" ] && [ -n "$expected" ] || die "usage: check-target.sh <web_root> <marker>"
  [ -d "$root" ] || die "the web folder does not exist — refusing to deploy"
  [ -f "$root/.deploy-target" ] || die "the web folder has no .deploy-target marker — refusing to deploy"
  actual="$(tr -d '[:space:]' < "$root/.deploy-target")"
  [ "$actual" = "$expected" ] || die "the web folder's .deploy-target marker is not the expected one — refusing to deploy"
  for name in artisan .env storage vendor wp-config.php; do
    if [ -e "$root/$name" ] || [ -L "$root/$name" ]; then
      die "the web folder contains files of another application — refusing to deploy"
    fi
  done
  echo "Target folder verified."
}

main "$@"
