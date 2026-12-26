import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import Allergies from "./Allergies";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

const allergy = (over: Partial<Record<string, unknown>> = {}) => ({
  id: "a1",
  substance: "Penicillin",
  reactions: ["Hives", "Rash"],
  severity: "severe",
  status: "active",
  recorded: null,
  ...over,
});

function renderPage() {
  // retry: false so a failed request shows the error right away
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <Allergies />
    </QueryClientProvider>,
  );
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("Allergies page", () => {
  it("shows a loading state, then the data", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async () =>
      json({ allergies: [allergy()] }),
    );
    renderPage();

    expect(screen.getByText("Loading…")).toBeInTheDocument();

    expect(await screen.findByText("Penicillin")).toBeInTheDocument();
    expect(screen.getByText("Hives, Rash")).toBeInTheDocument();
    expect(screen.getByText("severe")).toBeInTheDocument();
    expect(screen.queryByText("Loading…")).not.toBeInTheDocument();
  });

  it("shows an error with a working Try again button", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockImplementationOnce(async () => json({ error: "Upstream down" }, 502))
      .mockImplementation(async () => json({ allergies: [allergy()] }));
    renderPage();

    expect(await screen.findByRole("alert")).toHaveTextContent(/couldn.t load this/i);
    expect(screen.queryByText("Penicillin")).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByText("Penicillin")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("shows the empty message when there are no allergies", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async () =>
      json({ allergies: [] }),
    );
    renderPage();

    expect(await screen.findByText("No known allergies on file")).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("treats Epic's 'no known allergies' placeholder as empty", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async () =>
      json({ allergies: [allergy({ id: "p1", substance: "No known allergies", reactions: [], severity: null })] }),
    );
    renderPage();

    expect(await screen.findByText("No known allergies on file")).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });
});