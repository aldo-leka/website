#!/usr/bin/env bash
# Manual deploy of aldoleka.com on Jimmy-PC (no CI): pull main, build the image here, restart the app container.
# Usage: ops/deploy.sh        Rollback: sudo docker tag website:rollback website:local && (cd /opt/apps/website && sudo docker compose up -d --force-recreate app)
set -euo pipefail
cd "$(dirname "$0")/.."
git pull --ff-only
sha=$(git rev-parse --short HEAD)
sudo docker tag website:local website:rollback 2>/dev/null || true
sudo DOCKER_BUILDKIT=0 docker build --cpu-shares 256 -t website:local -t "website:$sha" .
cd /opt/apps/website && sudo docker compose up -d --force-recreate app
echo "deployed $sha (previous image kept as website:rollback)"
