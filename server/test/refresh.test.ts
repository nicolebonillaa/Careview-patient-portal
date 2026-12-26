import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { http, HttpResponse } from "msw";
import type { FastifyInstance } from "fastify";
import { buildApp } from "../src/app.js";
import { decrypt, encrypt } from "../src/crypto.js";
import { prisma } from "../src/db.js";
import { bundle } from "./fixtures.js";
import { loginAs, resetDb } from "./helpers.js";
import { server } from "./msw.js";

const DEMO = "http://demo.test/fhir";
const EPIC = "http://epic.test";

let app: FastifyInstance;
let tokenCalls: number;
let refreshTokensSent: (string | null)[];
let fhirAuthHeaders: (string | null)[];

const get = (cookie: string) =>
  app.inject({ method: "GET", url: "/api/labs", headers: { cookie } });

async function setTokens(tokens: object) {
  const row = await prisma.session.findFirstOrThrow();
  await prisma.session.update({
    where: { id: row.id },
    data: { encryptedTokens: encrypt(JSON.stringify(tokens)) },
  });
}

async function storedTokens() {
  const row = await prisma.session.findFirstOrThrow();
  return JSON.parse(decrypt(row.encryptedTokens)) as { accessToken: string; refreshToken?: string };
}

// FHIR accepts only "new-access". Epic's token endpoint hands it out.
function mockServers(opts: { refreshOk?: boolean; fhirAlways401?: boolean } = {}) {
  server.use(
    http.get(`${EPIC}/api/FHIR/R4/.well-known/smart-configuration`, () =>
      HttpResponse.json({
        authorization_endpoint: `${EPIC}/oauth2/authorize`,
        token_endpoint: `${EPIC}/oauth2/token`,
      }),
    ),
    http.post(`${EPIC}/oauth2/token`, async ({ request }) => {
      tokenCalls++;
      const form = new URLSearchParams(await request.text());
      refreshTokensSent.push(`${form.get("grant_type")}:${form.get("refresh_token")}`);
      if (opts.refreshOk === false) return new HttpResponse(null, { status: 400 });
      return HttpResponse.json({ access_token: "new-access", expires_in: 3600 });
    }),
    http.get(`${DEMO}/Observation`, ({ request }) => {
      const auth = request.headers.get("authorization");
      fhirAuthHeaders.push(auth);
      if (opts.fhirAlways401 || auth !== "Bearer new-access") {
        return new HttpResponse(null, { status: 401 });
      }
      return HttpResponse.json(bundle([]));
    }),
  );
}

beforeAll(async () => {
  app = await buildApp();
});
afterAll(async () => {
  await app.close();
});
beforeEach(async () => {
  await resetDb();
  tokenCalls = 0;
  refreshTokensSent = [];
  fhirAuthHeaders = [];
});

describe("token refresh", () => {
  it("refreshes once after a 401, then succeeds", async () => {
    mockServers();
    const cookie = await loginAs(app, "patient");
    await setTokens({ accessToken: "old-access", refreshToken: "refresh-1" });

    const res = await get(cookie);

    expect(res.statusCode).toBe(200);
    expect(tokenCalls).toBe(1);
    expect(refreshTokensSent).toEqual(["refresh_token:refresh-1"]);
    expect(fhirAuthHeaders).toEqual(["Bearer old-access", "Bearer new-access"]);
    expect(await storedTokens()).toEqual({ accessToken: "new-access", refreshToken: "refresh-1" });
  });

  it("uses the new token for later requests without refreshing again", async () => {
    mockServers();
    const cookie = await loginAs(app, "patient");
    await setTokens({ accessToken: "old-access", refreshToken: "refresh-1" });

    expect((await get(cookie)).statusCode).toBe(200);
    expect((await get(cookie)).statusCode).toBe(200);

    expect(tokenCalls).toBe(1);
  });

  it("shares one refresh between parallel requests", async () => {
    mockServers();
    const cookie = await loginAs(app, "patient");
    await setTokens({ accessToken: "old-access", refreshToken: "refresh-1" });

    const results = await Promise.all([get(cookie), get(cookie), get(cookie)]);

    expect(results.map((r) => r.statusCode)).toEqual([200, 200, 200]);
    expect(tokenCalls).toBe(1);
  });

  it("ends the session when the refresh is refused", async () => {
    mockServers({ refreshOk: false });
    const cookie = await loginAs(app, "patient");
    await setTokens({ accessToken: "old-access", refreshToken: "refresh-1" });

    const res = await get(cookie);

    expect(res.statusCode).toBe(401);
    expect(await prisma.session.count()).toBe(0);
    expect(await prisma.auditLog.count({ where: { action: "auth.refresh_failed" } })).toBe(1);
    expect((await get(cookie)).statusCode).toBe(401);
  });

  it("refreshes only once even if the retry also gets a 401", async () => {
    mockServers({ fhirAlways401: true });
    const cookie = await loginAs(app, "patient");
    await setTokens({ accessToken: "old-access", refreshToken: "refresh-1" });

    const res = await get(cookie);

    expect(res.statusCode).toBe(502);
    expect(tokenCalls).toBe(1);
    expect(fhirAuthHeaders).toHaveLength(2);
  });
});