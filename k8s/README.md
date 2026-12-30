# Kubernetes manifests — Manzilo

Four Deployments make up the semester requirement:

| Deployment | File | Replicas | Role |
| --- | --- | --- | --- |
| `manzilo-backend` | `10-backend.yaml` | 2 | Express API (`/api/v1`, `/health`) |
| `manzilo-frontend` | `20-frontend.yaml` | 3 | Next.js standalone web tier |
| `manzilo-proxy` | `15-proxy.yaml` | 2 | nginx edge proxy (NodePort entry) |
| `manzilo-digest-worker` | `25-worker.yaml` | 1 | Admin-digest background worker |

Plus a CronJob (`45-cronjob.yaml`) running the same worker one-shot, an HPA
(`40-hpa.yaml`) autoscaling the frontend, and an Ingress
(`30-ingress.yaml`) routing one origin to both tiers.

Apply order (namespace must exist first):

```bash
kubectl apply -f k8s/00-namespace.yaml
kubectl apply -f k8s/10-backend.yaml
kubectl apply -f k8s/15-proxy.yaml
kubectl apply -f k8s/20-frontend.yaml
kubectl apply -f k8s/25-worker.yaml
kubectl apply -f k8s/30-ingress.yaml
kubectl apply -f k8s/40-hpa.yaml
kubectl apply -f k8s/45-cronjob.yaml
```

Or everything at once: `kubectl apply -f k8s/`

Before applying, replace `PLACEHOLDER_DOCKERHUB_USER` in `10-backend.yaml`,
`20-frontend.yaml`, `25-worker.yaml`, and `45-cronjob.yaml` with your Docker
Hub username (the deploy script and CI pipelines do this automatically).

Concept map — where each Kubernetes concept lives:

| Concept | Manifest |
| --- | --- |
| Namespace | `00-namespace.yaml` |
| Deployment / ReplicaSet / Pod | `10`, `15`, `20`, `25` |
| Labels and selectors | every file |
| ClusterIP Service | `10`, `15` (`manzilo-proxy`), `20` |
| NodePort Service | `15` (`manzilo-proxy-nodeport`) |
| Ingress | `30` |
| ConfigMap (volume-mounted) | `15` (`manzilo-proxy-conf`) |
| Secret (envFrom) | `10`, `25`, `45` (`manzilo-backend-secrets`, created out-of-band) |
| Probes (startup/liveness/readiness) | `10`, `20`; tcpSocket probes in `15` |
| Resource requests/limits | `10`, `15`, `20`, `25`, `45` |
| Rolling update strategy | `10`, `15`, `20`, `25` |
| HorizontalPodAutoscaler | `40` |
| CronJob / Job | `45` |

Rolling update to a new frontend release:

```bash
kubectl -n manzilo set image deployment/manzilo-frontend \
  frontend=docker.io/<user>/manzilo-frontend:v1.1.0
kubectl -n manzilo rollout status deployment/manzilo-frontend
```

Rollback:

```bash
kubectl -n manzilo rollout undo deployment/manzilo-frontend
```
