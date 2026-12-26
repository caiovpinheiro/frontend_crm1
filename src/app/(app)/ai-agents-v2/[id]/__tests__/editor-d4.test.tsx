// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, renderHook, screen, waitFor, act, within } from "@testing-library/react";
import * as React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const apiFetch = vi.hoisted(() => vi.fn());
(globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
vi.mock("@/lib/api", async (orig) => ({ ...(await orig<typeof import("@/lib/api")>()), apiFetch }));
vi.mock("@/components/crm/nav-rail-spacer", () => ({ NavRailSpacer: () => null }));

import { AgentEditorD4, type AgentEditorD4Props } from "../agent-editor-d4";
import { AgentHomeD4, AgentKpisD4 } from "../agent-overview-d4";
import { lastComparison } from "../compare-model";
import { SECTION_D4, TABS_D4, tabOfSection, type SectionId } from "../editor-tabs";
import { TestChatD4 } from "../test-chat-d4";
import { useTestChat } from "../use-test-chat";

beforeEach(() => {
  apiFetch.mockReset();
});
afterEach(cleanup);

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

function Wrapper({ children }: { children: React.ReactNode }) {
  const [client] = React.useState(() => new QueryClient({ defaultOptions: { queries: { retryDelay: 1 } } }));
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

describe("abas", () => {
  it("cada seção fica em uma aba, sem faltar nem repetir", () => {
    const inTabs = TABS_D4.flatMap((t) => t.sections);
    expect(TABS_D4).toHaveLength(9);
    expect([...inTabs].sort()).toEqual((Object.keys(SECTION_D4) as SectionId[]).sort());
    expect(tabOfSection("comeco").id).toBe("comportamento");
    expect(tabOfSection("validacao").id).toBe("publicacao");
  });
});

const base: AgentEditorD4Props = {
  name: "Ana",
  active: true,
  lastVersion: 7,
  changed: false,
  save: { state: "saved", text: "Tudo salvo" },
  saveError: null,
  onRetrySave: vi.fn(),
  onActiveChange: vi.fn(),
  exportMenu: null,
  testOpen: false,
  onTest: vi.fn(),
  onPublish: vi.fn(),
  publishing: false,
  section: "inicio",
  pending: {},
  focusTitle: 0,
  onSection: vi.fn(),
  side: null,
  children: null,
};

describe("AgentEditorD4", () => {
  it("soma o que falta nas seções da aba e marca a aba atual", () => {
    render(<AgentEditorD4 {...base} section="publicacao" pending={{ publicacao: ["Falta a conta"], validacao: ["1 erro"] }} />);
    const tab = within(screen.getByRole("navigation", { name: "Seções do agente" })).getByRole("button", { name: /^Publicação/ });
    expect(tab.getAttribute("aria-current")).toBe("page");
    expect(tab.textContent).toContain("Falta configurar: 2");
  });

  it("aba com duas partes volta na que estava aberta", () => {
    const onSection = vi.fn();
    const { rerender } = render(<AgentEditorD4 {...base} section="quem" onSection={onSection} />);
    fireEvent.click(screen.getByRole("button", { name: "Começo e fim" }));
    expect(onSection).toHaveBeenLastCalledWith("comeco");
    rerender(<AgentEditorD4 {...base} section="sabe" onSection={onSection} />);
    fireEvent.click(screen.getByRole("button", { name: "Comportamento" }));
    expect(onSection).toHaveBeenLastCalledWith("comeco");
  });

  it("mostra a versão, o erro ao salvar com nova tentativa e esconde Testar na aba Testar", () => {
    const onRetrySave = vi.fn();
    const { rerender } = render(<AgentEditorD4 {...base} changed saveError="sem rede" onRetrySave={onRetrySave} />);
    expect(screen.getByText("v7 · com alterações")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));
    expect(onRetrySave).toHaveBeenCalledOnce();
    expect(screen.getAllByRole("button", { name: "Testar" })).toHaveLength(2);
    rerender(<AgentEditorD4 {...base} lastVersion={0} section="testes" />);
    expect(screen.getByText("Nunca publicado")).toBeTruthy();
    expect(screen.getAllByRole("button", { name: "Testar" })).toHaveLength(1);
  });
});

describe("AgentKpisD4", () => {
  it("faz 3 consultas por abertura e mostra os números", async () => {
    apiFetch.mockImplementation(async (url: string) => {
      if (url.includes("/audit")) return json({ conversations: 10, engineIndex: 96.9 });
      if (url.includes("/replay")) return json({ runs: [{ status: "done", summary: { geral: { avaliados: 60, resolveuComoHumano: 38 } } }] });
      return json({ agents: [{ id: "a", conversationsToday: 128, handoffsToday: 41 }] });
    });
    const onReport = vi.fn();
    render(<AgentKpisD4 agentId="a" onReport={onReport} onCompare={vi.fn()} />, { wrapper: Wrapper });
    await screen.findByText("96,9%");
    expect(screen.getByText("128")).toBeTruthy();
    expect(screen.getByText("32% das conversas de hoje")).toBeTruthy();
    expect(screen.getByText("63%")).toBeTruthy();
    expect(apiFetch).toHaveBeenCalledTimes(3);
    fireEvent.click(screen.getByRole("button", { name: /ver relatório/ }));
    expect(onReport).toHaveBeenCalledOnce();
  });

  it("falha e dia sem conversa não viram número inventado", async () => {
    apiFetch.mockImplementation(async (url: string) => {
      if (url.includes("/audit")) return json({ conversations: 0, engineIndex: 100 });
      if (url.includes("/replay")) return json({ runs: [] });
      return json({ message: "caiu" }, 500);
    });
    render(<AgentKpisD4 agentId="a" onReport={vi.fn()} onCompare={vi.fn()} />, { wrapper: Wrapper });
    await waitFor(() => expect(screen.getAllByText("não foi possível carregar")).toHaveLength(2));
    expect(screen.getByRole("button", { name: /nenhuma conversa em 7 dias/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: "comparar agora" })).toBeTruthy();
    expect(screen.queryByText("100%")).toBeNull();
  });

  it("lastComparison usa a última comparação terminada", () => {
    const geral = (avaliados: number, resolveuComoHumano: number) => ({ geral: { avaliados, resolveuComoHumano } }) as never;
    expect(lastComparison([])).toBeNull();
    expect(
      lastComparison([
        { status: "running", summary: geral(10, 1) },
        { status: "done", summary: geral(0, 0) },
        { status: "done", summary: geral(4, 3) },
      ]),
    ).toBe(75);
  });
});

describe("AgentHomeD4", () => {
  it("conta só o obrigatório que falta e leva à aba certa", () => {
    const onGo = vi.fn();
    render(
      <AgentHomeD4
        active={false}
        lastVersion={0}
        changed={false}
        onGo={onGo}
        onTest={vi.fn()}
        items={[
          { title: "Tom de voz", done: true, required: true, go: "quem" },
          { title: "Número de WhatsApp", done: false, required: true, go: "canais" },
          { title: "Assuntos ou materiais", done: false, required: false, go: "cuida" },
        ]}
      />,
      { wrapper: Wrapper },
    );
    expect(screen.getByText("Ainda não publicado")).toBeTruthy();
    expect(screen.getByText("· falta 1")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Configurar Tom de voz" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Configurar Número de WhatsApp" }));
    expect(onGo).toHaveBeenCalledWith("canais");
  });
});

