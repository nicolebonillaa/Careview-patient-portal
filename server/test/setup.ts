import { afterAll, afterEach, beforeAll } from "vitest";
import { prisma } from "../src/db.js";
import { server } from "./msw.js";

beforeAll(() => {
  server.listen({ onUnhandledFrame: "error" });
});
afterEach(() => server.resetHandlers());
afterAll(async () => {
  server.close();
  await prisma.$disconnect();
});