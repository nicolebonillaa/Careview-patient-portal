import { createHash, randomBytes } from "node:crypto";
import { config } from "./config.js";

type SmartConfig = {
  authorization_endpoint: string;
  token_endpoint: string;
};

let cached: SmartConfig | undefined;

export async function getSmartConfig(): Promise<SmartConfig> {
  if (cached) return cached;
  const res = await fetch(
    `${config.EPIC_FHIR_BASE}/.well-known/smart-configuration`,
    { headers: { Accept: "application/json" } },
  );
  if (!res.ok) throw new Error(`SMART config failed: ${res.status}`);
  cached = (await res.json()) as SmartConfig;
  return cached;
}

const b64url = (buf: Buffer) => buf.toString("base64url");

export function makePkce() {
  const verifier = b64url(randomBytes(32));
  const challenge = b64url(createHash("sha256").update(verifier).digest());
  return { verifier, challenge };
}

export const makeState = () => b64url(randomBytes(16));