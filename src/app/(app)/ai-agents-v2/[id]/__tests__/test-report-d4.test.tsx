/** @vitest-environment jsdom */
/** Testar, Relatório e Publicação na nova interface (D4), com os mesmos dados do modo de demonstração. */
import * as React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));

import { AI_AGENT_ROUTES } from "@/lib/preview-mocks-ai-agents";

import { ActionsReport } from "../actions-report";
import { CompareHuman } from "../compare-human";
import { PublishBlockedDialog } from "../config-validation";
import { EngineAudit } from "../engine-audit";
import { FeedbackReport } from "../feedback-report";
import { AgentFormContext } from "../form-context";
import { VersionListD4 } from "../publish-d4";
import { ReplyQuality } from "../reply-quality";
import { BarListD4 } from "../report-d4";
import { TestConversations } from "../test-conversations";

const calls: Array<{ method: string; path: string; body: Record<string, unknown> }> = [];

beforeEach(() => {
  calls.length = 0;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = new URL(String(input), "http://localhost");
      const method = init?.method ?? "GET";
      calls.push({ method, path: url.pathname, body: typeof init?.body === "string" ? JSON.parse(init.body) : {} });
      const route = AI_AGENT_ROUTES.find((r) => r.test(url, method));
      return new Response(JSON.stringify(route ? route.handler(url, init) : {}), { status: route ? 200 : 404, headers: { "content-type": "application/json" } });
    }),
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const d4 = (ui: React.ReactNode) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <AgentFormContext.Provider value={true}>{ui}</AgentFormContext.Provider>
    </QueryClientProvider>,
  );
const press = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));

describe("Testar › Pelo WhatsApp", () => {
  it("mostra entrega, diagnóstico e envia o erro marcado", async () => {
    d4(<TestConversations agentId="ag-1" />);
    await screen.findByText("preciso da segunda via");
    expect(screen.getByText(/^Entrega: Texto .* lida$/)).toBeTruthy();
    expect(screen.getByText("Material faltando")).toBeTruthy();
    press("Marcar erro");
    const send = screen.getByRole<HTMLButtonElement>("button", { name: "Diagnosticar" });
    expect(send.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText("Onde o agente errou e o que você esperava?"), { target: { value: "Era para pedir o CPF depois." } });
    fireEvent.click(send);
    await waitFor(() => expect(calls.find((c) => c.path.endsWith("/test-logs/tl-1/feedback"))?.body).toEqual({ comment: "Era para pedir o CPF depois." }));
  });

  it("cancelar devolve o foco ao botão", async () => {
    d4(<TestConversations agentId="ag-1" />);
    fireEvent.click(await screen.findByRole("button", { name: "Marcar erro" }));
    press("Cancelar");
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Marcar erro" }));
  });

  it("sem número de teste, leva para Canais e horários", async () => {
    const open = vi.fn();
    d4(<TestConversations agentId="ag-2" onOpenChannels={open} />);
    fireEvent.click(await screen.findByRole("button", { name: "Canais e horários › Fase de teste" }));
    expect(open).toHaveBeenCalledOnce();
    expect(screen.getByText("O agente não atendeu nenhuma conversa nos últimos 7 dias.")).toBeTruthy();
  });
});

