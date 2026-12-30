#!/usr/bin/env bash
# Manzilo deploy helper (Linux).
#
# Builds the frontend (and optionally the backend) image, pushes it to Docker
# Hub, and performs a rolling update in the `manzilo` Kubernetes namespace.
#
# Usage:
#   DOCKER_USER=myuser ./scripts/deploy.sh v1.0.0            # frontend only
#   DOCKER_USER=myuser ./scripts/deploy.sh v1.1.0 --backend 1.0.0
#
# Env:
#   DOCKER_USER            (required) Docker Hub namespace
#   K8S_NAMESPACE          (optional, default: manzilo)
#   FRONTEND_API_URL       (optional) NEXT_PUBLIC_API_URL build arg; leave
#                          unset for same-origin ingress routing.

set -euo pipefail

VERSION="${1:-}"
BACKEND_VERSION=""
NAMESPACE="${K8S_NAMESPACE:-manzilo}"
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

if [[ -z "$VERSION" || -z "${DOCKER_USER:-}" ]]; then
  echo "Usage: DOCKER_USER=<docker-hub-user> $0 <frontend-tag> [--backend <backend-tag>]" >&2
  exit 1
fi
shift || true
while [[ $# -gt 0 ]]; do
  case "$1" in
    --backend)
      BACKEND_VERSION="${2:?--backend requires a tag}"
      shift 2
      ;;
    *)
      echo "Unknown argument: $1" >&2
      exit 1
      ;;
  esac
done

FRONTEND_IMAGE="docker.io/${DOCKER_USER}/manzilo-frontend:${VERSION}"
BACKEND_IMAGE="docker.io/${DOCKER_USER}/manzilo-backend:${BACKEND_VERSION}"

echo "==> Building frontend image ${FRONTEND_IMAGE}"
docker build \
  --build-arg NEXT_PUBLIC_API_URL="${FRONTEND_API_URL:-}" \
  -t "${FRONTEND_IMAGE}" \
  "${ROOT}/frontend"

echo "==> Pushing ${FRONTEND_IMAGE}"
docker push "${FRONTEND_IMAGE}"

echo "==> Rolling out ${FRONTEND_IMAGE} in namespace ${NAMESPACE}"
kubectl -n "${NAMESPACE}" set image deployment/manzilo-frontend "frontend=${FRONTEND_IMAGE}"
kubectl -n "${NAMESPACE}" rollout status deployment/manzilo-frontend

if [[ -n "$BACKEND_VERSION" ]]; then
  echo "==> Building backend image ${BACKEND_IMAGE}"
  docker build -t "${BACKEND_IMAGE}" "${ROOT}/backend"
  echo "==> Pushing ${BACKEND_IMAGE}"
  docker push "${BACKEND_IMAGE}"
  echo "==> Rolling out ${BACKEND_IMAGE}"
  kubectl -n "${NAMESPACE}" set image deployment/manzilo-backend "backend=${BACKEND_IMAGE}"
  kubectl -n "${NAMESPACE}" set image deployment/manzilo-digest-worker "digest=${BACKEND_IMAGE}"
  kubectl -n "${NAMESPACE}" set image cronjob/manzilo-digest-refresh "digest=${BACKEND_IMAGE}"
  kubectl -n "${NAMESPACE}" rollout status deployment/manzilo-backend
  kubectl -n "${NAMESPACE}" rollout status deployment/manzilo-digest-worker
fi

echo "==> Deployed frontend ${FRONTEND_IMAGE}"
kubectl -n "${NAMESPACE}" get pods -l app.kubernetes.io/name=manzilo-frontend
