// Settings used only by tests. Real .env values never override these.
export const TEST_ENV = {
  NODE_ENV: "test",
  PORT: "3001",
  EPIC_CLIENT_ID: "test-client",
  EPIC_CLIENT_SECRET: "test-secret",
  EPIC_REDIRECT_URI: "http://localhost:3001/auth/callback",
  EPIC_FHIR_BASE: "http://epic.test/api/FHIR/R4",
  SESSION_SECRET: "test-session-secret-0123456789-abcdefghij",
  DATABASE_URL: "postgresql://careview:careview@localhost:5432/careview_test",
  TOKEN_ENCRYPTION_KEY: "a".repeat(64),
  WEB_URL: "http://localhost:5173",
  DEMO_MODE: "true",
  DEMO_FHIR_BASE: "http://demo.test/fhir",
  DEMO_PATIENT_ID: "patient-a",
  IDLE_TIMEOUT_MINUTES: "15",
};