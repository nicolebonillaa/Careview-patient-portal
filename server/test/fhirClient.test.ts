import { describe, expect, it } from "vitest";
import { http, HttpResponse } from "msw";
import { FhirError, fhirSearch } from "../src/fhirClient.js";
import { bundle } from "./fixtures.js";
import { server } from "./msw.js";

const BASE = "http://fhir.test/fhir";
const search = () =>
  fhirSearch<{ resourceType: string }>("tok", "Observation", { patient: "p1" }, 5, BASE);

describe("fhirSearch", () => {
  it("returns an empty list for an empty bundle", async () => {
    server.use(http.get(`${BASE}/Observation`, () => HttpResponse.json({ resourceType: "Bundle" })));
    expect(await search()).toEqual([]);
  });

  it("sends the bearer token and keeps only the requested resource type", async () => {
    let auth: string | null = null;
    server.use(
      http.get(`${BASE}/Observation`, ({ request }) => {
        auth = request.headers.get("authorization");
        return HttpResponse.json(
          bundle([{ resourceType: "Observation" }, { resourceType: "OperationOutcome" }]),
        );
      }),
    );
    const results = await search();
    expect(auth).toBe("Bearer tok");
    expect(results).toHaveLength(1);
  });

  it("follows the next-page link", async () => {
    server.use(
      http.get(`${BASE}/Observation`, ({ request }) => {
        const url = new URL(request.url);
        if (url.searchParams.get("page") === "2") {
          return HttpResponse.json(bundle([{ resourceType: "Observation" }]));
        }
        return HttpResponse.json({
          ...bundle([{ resourceType: "Observation" }]),
          link: [{ relation: "next", url: `${BASE}/Observation?patient=p1&page=2` }],
        });
      }),
    );
    expect(await search()).toHaveLength(2);
  });

  it("throws a FhirError carrying the status", async () => {
    server.use(http.get(`${BASE}/Observation`, () => new HttpResponse(null, { status: 401 })));
    const err = await search().catch((e: unknown) => e);
    expect(err).toBeInstanceOf(FhirError);
    expect((err as FhirError).status).toBe(401);
  });
});