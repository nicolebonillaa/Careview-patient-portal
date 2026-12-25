import type { FastifyInstance } from "fastify";
import { config, FHIR_BASE } from "./config.js";
import { getSmartConfig, makePkce, makeState } from "./epic.js";
import { prisma } from "./db.js";
import { encrypt, decrypt } from "./crypto.js";

declare module "fastify" {
    interface Session {
        oauthState?: string | undefined;
        codeVerifier?: string | undefined;
        dbSessionId?: string | undefined;
        patientId?: string | undefined;
        userId?: string | undefined;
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
            refresh_token?: string;
            expires_in?: number;
            patient?: string;
        };

        if (!tokens.patient) {
            return reply
                .code(502)
                .send({ error: "Epic did not return a patient ID." });
        }

        // Create the user on first login, update last_login_at after that
        const user = await prisma.user.upsert({
            where: { fhirPatientId: tokens.patient },
            update: { lastLoginAt: new Date() },
            create: {
                fhirPatientId: tokens.patient,
                role: "patient",
                lastLoginAt: new Date(),
            },
        });

        const dbSession = await prisma.session.create({
            data: {
                userId: user.id,
                encryptedTokens: encrypt(
                    JSON.stringify({
                        accessToken: tokens.access_token,
                        refreshToken: tokens.refresh_token,
                    }),
                ),
                expiresAt: new Date(Date.now() + (tokens.expires_in ?? 3600) * 1000),
            },
        });

        request.session.userId = user.id;
        request.session.dbSessionId = dbSession.id;
        request.session.patientId = tokens.patient;
        request.session.oauthState = undefined;
        request.session.codeVerifier = undefined;

        return reply.redirect(`${config.WEB_URL}/summary`);
    });

    // Step 3: prove it works by reading the patient's name
    app.get("/auth/me", async (request, reply) => {
        const { dbSessionId, patientId } = request.session;
        if (!dbSessionId || !patientId) {
            return reply.code(401).send({ error: "Not logged in" });
        }

        const row = await prisma.session.findUnique({
            where: { id: dbSessionId },
        });
        if (!row || row.expiresAt < new Date()) {
            return reply.code(401).send({ error: "Session expired" });
        }
        const { accessToken } = JSON.parse(decrypt(row.encryptedTokens)) as {
            accessToken: string;
        };

        const res = await fetch(`${FHIR_BASE}/Patient/${patientId}`, {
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
            birthDate?: string;
            name?: { text?: string; family?: string; given?: string[] }[];
        };
        const n = patient.name?.[0];
        const name =
            n?.text ?? `${n?.given?.join(" ") ?? ""} ${n?.family ?? ""}`.trim();
        return { name, birthDate: patient.birthDate ?? null };
    });

    // Demo mode only: skip Epic and log in as the synthetic demo patient
    if (config.DEMO_MODE) {
        app.get("/auth/demo-login", async (request, reply) => {
            const user = await prisma.user.upsert({
                where: { fhirPatientId: config.DEMO_PATIENT_ID },
                update: { lastLoginAt: new Date() },
                create: {
                    fhirPatientId: config.DEMO_PATIENT_ID,
                    role: "patient",
                    lastLoginAt: new Date(),
                },
            });
            const dbSession = await prisma.session.create({
                data: {
                    userId: user.id,
                    encryptedTokens: encrypt(JSON.stringify({ accessToken: "demo" })),
                    expiresAt: new Date(Date.now() + 60 * 60 * 1000),
                },
            });
            request.session.userId = user.id;
            request.session.dbSessionId = dbSession.id;
            request.session.patientId = config.DEMO_PATIENT_ID;
            return reply.redirect(`${config.WEB_URL}/summary`);
        });
    }

    app.post("/auth/logout", async (request, reply) => {
        const id = request.session.dbSessionId;
        if (id) await prisma.session.deleteMany({ where: { id } });
        await request.session.destroy();
        return reply.send({ ok: true });
    });
}