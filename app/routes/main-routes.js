import { SpanStatusCode } from "@opentelemetry/api";
import { Router } from "express";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const asyncHandler = (handler) => (req, res, next) =>
  Promise.resolve(handler(req, res, next)).catch(next);

export const createMainRouter = ({ tracer }) => {
  const router = Router();

  router.get("/", (_req, res) => {
    res.send("Hello Observability");
  });

  router.get("/users", asyncHandler(async (req, res) => {
    const users = await tracer.startActiveSpan("mock.db.query.users", async (span) => {
      try {
        span.setAttribute("db.system", "mockdb");
        span.setAttribute("db.operation", "SELECT");
        await sleep(120);
        return [
          { id: 1, name: "Ada Lovelace" },
          { id: 2, name: "Grace Hopper" },
          { id: 3, name: "Linus Torvalds" }
        ];
      } finally {
        span.end();
      }
    });

    await tracer.startActiveSpan("users.response.serialize", async (span) => {
      try {
        await sleep(40);
        res.json(users);
      } finally {
        span.end();
      }
    });

    req.log.info({ userCount: users.length }, "users.returned");
  }));

  router.get("/slow", asyncHandler(async (_req, res) => {
    await sleep(2500);
    res.json({ status: "ok", delayMs: 2500 });
  }));

  router.get("/error", asyncHandler(async (_req, _res) => {
    await tracer.startActiveSpan("error.route.work", async (span) => {
      span.setAttribute("demo.error.route", true);
      await sleep(50);
      span.setStatus({ code: SpanStatusCode.ERROR, message: "Intentional demo error" });
      span.end();
    });

    throw new Error("Intentional error for observability demo");
  }));

  return router;
};
