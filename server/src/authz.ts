import type { FastifyReply, FastifyRequest } from "fastify";
import { getAuthContext, type AuthContext, type RoleName } from "./session.js";
import { audit } from "./audit.js";

declare module "fastify" {
  interface FastifyRequest {
    auth: AuthContext | null;
  }
}

export function requireRole(...roles: RoleName[]) {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    const auth = await getAuthContext(request);
    if (!auth) return reply.code(401).send({ error: "Not logged in" });

    if (!roles.includes(auth.role)) {
      await audit(request, {
        userId: auth.userId,
        action: "access.denied",
        resourceType: request.url.split("?")[0] ?? null,
        status: "denied",
      });
      return reply.code(403).send({ error: "Forbidden" });
    }

    request.auth = auth;
  };
}