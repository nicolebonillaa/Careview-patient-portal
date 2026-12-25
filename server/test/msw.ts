import { setupServer } from "msw/node";

// Intercepts outgoing fetch calls so tests never touch a real FHIR server
export const server = setupServer();