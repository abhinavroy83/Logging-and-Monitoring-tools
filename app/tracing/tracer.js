import { trace } from "@opentelemetry/api";

export const appTracer = trace.getTracer("app-routes-tracer");
