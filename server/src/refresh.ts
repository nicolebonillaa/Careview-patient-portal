import { config } from "./config.js";
import { decrypt, encrypt } from "./crypto.js";
import { prisma } from "./db.js";
import { getSmartConfig } from "./epic.js";
import { FhirError } from "./fhirClient.js";
import type { AuthContext } from "./session.js";

export class RefreshError extends Error {
  constructor(message = "Token refresh failed") {
    super(message);
  }
}

type StoredTokens = { accessToken: string; refreshToken?: string | undefined };

// One refresh at a time per session, so parallel requests share it
const inflight = new Map<string, Promise<string>>();

async function refreshSession(
  sessionId: string,
  usedAccessToken: string,
  refreshToken: string,
): Promise<string> {
  const row = await prisma.session.findUnique({ where: { id: sessionId } });
  if (!row) throw new RefreshError("Session no longer exists");

  // Another request may have already refreshed since this one started
  const stored = JSON.parse(decrypt(row.encryptedTokens)) as StoredTokens;
  if (stored.accessToken !== usedAccessToken) return stored.accessToken;

  const smart = await getSmartConfig();
  const basic = Buffer.from(
    `${config.EPIC_CLIENT_ID}:${config.EPIC_CLIENT_SECRET}`,
  ).toString("base64");

  const res = await fetch(smart.token_endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Authorization: `Basic ${basic}`,
      Accept: "application/json",
    },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: refreshToken,
      client_id: config.EPIC_CLIENT_ID,
    }),
  });
  if (!res.ok) throw new RefreshError(`Epic refused the refresh (${res.status})`);

  const t = (await res.json()) as { access_token?: string; refresh_token?: string };
  if (!t.access_token) throw new RefreshError("No access token in refresh response");

  const next: StoredTokens = {
    accessToken: t.access_token,
    refreshToken: t.refresh_token ?? refreshToken,
  };
  await prisma.session.update({
    where: { id: sessionId },
    data: { encryptedTokens: encrypt(JSON.stringify(next)) },
  });
  return next.accessToken;
}

// Runs a FHIR call. If it fails with 401, refreshes the token once and retries once.
export async function withTokenRefresh<T>(
  auth: AuthContext,
  run: (accessToken: string) => Promise<T>,
): Promise<T> {
  try {
    return await run(auth.accessToken);
  } catch (err) {
    if (!(err instanceof FhirError) || err.status !== 401 || !auth.refreshToken) throw err;

    let pending = inflight.get(auth.sessionId);
    if (!pending) {
      pending = refreshSession(auth.sessionId, auth.accessToken, auth.refreshToken).finally(
        () => inflight.delete(auth.sessionId),
      );
      inflight.set(auth.sessionId, pending);
    }

    let fresh: string;
    try {
      fresh = await pending;
    } catch (e) {
      throw e instanceof RefreshError ? e : new RefreshError();
    }
    return run(fresh); // one retry only; a second 401 is reported as a failure
  }
}