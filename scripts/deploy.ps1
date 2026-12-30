# Manzilo deploy helper (Windows PowerShell) — counterpart of scripts/deploy.sh.
#
# Builds the project images, pushes them to Docker Hub, and performs rolling
# updates of every Kubernetes workload running them.
#
# Usage (from the repo root):
#   $env:DOCKER_USER = "myuser"
#   .\scripts\deploy.ps1 -Version v1.3.0                    # frontend only
#   .\scripts\deploy.ps1 -Version v1.3.0 -BackendVersion 1.1.0
#
# Optional environment:
#   $env:FRONTEND_API_URL  NEXT_PUBLIC_API_URL build arg; leave unset for
#                          same-origin ingress/proxy routing.
#   $env:K8S_NAMESPACE     defaults to "manzilo"
param(
    [Parameter(Mandatory = $true)]
    [string]$Version,
    [string]$BackendVersion = ""
)
$ErrorActionPreference = "Stop"
$namespace = if ($env:K8S_NAMESPACE) { $env:K8S_NAMESPACE } else { "manzilo" }
$dockerUser = $env:DOCKER_USER
if (-not $dockerUser) {
    Write-Error "Set `$env:DOCKER_USER to your Docker Hub username first."
}
$root = Split-Path -Parent $PSScriptRoot

function Rollout([string]$deployment) {
    kubectl -n $namespace rollout status "deployment/$deployment"
}

$frontendImage = "docker.io/$dockerUser/manzilo-frontend`:$Version"
Write-Host "==> Building frontend image $frontendImage"
$buildArgs = @("build", "-t", $frontendImage)
if ($env:FRONTEND_API_URL -ne $null) {
    $buildArgs += @("--build-arg", "NEXT_PUBLIC_API_URL=$($env:FRONTEND_API_URL)")
}
$buildArgs += "$root\frontend"
docker @buildArgs

Write-Host "==> Pushing $frontendImage"
docker push $frontendImage

Write-Host "==> Rolling out $frontendImage in namespace $namespace"
kubectl -n $namespace set image "deployment/manzilo-frontend" "frontend=$frontendImage"
Rollout "manzilo-frontend"

if ($BackendVersion) {
    $backendImage = "docker.io/$dockerUser/manzilo-backend`:$BackendVersion"
    Write-Host "==> Building backend image $backendImage"
    docker build -t $backendImage "$root\backend"
    Write-Host "==> Pushing $backendImage"
    docker push $backendImage
    Write-Host "==> Rolling out $backendImage"
    kubectl -n $namespace set image "deployment/manzilo-backend" "backend=$backendImage"
    kubectl -n $namespace set image "deployment/manzilo-digest-worker" "digest=$backendImage"
    kubectl -n $namespace set image "cronjob/manzilo-digest-refresh" "digest=$backendImage"
    Rollout "manzilo-backend"
    Rollout "manzilo-digest-worker"
}

Write-Host "==> Deployed frontend $frontendImage"
kubectl -n $namespace get pods -l "app.kubernetes.io/name=manzilo-frontend"
