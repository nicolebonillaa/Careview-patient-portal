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
});

export const config = schema.parse(process.env);