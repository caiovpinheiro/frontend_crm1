/** @vitest-environment jsdom */
/**
 * E0.7c — "Aprender com conversas": a tela começa em "Só a equipe" e manda
 * isso para a API. Antes começava em "Equipe e agente" e mandava `both`
 * explícito, passando por cima do padrão da API. As outras opções continuam
 * a um clique.
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { LEARN_WHO_DEFAULT, LEARN_WHO_OPTIONS, LearnFromConversations } from "../learn-conversations";

type Call = { url: string; method: string; body: unknown };

function mockFetch() {
  const calls: Call[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? "GET";
      calls.push({ url, method, body: init?.body ? JSON.parse(String(init.body)) : null });
      const payload = method === "POST" ? { runId: "run-1" } : { runs: [], tabulations: [] };
      return new Response(JSON.stringify(payload), { status: method === "POST" ? 202 : 200, headers: { "content-type": "application/json" } });
    }),
  );
  return calls;
}

function renderLearn() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <LearnFromConversations agentId="agent-1" onDocAdded={() => undefined} />
    </QueryClientProvider>,
  );
}

async function startSearch() {
  fireEvent.change(screen.getByPlaceholderText(/Com as palavras do cliente/), { target: { value: "segunda via" } });
  fireEvent.click(screen.getByRole("button", { name: /Buscar conversas/ }));
}

const posted = (calls: Call[]) => calls.filter((c) => c.method === "POST" && c.url.includes("/learn"));

describe("Aprender com conversas — de quem se aprende (E0.7c)", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("padrão é só a equipe, e é a primeira opção", () => {
    expect(LEARN_WHO_DEFAULT).toBe("human");
    expect(LEARN_WHO_OPTIONS[0]).toEqual({ value: "human", label: "Só a equipe" });
    expect(LEARN_WHO_OPTIONS.map((o) => o.value).sort()).toEqual(["agent", "both", "human"]);
  });

  it("sem mexer na escolha: a tela marca 'Só a equipe' e manda who=human", async () => {
    const calls = mockFetch();
    renderLearn();
    expect(screen.getByRole("tab", { name: "Só a equipe" }).getAttribute("aria-selected")).toBe("true");
    expect(screen.queryByText(/Inclui respostas do agente IA/)).toBeNull();
    await startSearch();
    await waitFor(() => expect(posted(calls)).toHaveLength(1));
    expect(posted(calls)[0].body).toMatchObject({ topic: "segunda via", who: "human" });
  });

  it("escolha explícita continua valendo: 'Equipe e agente' manda both e avisa do risco", async () => {
    const calls = mockFetch();
    renderLearn();
    fireEvent.click(screen.getByRole("tab", { name: "Equipe e agente" }));
    expect(screen.getByText(/Inclui respostas do agente IA/)).toBeTruthy();
    await startSearch();
    await waitFor(() => expect(posted(calls)).toHaveLength(1));
    expect(posted(calls)[0].body).toMatchObject({ who: "both" });
  });

  it("'Só o agente IA' manda agent", async () => {
    const calls = mockFetch();
    renderLearn();
    fireEvent.click(screen.getByRole("tab", { name: "Só o agente IA" }));
    await startSearch();
    await waitFor(() => expect(posted(calls)).toHaveLength(1));
    expect(posted(calls)[0].body).toMatchObject({ who: "agent" });
  });
});
