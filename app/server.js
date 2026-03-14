import crypto from "node:crypto";
import express from "express";
import { logger, requestContextMiddleware, requestLoggingMiddleware } from "./logger/logger.js";
import { httpErrorCount, metricsMiddleware, metricsRouteHandler } from "./metrics/metrics.js";
import { createMainRouter } from "./routes/main-routes.js";
import { appTracer } from "./tracing/tracer.js";

const createRequestIdMiddleware = (req, res, next) => {
  req.id = req.header("x-request-id") || crypto.randomUUID();
  res.setHeader("x-request-id", req.id);
  next();
};

export const startServer = () => {
  const app = express();
  const port = Number(process.env.PORT) || 3000;

  app.use(express.json());

  app.use(createRequestIdMiddleware);
  app.use(requestContextMiddleware);
  app.use(metricsMiddleware);
  app.use(requestLoggingMiddleware);

  app.get("/metrics", metricsRouteHandler);
  app.use("/", createMainRouter({ tracer: appTracer }));

  app.use((err, req, res, _next) => {
    const route = req.route?.path || req.path;
    httpErrorCount.inc({ method: req.method, route });

    req.log.error(
      {
        method: req.method,
        route,
        err: {
          message: err.message,
          stack: err.stack
        }
      },
      "request.failed"
    );

    res.status(500).json({
      message: "Internal Server Error",
      requestId: req.id
    });
  });

  app.listen(port, () => {
    logger.info({ port }, "server.started");
  });
};
