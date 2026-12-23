import Fastify from "fastify";
import cookie from "@fastify/cookie";
import session from "@fastify/session";
import { config } from "./config.js";
import { authRoutes } from "./auth.js";
import { fa } from "zod/locales";
import { apiRoutes } from "./api.js";

const app = Fastify({ logger: true });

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
await app.register(authRoutes);
await app.register(apiRoutes);
app.get("/health", async () => ({ status: "ok" }));

try {
  await app.listen({ port: config.PORT, host: "0.0.0.0" });
} catch (err) {
  app.log.error(err);
  process.exit(1);
}