describe("Testar › Comparar com a equipe", () => {
  it("filtra os pontos pelo assunto e pelo resultado", async () => {
    d4(<CompareHuman agentId="ag-1" />);
    const table = await screen.findByRole("region", { name: "Por assunto" });
    const points = () => document.querySelectorAll(".d4-ag-pt").length;
    expect(points()).toBe(2);
    fireEvent.click(within(table).getByRole("button", { name: "Falar com vendas" }));
    expect(points()).toBe(1);
    expect(screen.getByText("nada nos materiais")).toBeTruthy();
    press("Todos os assuntos");
    press(/^Todos ·/);
    expect(points()).toBe(3);
    press(/^Fora da conta ·/);
    expect(screen.getByText("A pessoa respondeu sem conteúdo.")).toBeTruthy();
  });

  it("estimativa em dólar com vírgula; na clássica continua com ponto", async () => {
    d4(<CompareHuman agentId="ag-1" />);
    expect(await screen.findByText("US$ 0,84")).toBeTruthy();
    expect(screen.queryByText("US$ 0.84")).toBeNull();
    cleanup();
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <CompareHuman agentId="ag-1" />
      </QueryClientProvider>,
    );
    expect(await screen.findByText("US$ 0.84")).toBeTruthy();
  });

  it("começa com a versão e o período escolhidos", async () => {
    d4(<CompareHuman agentId="ag-1" />);
    await screen.findByRole("region", { name: "Por assunto" });
    fireEvent.change(screen.getByLabelText("Período"), { target: { value: "7" } });
    fireEvent.change(screen.getAllByLabelText("Versão do agente")[0], { target: { value: "published" } });
    const go = screen.getByRole<HTMLButtonElement>("button", { name: "Comparar" });
    await waitFor(() => expect(go.disabled).toBe(false));
    fireEvent.click(go);
    await waitFor(() => expect(calls.some((c) => c.path.endsWith("/replay") && c.method === "POST" && !c.body.estimate)).toBe(true));
    expect(calls.find((c) => c.path.endsWith("/replay") && c.method === "POST" && !c.body.estimate)?.body).toMatchObject({ days: 7, conversations: 30, config: "published" });
  });

  it("conversa colada pede quem é da equipe antes de comparar", async () => {
    d4(<CompareHuman agentId="ag-1" />);
    press("Anexar conversas");
    fireEvent.change(screen.getByLabelText("Ou cole uma conversa"), { target: { value: "Cliente: oi\nAna: Oi!" } });
    press("Adicionar conversa colada");
    const ana = await screen.findByRole("button", { name: "Ana · cliente (1)" });
    expect(screen.getByText("Marque quem é da equipe em cada conversa.")).toBeTruthy();
    fireEvent.click(ana);
    expect(screen.getByRole("button", { name: "Ana · equipe (1)" }).getAttribute("aria-pressed")).toBe("true");
    press("Remover Conversa colada 1");
    expect(screen.queryByRole("button", { name: /Ana · equipe/ })).toBeNull();
  });
});

describe("Testar › Feedback", () => {
  it("abre o destino, escreve o rascunho e muda a situação", async () => {
    const go = vi.fn();
    d4(<FeedbackReport agentId="ag-1" onNavigate={go} />);
    const item = (await screen.findByText("Uso no tablet")).closest("li")!;
    fireEvent.click(within(item).getByRole("button", { name: "Abrir materiais" }));
    expect(go).toHaveBeenCalledWith({ section: "sabe", tab: "materiais" });
    fireEvent.click(within(item).getByRole("button", { name: "Gerar rascunho do material" }));
    await within(item).findByText("Rascunho do material");
    fireEvent.click(within(item).getByRole("button", { name: "Ignorar: Uso no tablet" }));
    await screen.findByRole("button", { name: "Ignorados · 1" });
    expect(calls.find((c) => c.method === "PATCH")?.body).toEqual({ status: "ignored" });
  });

  it("sem fonte escolhida não gera relatório", async () => {
    d4(<FeedbackReport agentId="ag-1" onNavigate={vi.fn()} />);
    await screen.findByText(/214 turnos · 38/);
    for (const name of [/^Conversas reais/, /^Testes/, /^Comparações/]) press(name);
    expect(screen.getByRole("alert").textContent).toBe("Escolha ao menos uma fonte.");
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Gerar relatório" }).disabled).toBe(true);
  });
});

