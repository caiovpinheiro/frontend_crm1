/** @vitest-environment jsdom */
/**
 * E0.7d — aviso de campo protegido ignorado por sugestão automática.
 * A API (backend_crm1#333) devolve `protegidos` em cada sugestão da revisão
 * e em cada proposta aberta da escuta. A tela marca os campos como ignorados
 * e explica que eles só mudam por edição manual, com publicação.
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, within } from "@testing-library/react";
import type * as React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));

import { ConfigReviewCard } from "../config-review";
import { ConfigCard, type Proposal } from "../listen-team";
import { PROTECTED_FIELDS_EXPLANATION, ProtectedFieldsNotice, isProtectedChangePath } from "../protected-fields";

function withClient(ui: React.ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("isProtectedChangePath", () => {
  it("o próprio campo, um filho dele ou o pai que o substitui", () => {
    expect(isProtectedChangePath("costCap", ["costCap"])).toBe(true);
    expect(isProtectedChangePath("costCap.maxUsdPerDay", ["costCap"])).toBe(true);
    expect(isProtectedChangePath("themes[id=t1]", ["themes[id=t1].allowedTools"])).toBe(true);
    expect(isProtectedChangePath("themes", ["themes[id=t1].allowedTools"])).toBe(true);
  });
  it("campo vizinho ou lista vazia não é marcado", () => {
    expect(isProtectedChangePath("themes[id=t1].when", ["themes[id=t1].allowedTools"])).toBe(false);
    expect(isProtectedChangePath("costCapExtra", ["costCap"])).toBe(false);
    expect(isProtectedChangePath("tone", [])).toBe(false);
    expect(isProtectedChangePath("tone", undefined)).toBe(false);
  });
});

describe("ProtectedFieldsNotice", () => {
  it("lista os campos e diz que só mudam por edição manual com publicação", () => {
    render(<ProtectedFieldsNotice protegidos={["groundingCheck", "themes[id=t1].allowedTools"]} />);
    const note = screen.getByRole("note", { name: "Campos protegidos ignorados" });
    expect(note.textContent).toContain("groundingCheck, themes[id=t1].allowedTools");
    expect(note.textContent).toContain("edição manual na configuração do agente, com publicação");
    expect(PROTECTED_FIELDS_EXPLANATION).toMatch(/Sugestão automática não muda/);
  });
  it("sem campo protegido, não aparece", () => {
    const { container } = render(<ProtectedFieldsNotice protegidos={[]} />);
    expect(container.textContent).toBe("");
  });
});

describe("Revisar com IA — sugestão que toca campo protegido", () => {
  const run = {
    id: "run-1",
    status: "done",
    params: { model: "m", includeTurns: true, days: 7 },
    resumo: "Dois ajustes.",
    error: null,
    costUsd: 0,
    createdAt: "2026-11-30T12:00:00Z",
    finishedAt: "2026-11-30T12:01:00Z",
    configHash: null,
    descartadas: 0,
    suggestions: [
      {
        id: "S01", titulo: "Trocar a conferência", gravidade: "media", area: "", problema: "p", evidencia: "", correcao: "",
        alteracoes: [{ path: "groundingCheck", op: "set", value: "rules", before: "model" }],
        aplicavel: false, protegidos: ["groundingCheck"],
        erro: "Mexe em groundingCheck, que é protegido (…): sugestão automática não muda este campo.",
      },
      {
        id: "S02", titulo: "Gatilho novo", gravidade: "media", area: "", problema: "p", evidencia: "", correcao: "",
        alteracoes: [{ path: "themes[id=t1].when", op: "add", value: "entrega", before: ["prazo"] }],
        aplicavel: true,
      },
    ],
  };

  it("marca a protegida (tag, aviso, alteração ignorada, sem caixa de aplicar) e deixa a livre aplicável", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ runs: [run], currentConfigHash: null }), { status: 200, headers: { "content-type": "application/json" } })));
    withClient(<ConfigReviewCard agentId="agent-1" models={[{ id: "m", name: "M", provider: "openai" } as never]} defaultModel="m" dirty={false} saving={false} onApplied={() => undefined} />);

    const protectedBox = (await screen.findByText("Trocar a conferência")).closest("li")!;
    expect(within(protectedBox).getByText("campo protegido")).toBeTruthy();
    expect(within(protectedBox).queryByText("não aplicável")).toBeNull();
    const note = within(protectedBox).getByRole("note", { name: "Campos protegidos ignorados" });
    expect(note.textContent).toContain("groundingCheck");
    expect(note.textContent).toContain("edição manual na configuração do agente, com publicação");
    expect(within(protectedBox).getByText(/protegido, ignorado/)).toBeTruthy();
    expect((within(protectedBox).getByRole("checkbox", { name: "Aplicar Trocar a conferência" }) as HTMLInputElement).disabled).toBe(true);

    const freeBox = screen.getByText("Gatilho novo").closest("li")!;
    expect(within(freeBox).queryByText("campo protegido")).toBeNull();
    expect(within(freeBox).queryByRole("note")).toBeNull();
    expect((within(freeBox).getByRole("checkbox", { name: "Aplicar Gatilho novo" }) as HTMLInputElement).disabled).toBe(false);
  });
});

describe("Escuta da equipe — proposta que toca campo protegido", () => {
  const proposal = (over: Partial<Proposal> = {}): Proposal => ({
    id: "p-1",
    kind: "approach",
    title: "Liberar etapa",
    summary: "s",
    occurrences: 3,
    sampleCount: 10,
    evidence: [],
    payload: { alteracoes: [{ path: "actionOptions.stageIds", op: "add", value: "st-9", before: [] }] },
    status: "open",
    error: null,
    ...over,
  });
  const card = (p: Proposal) =>
    withClient(<ConfigCard agentId="agent-1" p={p} themeName={() => undefined} blockApply={false} onConfigApplied={() => undefined} onChanged={() => undefined} />);

  it("com campo protegido: tag, aviso, alteração marcada e 'Aplicar no rascunho' desabilitado; recusar continua", () => {
    card(proposal({ protegidos: ["actionOptions.stageIds"] }));
    expect(screen.getByText("campo protegido")).toBeTruthy();
    expect(screen.getByRole("note", { name: "Campos protegidos ignorados" }).textContent).toContain("com publicação");
    expect(screen.getByText(/protegido, ignorado/)).toBeTruthy();
    expect((screen.getByRole("button", { name: /Aplicar no rascunho/ }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole("button", { name: /Recusar/ }) as HTMLButtonElement).disabled).toBe(false);
  });

  it("sem campo protegido: nada muda, aplicar habilitado", () => {
    card(proposal({ payload: { alteracoes: [{ path: "tone", op: "set", value: "Direto", before: "Cordial" }] } }));
    expect(screen.queryByText("campo protegido")).toBeNull();
    expect(screen.queryByRole("note")).toBeNull();
    expect((screen.getByRole("button", { name: /Aplicar no rascunho/ }) as HTMLButtonElement).disabled).toBe(false);
  });
});
