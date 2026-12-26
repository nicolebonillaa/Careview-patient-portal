import dotenv from "dotenv";
import { z } from "zod";

dotenv.config({ path: "../.env" });

const schema = z.object({
  PORT: z.coerce.number().default(3000),
  EPIC_CLIENT_ID: z.string().min(1),
  EPIC_CLIENT_SECRET: z.string().min(1),
  EPIC_REDIRECT_URI: z.url(),
  EPIC_FHIR_BASE: z.url(),
  SESSION_SECRET: z.string().min(32),
  DATABASE_URL: z.string().min(1),
  TOKEN_ENCRYPTION_KEY: z.string().regex(/^[0-9a-f]{64}$/i),
  WEB_URL: z.string().default("http://localhost:5173"),
  DEMO_MODE: z.string().default("false").transform((v) => v === "true"),
  DEMO_FHIR_BASE: z.string().default("http://localhost:8090/fhir"),
  DEMO_PATIENT_ID: z.string().default("demo-patient"),
  NODE_ENV: z.string().default("development"),
  IDLE_TIMEOUT_MINUTES: z.coerce.number().default(15),
  // When true, this server also serves the built React app (used when deployed)
  SERVE_WEB: z.string().default("false").transform((v) => v === "true"),
});

export const config = schema.parse(process.env);

// Where the app reads patient data from: the demo server or Epic
export const FHIR_BASE = config.DEMO_MODE
  ? config.DEMO_FHIR_BASE
  : config.EPIC_FHIR_BASE;