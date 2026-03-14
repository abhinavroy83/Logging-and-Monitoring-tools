# How This Was Built And How To Take It To Production

This document explains:

1. Exactly how this project was created
2. Why each component exists
3. What to change for a real production setup

## 1) What We Built

A local observability playground with:

- **Node.js + Express app**
- **Structured logs** with `pino`
- **Metrics** with `prom-client` at `/metrics`
- **Tracing** with OpenTelemetry exported to Tempo
- **Prometheus** scraping metrics
- **Promtail** collecting app logs from Docker
- **Loki** storing logs
- **Grafana** visualizing metrics/logs/traces

Flow:

- Logs: `Express -> stdout(JSON) -> Promtail -> Loki -> Grafana`
- Metrics: `Express /metrics -> Prometheus -> Grafana`
- Traces: `OpenTelemetry -> Tempo -> Grafana`

## 2) Exact Build Sequence Used

### Step A: Create App Skeleton

Created app directory and key modules:

- `app/server.js` (Express app + middleware + routes + error handler)
- `app/index.js` (starts tracing first, then server)
- `app/routes/main-routes.js` (`/`, `/users`, `/slow`, `/error`)
- `app/logger/logger.js` (pino logger + request log middleware)
- `app/metrics/metrics.js` (Prometheus metrics + middleware)
- `app/tracing/init.js` (OpenTelemetry SDK setup)
- `app/tracing/tracer.js` (shared tracer)

### Step B: Add Logging

Implemented:

- Request ID (`x-request-id`, generated if not provided)
- JSON logs with `pino`
- Start/end request logs with latency and status code
- Centralized error logging with stack trace

### Step C: Add Metrics

Added `prom-client` registry and:

- `http_requests_total` (counter)
- `http_request_duration_seconds` (histogram)
- `http_errors_total` (counter for 5xx)
- `http_active_requests` (gauge)

Exposed endpoint:

- `GET /metrics`

### Step D: Add Tracing

OpenTelemetry setup in `app/tracing/init.js`:

- Node auto-instrumentations (HTTP/Express spans)
- OTLP gRPC exporter to `tempo:4317`
- service name `express-observability-app`
- custom spans in `/users` and `/error` routes

Important implementation detail:

- Async routes are wrapped with `asyncHandler(...)` so thrown async errors reach Express error middleware.

### Step E: Add Containerization

Created `app/Dockerfile` and root `docker-compose.yml` with services:

- `app` (3000)
- `prometheus` (9090)
- `grafana` (3001)
- `loki` (3100)
- `tempo` (3200)
- `promtail`

### Step F: Add Observability Configs

Created:

- `observability/prometheus.yml` (scrape `app:3000/metrics`)
- `observability/loki-config.yml`
- `observability/tempo.yml`
- `observability/promtail-config.yml` (Docker log discovery + JSON parsing pipeline)
- Grafana provisioning:
  - datasources: Prometheus/Loki/Tempo
  - dashboard provider
  - starter dashboard JSON

## 3) How To Run Locally

```bash
docker compose up --build
```

Then open:

- App: `http://localhost:3000`
- Prometheus: `http://localhost:9090`
- Grafana: `http://localhost:3001` (`admin/admin`)

Generate traffic:

```bash
curl http://localhost:3000/
curl http://localhost:3000/users
curl http://localhost:3000/slow
curl http://localhost:3000/error
curl http://localhost:3000/metrics
```

## 4) Production Upgrade Checklist

Use this list to convert this learning setup into production.

### App/Node.js

- Pin Node runtime to an LTS version and track security updates.
- Commit `package-lock.json` and use strict `npm ci` in CI/CD.
- Add graceful shutdown for HTTP server connections.
- Add health endpoints:
  - `/healthz` (liveness)
  - `/readyz` (readiness, checks dependencies)
- Add input validation and rate limiting.

### Logging

- Keep JSON logs and standardize fields (`service`, `env`, `version`, `trace_id`, `req_id`).
- Avoid logging secrets/PII.
- Set retention and index policies in Loki.
- Add log-based alerts (e.g., error spikes).

### Metrics

- Add business metrics (e.g., successful checkouts, queue depth).
- Define SLO-oriented metrics:
  - availability
  - latency percentiles
  - error ratio
- Create Prometheus alerting rules (Alertmanager integration).

### Tracing

- Propagate trace context across all services/message queues.
- Add semantic span attributes (db statements sanitized, http route, user tenant id if safe).
- Sample smartly (head/tail sampling strategy) to control cost.

### Security

- Do not expose Loki/Tempo/Prometheus publicly without auth.
- Put Grafana behind SSO and disable default credentials.
- Use TLS everywhere.
- Run containers with non-root users and least privilege.
- Scan images and dependencies in CI.

### Deployment/Operations

- Move from docker-compose to Kubernetes/ECS/Nomad for production scale.
- Use persistent storage for Loki/Tempo backends (S3/GCS/object storage, not local filesystem).
- Externalize config via env vars/secrets manager.
- Add rolling deploy strategy and rollback automation.
- Back up Grafana dashboards/provisioning in Git.

## 5) Recommended Production Architecture (Next Step)

For real environments:

1. Deploy app replicas behind a load balancer.
2. Send traces to an OpenTelemetry Collector first (not directly to Tempo).
3. Collector routes:
   - traces -> Tempo
   - metrics -> Prometheus remote write or OTLP backend
   - logs -> Loki (or via Promtail/Alloy/Fluent Bit)
4. Store Loki/Tempo data in object storage.
5. Add alerts + on-call runbooks.

## 6) Why This Project Is Still Useful

This project intentionally keeps complexity low so concepts are easy to learn:

- one app
- one compose file
- pre-wired dashboards
- clear endpoints that trigger normal, slow, and error behavior

You can now evolve it incrementally to production standards using the checklist above.
