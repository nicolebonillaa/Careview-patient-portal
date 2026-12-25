import type { FastifyRequest } from "fastify";
import { prisma } from "./db.js";
import { decrypt } from "./crypto.js";

export type RoleName = "patient" | "clinician" | "admin";

export type AuthContext = {
  userId: string;
  role: RoleName;
  patientId: string | null;
  accessToken: string;
};

export async function getAuthContext(
  request: FastifyRequest,
): Promise<AuthContext | null> {
  const { dbSessionId, userId } = request.session;
  if (!dbSessionId || !userId) return null;

  const row = await prisma.session.findUnique({
    where: { id: dbSessionId },
    include: { user: true },
  });
  if (!row || row.userId !== userId || row.expiresAt < new Date()) {
    return null;
  }

  const { accessToken } = JSON.parse(decrypt(row.encryptedTokens)) as {
    accessToken: string;
  };

  // Role and patient ID come from the database, never from the request
  return {
    userId,
    role: row.user.role,
    patientId: row.user.fhirPatientId,
    accessToken,
  };
}