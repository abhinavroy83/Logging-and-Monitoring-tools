import client from "prom-client";

export const register = new client.Registry();
client.collectDefaultMetrics({ register });

const commonLabels = ["method", "route", "status_code"];

export const httpRequestCount = new client.Counter({
  name: "http_requests_total",
  help: "Total number of HTTP requests",
  labelNames: commonLabels,
  registers: [register]
});

export const httpRequestDuration = new client.Histogram({
  name: "http_request_duration_seconds",
  help: "HTTP request duration in seconds",
  labelNames: commonLabels,
  buckets: [0.01, 0.05, 0.1, 0.25, 0.5, 1, 2, 5],
  registers: [register]
});

export const httpErrorCount = new client.Counter({
  name: "http_errors_total",
  help: "Total number of HTTP 5xx responses",
  labelNames: ["method", "route"],
  registers: [register]
});

export const activeRequests = new client.Gauge({
  name: "http_active_requests",
  help: "Current number of in-flight HTTP requests",
  registers: [register]
});

export const metricsMiddleware = (req, res, next) => {
  const start = process.hrtime.bigint();
  activeRequests.inc();

  res.on("finish", () => {
    activeRequests.dec();

    const durationSeconds = Number(process.hrtime.bigint() - start) / 1_000_000_000;
    const route = req.route?.path || req.path;
    const labels = {
      method: req.method,
      route,
      status_code: String(res.statusCode)
    };

    httpRequestCount.inc(labels);
    httpRequestDuration.observe(labels, durationSeconds);
  });

  next();
};

export const metricsRouteHandler = async (_req, res) => {
  res.set("Content-Type", register.contentType);
  res.end(await register.metrics());
};