describe("AgentHomeD4 · modelo e gasto", () => {
  it("a conta do modelo mostra o modelo e o gasto de hoje, sem inventar", async () => {
    apiFetch.mockImplementation(async (url: string) =>
      url.includes("/models")
        ? json({ models: [{ id: "gpt-4.1-mini", name: "GPT-4.1 mini" }] })
        : json({ agents: [{ id: "a", model: "gpt-4.1-mini", costTodayUsd: 1.84, costPriceSource: "builtin" }] }),
    );
    render(
      <AgentHomeD4
        agentId="a"
        active
        lastVersion={7}
        changed={false}
        onGo={vi.fn()}
        onTest={vi.fn()}
        items={[{ title: "Conta do modelo de IA", detail: "OpenAI · demo", done: true, required: true, go: "publicacao" }]}
      />,
      { wrapper: Wrapper },
    );
    expect(await screen.findByText("OpenAI · demo · GPT-4.1 mini · ≈ US$ 1,84 hoje")).toBeTruthy();
  });
});

describe("conversa de teste", () => {
  const answer = {
    reply: "Oi! *Ana* aqui.",
    themeId: "t-1",
    themeName: "Boleto",
    ragChunks: [],
    executedActions: [],
    discardedActions: [],
    toolCalls: [],
    stage: "active",
    interactive: { kind: "buttons", body: "Oi! *Ana* aqui.", labels: ["Boleto", "Vendas"], displayContent: "Oi! [Botões: Boleto | Vendas]" },
  };

  it("salva o rascunho antes, envia a etapa e o assunto anteriores e guarda a conversa", async () => {
    const order: string[] = [];
    const testAgent = vi.fn(async () => {
      order.push("test");
      return answer as never;
    });
    const onSave = vi.fn(async () => void order.push("save"));
    const { result } = renderHook(() => useTestChat({ agentId: "a", dirty: true, onSave, testAgent }), { wrapper: Wrapper });
    await act(() => result.current.send("  "));
    expect(testAgent).not.toHaveBeenCalled();
    await act(() => result.current.send("oi"));
    expect(order).toEqual(["save", "test"]);
    await act(() => result.current.send("Boleto"));
    expect(testAgent).toHaveBeenLastCalledWith(
      "a",
      "Boleto",
      [
        { role: "user", content: "oi" },
        { role: "assistant", content: "Oi! [Botões: Boleto | Vendas]" },
      ],
      undefined,
      "active",
      "t-1",
      undefined,
    );
    act(() => result.current.restart());
    expect(result.current.turns).toEqual([]);
  });

  function Host({ testAgent }: { testAgent: () => Promise<never> }) {
    const chat = useTestChat({ agentId: "a", dirty: false, onSave: async () => {}, testAgent });
    return <TestChatD4 chat={chat} agentName="Ana" models={[]} starters={["oi"]} onClose={() => {}} autoFocus renderWhy={() => <p>motivo</p>} />;
  }

  it("foca o campo, envia pelo atalho e responde pelos botões", async () => {
    const testAgent = vi.fn(async () => answer as never);
    const { container } = render(<Host testAgent={testAgent} />, { wrapper: Wrapper });
    expect(document.activeElement).toBe(screen.getByLabelText("Mensagem de teste"));
    fireEvent.click(screen.getByRole("button", { name: "oi" }));
    const options = await screen.findByRole("group", { name: "Botões de resposta" });
    // Negrito do WhatsApp vira texto React, sem HTML cru.
    expect(container.querySelector(".d4-ag-msg[data-from=agent] strong")?.textContent).toBe("Ana");
    fireEvent.click(screen.getByRole("button", { name: "Por que respondeu isso" }));
    expect(screen.getByText("motivo")).toBeTruthy();
    fireEvent.click(within(options).getByRole("button", { name: "Vendas" }));
    await waitFor(() => expect(testAgent).toHaveBeenCalledTimes(2));
  });

  it("erro aparece na conversa", async () => {
    render(<Host testAgent={async () => Promise.reject(new Error("sem chave"))} />, { wrapper: Wrapper });
    fireEvent.change(screen.getByLabelText("Mensagem de teste"), { target: { value: "oi" } });
    fireEvent.click(screen.getByRole("button", { name: "Enviar" }));
    expect(await screen.findByText("Não consegui responder: sem chave")).toBeTruthy();
  });
});
