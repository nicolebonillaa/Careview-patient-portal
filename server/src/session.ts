import type { FastifyRequest } from "fastify";
import { prisma } from "./db.js";
import { decrypt } from "./crypto.js";

export type AuthContext = {
  userId: string;
  patientId: string;
  accessToken: string;
};

export async function getAuthContext(
  request: FastifyRequest,
): Promise<AuthContext | null> {
  const { dbSessionId, patientId, userId } = request.session;
  if (!dbSessionId || !patientId || !userId) return null;

  const row = await prisma.session.findUnique({ where: { id: dbSessionId } });
  if (!row || row.userId !== userId || row.expiresAt < new Date()) {
    return null;
  }

  const { accessToken } = JSON.parse(decrypt(row.encryptedTokens)) as {
    accessToken: string;
  };
  return { userId, patientId, accessToken };
}