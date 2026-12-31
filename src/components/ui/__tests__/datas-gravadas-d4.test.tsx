/** @vitest-environment jsdom */
/**
 * Datas dos formulários na nova interface: o que cada um grava (formato e fuso).
 * Escrito e passando com o campo nativo do navegador ANTES de entrar o calendário
 * do app; depois da troca, roda sem alteração.
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import * as React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { escolherData } from "@/test-utils/escolher-data";

const h = vi.hoisted(() => ({
  fetch: vi.fn(),
  criarTarefa: vi.fn(),
  criarNegocio: vi.fn(),
  agendar: vi.fn(),
  ooo: vi.fn(),
  regras: vi.fn(),
  criarItem: vi.fn(),
  editarItem: vi.fn(),
}));

vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => true }));
vi.mock("@/hooks/use-my-permissions", () => ({ useCan: () => true }));
vi.mock("@/hooks/use-user-role", () => ({ useUserRole: () => ({ role: "ADMIN" }) }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));
vi.mock("@/features/pipeline-v2/hooks", async (orig) => ({
  ...(await orig<object>()),
  useCreateDeal: () => ({ mutateAsync: h.criarNegocio, isPending: false }),
  useTeamUsers: () => ({ data: [] }),
}));
vi.mock("@/features/inbox-v2/api", async (orig) => ({
  ...(await orig<object>()),
  createScheduledMessage: h.agendar,
  listScheduledMessages: vi.fn(async () => ({ items: [] })),
}));
vi.mock("@/features/email-v2/api/rules", () => ({
  listEmailRules: vi.fn(async () => []),
  createEmailRule: h.regras,
  updateEmailRule: h.regras,
  deleteEmailRule: h.regras,
}));
vi.mock("@/features/email-v2/api/accounts", () => ({ updateEmailAccountOoo: h.ooo }));
vi.mock("@/features/team-chat/api", async (orig) => ({
  ...(await orig<object>()),
  createTeamChatWorkItem: h.criarItem,
  updateTeamChatWorkItem: h.editarItem,
}));

import { AgentFormContext } from "@/app/(app)/ai-agents-v2/[id]/form-context";
import { CalendarStep } from "@/app/(app)/ai-agents-v2/[id]/calendar-step";
import { NoticesStep } from "@/app/(app)/ai-agents-v2/[id]/notices-step";
import { StepAudience, StepSchedule } from "@/app/(app)/campaigns/new/new-campaign-d4-steps";
import { UpdateFieldValueControl } from "@/components/automations/update-field-value";
import { BulkEditFieldsDialog } from "@/components/pipeline/bulk-edit-fields-dialog";
import { EmailRulesModal } from "@/features/email-v2/components/email-rules-modal";
import { ScheduleDialog } from "@/features/inbox-v2/extras/schedule-dialog";
import { ApiTokenCreateDialogD4 } from "@/features/legacy-v1/settings/api-tokens-d4";
import { AddDealDialog } from "@/features/pipeline-v2/extras/add-deal-dialog";
import { ProductDialog } from "@/features/products-v2/product-dialog";
import { DiscountFieldsD4 } from "@/features/quotas/discount-fields-d4";
import { CreateWorkItemDialog, EditWorkItemDialog } from "@/features/team-chat/work-item-dialogs";
import type { WorkItem } from "@/features/team-chat/types";

const nada = () => {};
const DIA = "2027-02-10";
const QUANDO = "2027-02-10T14:35";
const QUANDO_ISO = new Date(2027, 1, 10, 14, 35).toISOString();

const mostrar = (el: React.ReactElement) =>
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>{el}</QueryClientProvider>);
const campo = (name: RegExp | string) => screen.getByLabelText(name);
const botao = (name: RegExp | string) => screen.getByRole("button", { name, hidden: true });
const corpos = () =>
  h.fetch.mock.calls.filter(([, i]) => (i as RequestInit | undefined)?.method === "POST").map(([u, i]) => ({ url: String(u), body: JSON.parse(String((i as RequestInit).body)) }));

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 11, 19, 12));
  document.documentElement.classList.add("ui-d4");
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
  window.matchMedia = ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} })) as never;
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
  h.fetch.mockImplementation(async () => new Response("[]", { status: 200 }));
  vi.stubGlobal("fetch", h.fetch);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  document.documentElement.classList.remove("ui-d4");
});

describe("o que cada formulário grava", () => {
  it("Agentes, avisos: início e fim em data e hora locais; limpar o fim tira o campo", () => {
    const aviso = { id: "n1", title: "Aviso", message: "x", startsAt: "2027-01-05T08:00", endsAt: "2027-01-06T08:00" };
    let gravado: Record<string, unknown> = { notices: [aviso] };
    const Tela = () => {
      const [config, setConfig] = React.useState(gravado);
      return (
        <AgentFormContext.Provider value={true}>
          <NoticesStep config={config} onChange={(k, v) => setConfig((gravado = { ...gravado, [k]: v }))} />
        </AgentFormContext.Provider>
      );
    };
    mostrar(<Tela />);
    escolherData(campo("Começa"), QUANDO);
    expect(gravado.notices).toEqual([{ ...aviso, startsAt: QUANDO }]);
    escolherData(campo(/^Termina/), "");
    expect(gravado.notices).toEqual([{ ...aviso, startsAt: QUANDO, endsAt: undefined }]);
  });

  it("Agentes, calendário: dia civil no início; limpar o fim tira o campo", () => {
    const onChange = vi.fn();
    mostrar(
      <AgentFormContext.Provider value={true}>
        <CalendarStep agentId="a1" config={{ calendar: { events: [{ id: "e1", start: "2027-01-05", end: "2027-01-06", title: "Feriado" }] } }} onChange={onChange} />
      </AgentFormContext.Provider>,
    );
    escolherData(campo("Início de Feriado"), DIA);
    expect(onChange.mock.lastCall![1].events[0].start).toBe(DIA);
    escolherData(campo("Fim de Feriado"), "");
    expect(onChange.mock.lastCall![1].events[0].end).toBeUndefined();
  });

  it("Campanha, agendamento: data e hora locais", () => {
    const Tela = () => {
      const [v, setV] = React.useState("");
      return (
        <>
          <StepSchedule p={{ type: "TEXT", scheduledAt: v, onScheduledAtChange: setV, sendRate: 20, audience: { status: "idle" } } as never} errors={{}} when="date" onWhenChange={nada} nowMs={Date.now()} onTouch={nada} />
          <output data-testid="gravado">{v}</output>
        </>
      );
    };
    mostrar(<Tela />);
    escolherData(campo("Dia e hora"), QUANDO);
    expect(screen.getByTestId("gravado").textContent).toBe(QUANDO);
  });

  it("Campanha, público 'Criado desde': dia civil; limpar tira o filtro", () => {
    let filtros: Record<string, unknown> = {};
    const p = new Proxy({ filters: filtros, onFiltersChange: (fn: (f: typeof filtros) => typeof filtros) => { filtros = fn(filtros); }, audience: { status: "idle" }, audienceMode: "filters", options: { pipelines: [], tags: [], users: [] } } as Record<string, unknown>, {
      get: (o, k: string) => (k in o ? o[k] : k.startsWith("on") ? nada : []),
    });
    const { container } = mostrar(<StepAudience p={p as never} errors={{}} />);
    const desde = container.querySelector<HTMLElement>("#d4cn-since");
    expect(desde).toBeTruthy();
    escolherData(desde!, DIA);
    expect(filtros).toEqual({ createdAfter: DIA });
  });

  it("Produto, turma: início em dia civil", async () => {
    h.fetch.mockImplementation(async (_u: RequestInfo | URL, i?: RequestInit) => new Response(JSON.stringify(i?.method === "POST" ? { product: { id: "novo" } } : {}), { status: 200, headers: { "content-type": "application/json" } }));
    mostrar(<ProductDialog open onOpenChange={nada} productId={null} />);
    fireEvent.change(await screen.findByLabelText("Nome"), { target: { value: "Direito" } });
    fireEvent.click(screen.getByRole("radio", { name: /Curso/, hidden: true }));
    fireEvent.click(botao(/Adicionar turma|Nova turma/));
    fireEvent.change(within(screen.getByRole("group", { name: "Turma 1", hidden: true })).getByLabelText("Nome"), { target: { value: "Noite" } });
    escolherData(campo("Início"), DIA);
    fireEvent.click(botao("Criar produto"));
    // Criar manda dois pedidos; a turma vai no segundo, com o cadastro inteiro.
    const enviados = () => h.fetch.mock.calls.map(([, i]) => String((i as RequestInit | undefined)?.body ?? "")).join("\n");
    await waitFor(() => expect(enviados()).toContain('"classes":['));
    expect(enviados()).toContain(`"startsAt":"${DIA}"`);
  });

  it.each(["inline", "panel"] as const)("Automações, alterar campo (%s): dia civil", (variant) => {
    const onChange = vi.fn();
    const { container } = mostrar(<UpdateFieldValueControl fieldType="DATE" options={[]} value="2027-01-05" onChange={onChange} variant={variant as never} />);
    escolherData(container.querySelector<HTMLElement>('input[type="date"], [data-d4-date] button')!, DIA);
    expect(onChange).toHaveBeenLastCalledWith(DIA);
  });

  it("Pipeline, editar em massa: previsão e campo do tipo data em dia civil", async () => {
    h.fetch.mockImplementation(async (u: RequestInfo | URL) =>
      new Response(JSON.stringify(String(u).includes("entity=deal") ? [{ id: "c1", name: "vencimento", label: "Vencimento", type: "DATE", options: [], required: false }] : []), { status: 200 }));
    mostrar(<BulkEditFieldsDialog open onOpenChange={nada} dealIds={["d1", "d2"]} onEnqueued={nada} />);
    escolherData(await screen.findByLabelText("Vencimento"), DIA);
    escolherData(campo("Previsão de fechamento"), "2027-03-01");
    fireEvent.click(botao("Aplicar alterações"));
    await waitFor(() => expect(corpos()).toHaveLength(1));
    expect(corpos()[0].body).toMatchObject({ dealNative: { expectedClose: "2027-03-01" }, updates: [{ fieldId: "c1", value: DIA }] });
  });

  it("E-mail, ausência: início e fim viram ISO no fuso local", async () => {
    h.ooo.mockResolvedValue({});
    mostrar(<EmailRulesModal open onOpenChange={nada} customFolders={[]} accounts={[{ id: "e1", email: "v@a.com", oooEnabled: true, oooMessage: "x", oooStartsAt: null, oooEndsAt: null }] as never} />);
    fireEvent.click(await screen.findByRole("button", { name: "Fora do escritório", hidden: true }));
    escolherData(campo(/^Início/), QUANDO);
    escolherData(campo(/^Fim/), "2027-02-12T18:00");
    fireEvent.click(botao(/^Salvar/));
    await waitFor(() => expect(h.ooo).toHaveBeenCalled());
    expect(h.ooo.mock.calls[0][1]).toMatchObject({ oooStartsAt: QUANDO_ISO, oooEndsAt: new Date(2027, 1, 12, 18).toISOString() });
  });

  it("Inbox, agendar mensagem: ISO no fuso local", async () => {
    h.agendar.mockResolvedValue({});
    mostrar(<ScheduleDialog open onClose={nada} conversationId="cv1" initialContent="Oi" />);
    escolherData(campo(/^Data/), DIA);
    fireEvent.change(campo(/^Hora/), { target: { value: "14:35" } });
    fireEvent.click(botao(/^Agendar/));
    await waitFor(() => expect(h.agendar).toHaveBeenCalled());
    expect(JSON.stringify(h.agendar.mock.calls[0])).toContain(QUANDO_ISO);
  });

  it("Tokens de API: dia civil", () => {
    const onExpiry = vi.fn();
    mostrar(<ApiTokenCreateDialogD4 open busy={false} name="ERP" expiry="" createdToken={null} copied={false} errorText={null} onName={nada} onExpiry={onExpiry} onSubmit={nada} onCopy={nada} onClose={nada} />);
    escolherData(campo(/^Expira em/), DIA);
    expect(onExpiry).toHaveBeenLastCalledWith(DIA);
  });

  it("Pipeline, novo negócio: data prevista igual à de sempre", async () => {
    h.criarNegocio.mockResolvedValue({ id: "d9" });
    mostrar(<AddDealDialog open onOpenChange={nada} stages={[{ id: "s1", name: "Novo" }]} defaultStageId="s1" pipelineId="p1" />);
    escolherData(campo("Data prevista"), DIA);
    fireEvent.click(botao("Criar negócio"));
    await waitFor(() => expect(h.criarNegocio).toHaveBeenCalled());
    expect(h.criarNegocio.mock.calls[0][0].expectedClose).toBe(new Date(2027, 1, 10, 12).toISOString());
  });

  it("Cotas e descontos: vale desde e vale até em dia civil", () => {
    const de = vi.fn();
    const ate = vi.fn();
    const v = { namePlaceholder: "", name: "", onName: nada, type: "PERCENT", onType: nada, value: "", onValue: nada, productId: "", onProductId: nada, products: [], anyProductLabel: "Todos", validFrom: "", onValidFrom: de, validTo: "2027-01-05", onValidTo: ate, exclusionGroup: "", onExclusionGroup: nada, maxStacks: "", onMaxStacks: nada, calcMode: "BASE", onCalcMode: nada, active: true, onActive: nada };
    mostrar(<DiscountFieldsD4 {...(v as unknown as React.ComponentProps<typeof DiscountFieldsD4>)} />);
    escolherData(campo("Vale desde"), DIA);
    expect(de).toHaveBeenLastCalledWith(DIA);
    escolherData(campo(/^Vale até/), "");
    expect(ate).toHaveBeenLastCalledWith("");
  });

  it("Bwipo Chat, nova reunião: ISO no fuso local", async () => {
    h.criarItem.mockResolvedValue({});
    const { baseElement } = mostrar(<CreateWorkItemDialog open onOpenChange={nada} roomId="r1" type="meeting" seedText="Alinhamento" />);
    escolherData(baseElement.querySelector<HTMLElement>('input[type="datetime-local"], [data-d4-date] button')!, QUANDO);
    fireEvent.click(botao(/^Criar/));
    await waitFor(() => expect(h.criarItem).toHaveBeenCalled());
    expect(h.criarItem.mock.calls[0][0].startsAt).toBe(QUANDO_ISO);
  });

  it("Bwipo Chat, editar reunião: início e fim em ISO no fuso local", async () => {
    h.editarItem.mockResolvedValue({});
    const item = { id: "w1", type: "meeting", title: "Alinhamento", startsAt: null, endsAt: null, callUrl: null, entries: [] } as unknown as WorkItem;
    mostrar(<EditWorkItemDialog open onOpenChange={nada} item={item} variant="d4" />);
    escolherData(campo("Início"), QUANDO);
    escolherData(campo("Fim"), "2027-02-10T15:35");
    fireEvent.click(botao(/^Salvar/));
    await waitFor(() => expect(h.editarItem).toHaveBeenCalled());
    expect(h.editarItem.mock.calls[0][1]).toMatchObject({ startsAt: QUANDO_ISO, endsAt: new Date(2027, 1, 10, 15, 35).toISOString() });
  });
});
