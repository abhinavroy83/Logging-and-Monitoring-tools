import pino from "pino";

export const logger = pino({
  level: process.env.LOG_LEVEL || "info",
  base: { service: "express-observability-app" },
  timestamp: pino.stdTimeFunctions.isoTime
});

export const requestContextMiddleware = (req, res, next) => {
  req.log = logger.child({ reqId: req.id });
  next();
};

export const requestLoggingMiddleware = (req, res, next) => {
  const start = process.hrtime.bigint();

  req.log.info(
    {
      method: req.method,
      path: req.path
    },
    "request.started"
  );

  res.on("finish", () => {
    const durationMs = Number(process.hrtime.bigint() - start) / 1_000_000;
    const route = req.route?.path || req.path;

    req.log.info(
      {
        method: req.method,
        route,
        statusCode: res.statusCode,
        durationMs: Number(durationMs.toFixed(2))
      },
      "request.completed"
    );
  });

  next();
};
