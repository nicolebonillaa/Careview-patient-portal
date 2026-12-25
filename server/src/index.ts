import Fastify, { type FastifyError } from "fastify";
import helmet from "@fastify/helmet";
import rateLimit from "@fastify/rate-limit";
import cookie from "@fastify/cookie";
import session from "@fastify/session";
import { config } from "./config.js";
import { authRoutes } from "./auth.js";
import { apiRoutes } from "./api.js";

const app = Fastify({
  logger: true,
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

await app.register(helmet);
await app.register(rateLimit, { max: 100, timeWindow: "1 minute" });
await app.register(cookie);
await app.register(session, {
  secret: config.SESSION_SECRET,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: "lax",
    secure: false, // set to true when deployed over HTTPS
    maxAge: 15 * 60 * 1000,
  },
});

app.decorateRequest("auth", null);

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

try {
  await app.listen({ port: config.PORT, host: "0.0.0.0" });
} catch (err) {
  app.log.error(err);
  process.exit(1);
}