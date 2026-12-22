import type { FastifyInstance } from "fastify";
import { config } from "./config.js";
import { getSmartConfig, makePkce, makeState } from "./epic.js";

declare module "fastify" {
  interface Session {
    oauthState?: string | undefined;
    codeVerifier?: string | undefined;
    accessToken?: string | undefined;
    patientId?: string | undefined;
  }
}

const SCOPES = "launch/patient openid fhirUser";

export async function authRoutes(app: FastifyInstance) {
  // Step 1: send the user to Epic to log in
  app.get("/auth/login", async (request, reply) => {
    const smart = await getSmartConfig();
    const state = makeState();
    const { verifier, challenge } = makePkce();

    request.session.oauthState = state;
    request.session.codeVerifier = verifier;

    const url = new URL(smart.authorization_endpoint);
    url.search = new URLSearchParams({
      response_type: "code",
      client_id: config.EPIC_CLIENT_ID,
      redirect_uri: config.EPIC_REDIRECT_URI,
      scope: SCOPES,
      state,
      aud: config.EPIC_FHIR_BASE,
      code_challenge: challenge,
      code_challenge_method: "S256",
    }).toString();

    return reply.redirect(url.toString());
  });

  // Step 2: Epic sends the user back here with a code
  app.get<{
    Querystring: {
      code?: string;
      state?: string;
      error?: string;
      error_description?: string;
    };
  }>("/auth/callback", async (request, reply) => {
    const { code, state, error, error_description } = request.query;

    if (error) {
      return reply.code(400).send({ error, description: error_description });
    }

    if (
      !code ||
      !state ||
      state !== request.session.oauthState ||
      !request.session.codeVerifier
    ) {
      return reply
        .code(400)
        .send({ error: "Invalid login response. Please try again." });
    }

    const smart = await getSmartConfig();
    const basic = Buffer.from(
      `${config.EPIC_CLIENT_ID}:${config.EPIC_CLIENT_SECRET}`,
    ).toString("base64");

    const tokenRes = await fetch(smart.token_endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Authorization: `Basic ${basic}`,
        Accept: "application/json",
      },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code,
        redirect_uri: config.EPIC_REDIRECT_URI,
        client_id: config.EPIC_CLIENT_ID,
        code_verifier: request.session.codeVerifier,
      }),
    });

    if (!tokenRes.ok) {
      request.log.error({ status: tokenRes.status }, "Token exchange failed");
      return reply
        .code(502)
        .send({ error: "Could not complete login with Epic." });
    }

    const tokens = (await tokenRes.json()) as {
      access_token: string;
      patient?: string;
    };

    request.session.accessToken = tokens.access_token;
    request.session.patientId = tokens.patient;
    request.session.oauthState = undefined;
    request.session.codeVerifier = undefined;

    return reply.redirect("/auth/me");
  });

  // Step 3: prove it works by reading the patient's name
  app.get("/auth/me", async (request, reply) => {
    const { accessToken, patientId } = request.session;
    if (!accessToken || !patientId) {
      return reply.code(401).send({ error: "Not logged in" });
    }

    const res = await fetch(`${config.EPIC_FHIR_BASE}/Patient/${patientId}`, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/fhir+json",
      },
    });
    if (!res.ok) {
      return reply
        .code(502)
        .send({ error: "FHIR request failed", status: res.status });
    }

    const patient = (await res.json()) as {
      name?: { text?: string; family?: string; given?: string[] }[];
    };
    const n = patient.name?.[0];
    const name =
      n?.text ?? `${n?.given?.join(" ") ?? ""} ${n?.family ?? ""}`.trim();
    return { name };
  });
}