describe("Relatório", () => {
  it("as barras vão da maior para a menor e as zeradas viram uma linha", () => {
    const items = [
      { id: "a", label: "Uma", count: 1 },
      { id: "b", label: "Três", count: 3 },
      { id: "c", label: "Nenhuma", count: 0 },
    ];
    const view = render(<BarListD4 items={items} />);
    expect(screen.getAllByRole("listitem").map((x) => x.textContent)).toEqual(["Três3", "Uma1"]);
    expect(screen.getByText("Sem ocorrência: Nenhuma")).toBeTruthy();
    view.rerender(<BarListD4 items={[items[2]]} />);
    expect(screen.getByText("Nenhuma ocorrência no período.")).toBeTruthy();
  });

  it("auditoria e qualidade mostram o índice e filtram os exemplos", async () => {
    d4(
      <>
        <EngineAudit agentId="ag-1" />
        <ReplyQuality agentId="ag-1" />
      </>,
    );
    await screen.findByText("96,9%");
    await screen.findByText("4 de 120");
    const audit = screen.getByLabelText("Defeito").closest("details")!;
    expect(audit.querySelectorAll(".d4-ag-sub")).toHaveLength(2);
    fireEvent.change(screen.getByLabelText("Defeito"), { target: { value: "sem_resposta" } });
    expect(audit.querySelectorAll(".d4-ag-sub")).toHaveLength(1);
    expect(within(audit).getByRole("link", { name: /Conversa 1207/ }).getAttribute("href")).toBe("/inbox?c=1207");
  });

  it("filtra as ações, abre a linha e limpa", async () => {
    d4(<ActionsReport agentId="ag-1" />);
    const rows = () => document.querySelectorAll(".d4-ag-acttbl tbody tr").length;
    await waitFor(() => expect(rows()).toBe(7));
    press("Situação Todas");
    fireEvent.click(screen.getByRole("checkbox", { name: "Barrada (2)" }));
    await waitFor(() => expect(rows()).toBe(2));
    fireEvent.keyDown(screen.getByRole("dialog", { name: "Situação" }), { key: "Escape" });
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Situação Barrada (2)" }));
    press(/^Ver mais de Respondeu/);
    expect(screen.getByText("até quando posso pagar?")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Buscar nas ações"), { target: { value: "nada disso" } });
    expect(rows()).toBe(3);
    press("Buscar");
    await screen.findByText("Nenhuma ação com esses filtros no período.");
    press("Limpar filtros");
    await waitFor(() => expect(rows()).toBe(8));
    expect(screen.getByLabelText<HTMLInputElement>("Buscar nas ações").value).toBe("");
  });
});

describe("Publicação", () => {
  it("a versão em uso só volta para o rascunho quando há mudanças", () => {
    const versions = [
      { versionNumber: 7, createdAt: "2026-05-28T12:00:00Z", comment: "Boleto" },
      { versionNumber: 6, createdAt: "2026-05-20T12:00:00Z" },
    ];
    const restore = vi.fn();
    const view = d4(<VersionListD4 versions={versions} current={7} canRestoreCurrent={false} busy={false} onRestore={restore} />);
    expect(view.container.querySelectorAll("button")).toHaveLength(1);
    fireEvent.click(view.container.querySelector("button")!);
    expect(restore).toHaveBeenCalledWith(6);
  });

  it("publicação barrada: crítico só corrige; o resto passa pela quebra de vidro", () => {
    const finding = { code: "destino_desligado", severity: "bloqueia" as const, agentId: "ag", path: "handoff.defaultDestination", message: "Destino desligado." };
    const props = { config: {}, publishing: false, onCancel: vi.fn(), onBreakGlassPublish: vi.fn(async () => undefined), onGoTo: vi.fn() };
    const view = d4(<PublishBlockedDialog {...props} findings={[finding]} critical={[finding]} breakGlass={{ allowed: false }} />);
    expect(screen.queryByRole("button", { name: /quebra de vidro/i, hidden: true })).toBeNull();
    view.unmount();
    d4(<PublishBlockedDialog {...props} findings={[finding]} critical={[]} breakGlass={{ allowed: true, active: false }} />);
    fireEvent.click(screen.getByRole("button", { name: /quebra de vidro/i, hidden: true }));
    expect(screen.getByRole("radio", { name: /Outro motivo/, hidden: true })).toBeTruthy();
  });
});
