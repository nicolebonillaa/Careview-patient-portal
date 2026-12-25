import Fastify, { type FastifyError } from "fastify";
import helmet from "@fastify/helmet";
import rateLimit from "@fastify/rate-limit";
import cookie from "@fastify/cookie";
import session from "@fastify/session";
import { config } from "./config.js";
import { authRoutes } from "./auth.js";
import { apiRoutes } from "./api.js";
import { audit } from "./audit.js";

export async function buildApp() {
  const app = Fastify({
    logger: config.NODE_ENV !== "test",
    // The default request logs include the query string (the login code and state)
    disableRequestLogging: true,
  });

  // Log method, path without the query string, status, and time instead
  app.addHook("onResponse", async (request, reply) => {
    request.log.info(
      {
        method: request.method,
        path: request.url.split("?")[0],
        status: reply.statusCode,
        ms: Math.round(reply.elapsedTime),
      },
      "request",
    );
  });

  // This server only returns JSON, so the policy blocks everything else
  await app.register(helmet, {
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'none'"],
        baseUri: ["'none'"],
        formAction: ["'self'"],
        frameAncestors: ["'none'"],
      },
    },
  });
  await app.register(rateLimit, { max: 100, timeWindow: "1 minute" });
  await app.register(cookie);
  await app.register(session, {
    secret: config.SESSION_SECRET,
    saveUninitialized: false,
    rolling: true, // the cookie's expiry slides forward on every response
    cookie: {
      httpOnly: true,
      sameSite: "lax",
      secure: config.NODE_ENV === "production", // HTTPS only when deployed
      maxAge: config.IDLE_TIMEOUT_MINUTES * 60 * 1000,
    },
  });
  app.decorateRequest("auth", null);

  // CSRF defense for anything that changes state: the request must come from our
  // own site and carry a custom header (a cross-site page can't send either)
  const allowedOrigin = new URL(config.WEB_URL).origin;
  app.addHook("onRequest", async (request, reply) => {
    if (["GET", "HEAD", "OPTIONS"].includes(request.method)) return;

    const okOrigin = request.headers.origin === allowedOrigin;
    const okHeader = request.headers["x-requested-with"] === "careview";
    if (!okOrigin || !okHeader) {
      await audit(request, {
        action: "csrf.blocked",
        resourceType: request.url.split("?")[0] ?? null,
        status: "denied",
      });
      return reply.code(403).send({ error: "Request blocked" });
    }
  });

  // One consistent error shape, and no stack traces in responses
  app.setErrorHandler((err, request, reply) => {
    const error = err as FastifyError;
    request.log.error({ err: error }, "Request failed");

    const status =
      error.statusCode && error.statusCode >= 400 && error.statusCode < 500
        ? error.statusCode
        : 500;

    return reply.code(status).send({
      error: status === 500 ? "Internal server error" : error.message,
      code: error.code ?? "ERROR",
    });
  });

  app.setNotFoundHandler((_request, reply) => {
    return reply.code(404).send({ error: "Not found", code: "NOT_FOUND" });
  });

  await app.register(authRoutes);
  await app.register(apiRoutes);

  app.get("/health", async () => ({ status: "ok" }));

  return app;
}