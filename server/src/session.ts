import type { FastifyRequest } from "fastify";
import { prisma } from "./db.js";
import { decrypt } from "./crypto.js";
import { config } from "./config.js";
import { audit } from "./audit.js";

export type RoleName = "patient" | "clinician" | "admin";

export type AuthContext = {
  userId: string;
  sessionId: string;
  role: RoleName;
  patientId: string | null;
  accessToken: string;
  refreshToken: string | null;
};

const IDLE_MS = config.IDLE_TIMEOUT_MINUTES * 60 * 1000;

export async function getAuthContext(
  request: FastifyRequest,
): Promise<AuthContext | null> {
  const { dbSessionId, userId, lastActivity } = request.session;
  if (!dbSessionId || !userId) return null;

  // Idle timeout: no activity for too long ends the session on the server
  if (!lastActivity || Date.now() - lastActivity > IDLE_MS) {
    await prisma.session.deleteMany({ where: { id: dbSessionId } });
    await audit(request, { userId, action: "auth.session_timeout", status: "success" });
    await request.session.destroy();
    return null;
  }

  const row = await prisma.session.findUnique({
    where: { id: dbSessionId },
    include: { user: true },
  });
  if (!row || row.userId !== userId || row.expiresAt < new Date()) {
    return null;
  }

  request.session.lastActivity = Date.now();

  const stored = JSON.parse(decrypt(row.encryptedTokens)) as {
    accessToken: string;
    refreshToken?: string;
  };

  // Role and patient ID come from the database, never from the request
  return {
    userId,
    sessionId: row.id,
    role: row.user.role,
    patientId: row.user.fhirPatientId,
    accessToken: stored.accessToken,
    refreshToken: stored.refreshToken ?? null,
  };
}