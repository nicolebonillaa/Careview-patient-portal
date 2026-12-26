import type { FastifyInstance, FastifyRequest } from "fastify";
import { config, FHIR_BASE } from "./config.js";
import { getSmartConfig, makePkce, makeState } from "./epic.js";
import { prisma } from "./db.js";
import { encrypt } from "./crypto.js";
import { audit } from "./audit.js";
import { getAuthContext } from "./session.js";

declare module "fastify" {
    interface Session {
        oauthState?: string | undefined;
        codeVerifier?: string | undefined;
        dbSessionId?: string | undefined;
        patientId?: string | undefined;
        userId?: string | undefined;
        lastActivity?: number | undefined;
    }
}

const SCOPES = "launch/patient openid fhirUser";
const MAX_SESSION_SECONDS = 8 * 60 * 60; // absolute limit; the idle timeout is shorter

async function startSession(
    request: FastifyRequest,
    userId: string,
    patientId: string | undefined,
    tokens: { accessToken: string; refreshToken?: string | undefined },
    ttlSeconds: number,
) {
    // New session ID on every login, so an old or planted ID can't be reused
    await request.session.regenerate();

    const dbSession = await prisma.session.create({
        data: {
            userId,
            encryptedTokens: encrypt(JSON.stringify(tokens)),
            expiresAt: new Date(Date.now() + ttlSeconds * 1000),
        },
    });
    request.session.userId = userId;
    request.session.dbSessionId = dbSession.id;
    request.session.patientId = patientId;
    request.session.lastActivity = Date.now();
}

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
        const failed = () =>
            audit(request, { action: "auth.login_failed", status: "failure" });

        if (error) {
            await failed();
            return reply.code(400).send({ error, description: error_description });
        }

        if (
            !code ||
            !state ||
            state !== request.session.oauthState ||
            !request.session.codeVerifier
        ) {
            await failed();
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
            await failed();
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
            await failed();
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

        await startSession(
            request,
            user.id,
            tokens.patient,
            { accessToken: tokens.access_token, refreshToken: tokens.refresh_token },
            tokens.expires_in ?? MAX_SESSION_SECONDS,
        );
        request.session.oauthState = undefined;
        request.session.codeVerifier = undefined;

        await audit(request, {
            userId: user.id,
            action: "auth.login",
            patientRef: tokens.patient,
            status: "success",
        });

        return reply.redirect(`${config.WEB_URL}/summary`);
    });

    // Who is logged in, and as what role
    app.get("/auth/me", async (request, reply) => {
        const auth = await getAuthContext(request);
        if (!auth) return reply.code(401).send({ error: "Not logged in" });

        // Clinicians and admins have no patient record of their own
        if (auth.role !== "patient" || !auth.patientId) {
            const user = await prisma.user.findUnique({ where: { id: auth.userId } });
            return { name: user?.displayName ?? auth.role, birthDate: null, role: auth.role };
        }

        const res = await fetch(`${FHIR_BASE}/Patient/${auth.patientId}`, {
            headers: {
                Authorization: `Bearer ${auth.accessToken}`,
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
        return { name, birthDate: patient.birthDate ?? null, role: auth.role };
    });

    // Demo mode only: skip Epic and log in as the synthetic demo patient,
    // an admin, or a clinician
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
            await startSession(request, user.id, config.DEMO_PATIENT_ID, { accessToken: "demo" }, 3600);
            await audit(request, {
                userId: user.id,
                action: "auth.login",
                patientRef: config.DEMO_PATIENT_ID,
                status: "success",
            });
            return reply.redirect(`${config.WEB_URL}/summary`);
        });

        app.get<{ Params: { role: string } }>("/auth/dev-login/:role", async (request, reply) => {
            const role = request.params.role;
            if (role !== "admin" && role !== "clinician") {
                return reply.code(404).send({ error: "Not found" });
            }
            const user = await prisma.user.findFirst({ where: { role } });
            if (!user) {
                return reply.code(404).send({ error: "No demo user. Run npm run seed first." });
            }
            await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
            await startSession(request, user.id, undefined, { accessToken: "demo" }, 3600);
            await audit(request, { userId: user.id, action: "auth.login", status: "success" });
            return reply.redirect(`${config.WEB_URL}/${role === "admin" ? "audit" : ""}`);
        });
    }

    app.post("/auth/logout", async (request, reply) => {
        const id = request.session.dbSessionId;
        const userId = request.session.userId;
        if (id) await prisma.session.deleteMany({ where: { id } });
        if (userId) await audit(request, { userId, action: "auth.logout", status: "success" });
        await request.session.destroy();
        return reply.send({ ok: true });
    });
}