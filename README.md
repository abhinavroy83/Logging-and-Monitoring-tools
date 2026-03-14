# Node.js Observability Playground

A learning-friendly, production-style Express app that demonstrates the three pillars of observability:

- Logs with `pino` + Loki
- Metrics with `prom-client` + Prometheus
- Traces with OpenTelemetry + Tempo

All components are wired together with Docker Compose and visualized in Grafana.

## 1) What Is Observability?

Observability is the ability to understand what your system is doing internally by looking at its outputs. In backend systems, those outputs are usually:

- logs
- metrics
- traces

When combined, they make debugging and performance analysis much faster than using any single signal alone.

## 2) Logs vs Metrics vs Traces

- Logs: Detailed event records. Great for exact context (`who`, `what`, `error stack`, request IDs).
- Metrics: Numeric time-series data. Great for trends and alerting (latency, error rate, throughput).
- Traces: End-to-end request flow across operations/services. Great for pinpointing bottlenecks.

## 3) Project Structure

```text
project-root/
├── app/
│   ├── Dockerfile
│   ├── index.js
│   ├── server.js
│   ├── package.json
│   ├── routes/
│   │   └── main-routes.js
│   ├── logger/
│   │   └── logger.js
│   ├── metrics/
│   │   └── metrics.js
│   └── tracing/
│       ├── init.js
│       └── tracer.js
├── observability/
│   ├── prometheus.yml
│   ├── loki-config.yml
│   ├── tempo.yml
│   ├── promtail-config.yml
│   └── grafana/
│       ├── dashboards/
│       │   └── observability-overview.json
│       └── provisioning/
│           ├── dashboards/
│           │   └── dashboards.yml
│           └── datasources/
│               └── datasources.yml
├── docker-compose.yml
└── README.md
```

## 4) Run The Stack

From project root:

```bash
docker compose up --build
```

Services:

- App: `http://localhost:3000`
- Prometheus: `http://localhost:9090`
- Grafana: `http://localhost:3001` (admin/admin)
- Loki: `http://localhost:3100`
- Tempo: `http://localhost:3200`

## 5) Test The Endpoints

```bash
curl http://localhost:3000/
curl http://localhost:3000/users
curl http://localhost:3000/slow
curl http://localhost:3000/error
curl http://localhost:3000/metrics
```

Routes included:

- `GET /` → `Hello Observability`
- `GET /users` → mock users + custom trace spans
- `GET /slow` → simulated slow request
- `GET /error` → intentional error for logging/alerts demo
- `GET /metrics` → Prometheus scrape endpoint

## 6) Where To See Observability Data

### Logs (Loki in Grafana)

1. Open Grafana at `http://localhost:3001`.
2. Go to **Dashboards → Observability → Observability Overview**.
3. Check the **Application Logs** panel.
4. For deeper investigation, use **Explore** with Loki query:

```logql
{container="observability-app"}
```

The app logs are JSON, include request ID (`reqId`), method, route, status code, and duration.

### Metrics (Prometheus + Grafana)

Prometheus endpoint:

- `http://localhost:9090` then query:
  - `http_requests_total`
  - `http_request_duration_seconds_bucket`
  - `http_errors_total`
  - `http_active_requests`

In Grafana, the pre-provisioned dashboard includes:

- request rate by route
- p95 latency by route
- error rate

### Traces (Tempo in Grafana)

1. In the same dashboard, use **Recent Traces** panel.
2. Or open **Explore**, select Tempo, and run:

```traceql
{ resource.service.name = "express-observability-app" }
```

You should see:

- automatic HTTP spans from Express/OpenTelemetry
- custom span: `mock.db.query.users`
- custom span: `users.response.serialize`

## 7) Notes For Learning

- Request IDs are propagated via `x-request-id` and included in logs.
- Errors are logged with stack trace and counted in metrics (`http_errors_total`).
- Promtail scrapes Docker stdout logs from the app container and pushes to Loki.
- OpenTelemetry exports traces from app to Tempo over OTLP gRPC (`tempo:4317`).
