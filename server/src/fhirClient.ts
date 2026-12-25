import { FHIR_BASE } from "./config.js";

type Resource = { resourceType: string };

type Bundle<T> = {
  entry?: { resource?: T }[];
  link?: { relation: string; url: string }[];
};

export class FhirError extends Error {
  status: number;
  constructor(status: number) {
    super(`FHIR request failed: ${status}`);
    this.status = status;
  }
}

export async function fhirSearch<T extends Resource>(
  accessToken: string,
  resourceType: string,
  params: Record<string, string>,
  maxPages = 5,
  base: string = FHIR_BASE,
): Promise<T[]> {
  const first = new URL(`${base}/${resourceType}`);
  first.search = new URLSearchParams(params).toString();

  const results: T[] = [];
  let next: string | undefined = first.toString();

  for (let page = 0; next && page < maxPages; page++) {
    const res = await fetch(next, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/fhir+json",
      },
    });
    if (!res.ok) throw new FhirError(res.status);

    const bundle = (await res.json()) as Bundle<T>;
    for (const e of bundle.entry ?? []) {
      // Bundles can also contain OperationOutcome notes; keep only real results
      if (e.resource && e.resource.resourceType === resourceType) {
        results.push(e.resource);
      }
    }
    next = bundle.link?.find((l) => l.relation === "next")?.url;
  }
  return results;
}