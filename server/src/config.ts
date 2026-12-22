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
});

export const config = schema.parse(process.env);