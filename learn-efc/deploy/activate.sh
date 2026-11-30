#!/usr/bin/env bash
set -euo pipefail
trap 'code=$?; printf "Release activation failed at line %s (exit %s)\n" "$LINENO" "$code" >&2' ERR

release_id=${1:?Release ID required}
[[ "$release_id" =~ ^[a-f0-9]{40}-[0-9]+-[0-9]+$ ]] || exit 1
base=/opt/learn-efc
release="$base/releases/$release_id"
archive="/tmp/learn-efc-$release_id.tar.gz"
compose_file="$base/docker-compose.yml"
trap 'rm -f "$archive"' EXIT

# One-time setup is documented in README.md; fail before changing the live release.
test "$(uname -m)" = aarch64
command -v docker >/dev/null
docker compose version >/dev/null
test -w "$base/releases"
test -f "$compose_file"
test ! -e "$release"
mkdir "$release"
tar -xzf "$archive" -C "$release"
test -f "$release/server.js"

previous=$(readlink "$base/current" || true)
ln -s "releases/$release_id" "$base/current.next"
mv -Tf "$base/current.next" "$base/current"

healthy=false
if docker compose -f "$compose_file" up -d --force-recreate; then
  for attempt in {1..30}; do
    if curl --fail --silent --output /dev/null http://127.0.0.1:3001/; then
      healthy=true
      break
    fi
    sleep 2
  done
fi

if [ "$healthy" != true ]; then
  docker logs --tail 50 learn-efc >&2 || true
  if [ -n "$previous" ] && [ -d "$base/$previous" ]; then
    ln -s "$previous" "$base/current.rollback"
    mv -Tf "$base/current.rollback" "$base/current"
    docker compose -f "$compose_file" up -d --force-recreate
  else
    docker compose -f "$compose_file" down || true
    rm -f "$base/current"
  fi
  echo 'Release failed its health check; restored the previous release when available.' >&2
  exit 1
fi
echo "Deployed $release_id"
