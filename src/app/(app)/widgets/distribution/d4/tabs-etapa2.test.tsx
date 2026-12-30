/** @vitest-environment jsdom */
/**
 * Etapa 2 da D4: aba Histórico (Inteligente e Por Leads) e Equipe no modo Por Leads.
 * Hooks de dados trocados por dublês; o que se confere é o que a tela faz com eles.
 */
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { DistTabContext } from "./tabs";

const m = vi.hoisted(() => ({
  logs: { data: undefined as unknown, isLoading: false, error: null as Error | null, refetch: vi.fn(), hasNextPage: false, isFetchingNextPage: false, fetchNextPage: vi.fn() },
  stats: { data: { departments: [] } as unknown },
  participants: { data: undefined as unknown, isLoading: false, error: null as Error | null, refetch: vi.fn() },
  lstats: { data: undefined as unknown },
  lhistory: { data: undefined as unknown, isLoading: false, hasNextPage: true, isFetchingNextPage: false, fetchNextPage: vi.fn() },
  update: vi.fn(),
  bulk: vi.fn(),
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock("next/link", () => ({
  default: ({ children, href, ...rest }: { children?: ReactNode; href: string }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock("sonner", () => ({ toast: m.toast }));
vi.mock("@/features/distribution/hooks", () => ({
  useDistributionLogs: () => m.logs,
  useDistributionDepartmentStats: () => m.stats,
}));
vi.mock("@/features/distribution/leads-hooks", () => ({
  useLeadsParticipants: () => m.participants,
  useLeadsStats: () => m.lstats,
  useLeadsHistory: () => m.lhistory,
  useUpdateLeadsParticipant: () => ({ mutate: m.update, isPending: false }),
  useBulkAddLeadsParticipants: () => ({ mutate: m.bulk, isPending: false }),
  useLeadsEligibilityOverride: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));
vi.mock("@/features/distribution/leads-eligibility", () => ({
  describeEligibilityBadge: (e: { eligibleNow: boolean } | undefined) => (e ? { label: e.eligibleNow ? "Elegível" : "Inelegível", tone: e.eligibleNow ? "ok" : "off", detail: "regra" } : null),
  EligibilityOverrideDialog: ({ participant }: { participant: { name: string } | null }) => (participant ? <div role="dialog">liberar {participant.name}</div> : null),
}));
vi.mock("../leads-view", () => ({
  ObservationNoteDialog: ({ participant }: { participant: { name: string } | null }) => (participant ? <div role="dialog">observação {participant.name}</div> : null),
  departmentLabel: (d?: { name: string }[]) => (d?.length ? d.map((x) => x.name).join(", ") : "Sem departamento"),
  formatDateTime: () => "10/03 12:00",
  participantNote: (p: { note?: string | null }) => p.note ?? "",
  useParticipantSave: () => ({
    updateMut: { isPending: false },
    save: (userId: string, input: unknown) => m.update({ userId, input }),
  }),
}));

import { HistoricoLeads } from "./historico-leads";
import { TabEquipeLeads } from "./tab-equipe-leads";
import { TabHistorico } from "./tab-historico";

const ctx = (over: Partial<DistTabContext> = {}): DistTabContext =>
  ({
    canManage: true,
    currentUserId: "u1",
    currentUserImage: null,
    responsibles: [
      { userId: "u9", name: "Novo Membro", email: "novo@x.com", role: "MEMBER" },
      { userId: "u8", name: "Chefe", email: "chefe@x.com", role: "ADMIN" },
    ],
    departments: [{ id: "d1", name: "Comercial", color: "blue" }],
    mode: "smart",
    viewMode: "smart",
    setViewMode: vi.fn(),
    period: { from: "", to: "" },
    setPeriod: vi.fn(),
    ...over,
  }) as unknown as DistTabContext;

const log = (id: string, over: Record<string, unknown> = {}) => ({
  id,
  createdAt: "2026-03-10T15:00:00.000Z",
  success: true,
  reason: "ASSIGNED",
  triggerSource: "INBOUND",
  selectedUserId: "u1",
  selectedUserName: "Ana Souza",
  contactId: null,
  contactName: "Marina Duarte",
  contactPhone: "+5511999990101",
  conversationId: "cv1",
  conversationNumber: 5130,
  departmentId: "d1",
  departmentName: "Comercial",
  ...over,
});

beforeEach(() => {
  m.logs = { ...m.logs, data: { pages: [{ items: [log("1"), log("2", { success: false, reason: "NO_ELIGIBLE_RESPONSIBLE", selectedUserName: null, contactName: "Sérgio Paiva", conversationId: null })] }] }, isLoading: false, error: null, hasNextPage: false };
  m.stats = { data: { departments: [] } };
  m.participants = { ...m.participants, data: undefined, isLoading: false, error: null };
  m.update.mockReset();
  m.bulk.mockReset();
  m.lhistory.fetchNextPage.mockReset();
});
afterEach(() => cleanup());

/** Abre a escolha pelo nome do gatilho e devolve as opções da lista. */
async function openChoice(name: string) {
  fireEvent.click(screen.getByRole("combobox", { name }));
  await act(async () => void (await new Promise((r) => setTimeout(r, 25))));
  return within(screen.getByRole("listbox", { name })).getAllByRole("option");
}

/** As linhas do histórico (o gatilho de período também tem `aria-expanded`). */
const rows = () => screen.getAllByRole("button", { expanded: false }).filter((b) => !b.hasAttribute("aria-haspopup"));

describe("Histórico (Inteligente)", () => {
  it("lista os registros e abre os detalhes com o link da conversa", () => {
    render(<TabHistorico ctx={ctx()} />);
    expect(screen.getByText("Marina Duarte")).toBeTruthy();
    expect(screen.getByText("Sérgio Paiva")).toBeTruthy();
    const row = rows()[0]!;
    expect(row.textContent).toBe("Ver detalhes");
    fireEvent.click(row);
    expect(row.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByText("ASSIGNED")).toBeTruthy();
    expect(screen.getByRole("link", { name: /Abrir conversa/ })).toBeTruthy();
  });

  it("volta 2 (B): a origem aparece em português nas linhas, nos detalhes e no filtro, sem código cru", async () => {
    m.logs = { ...m.logs, data: { pages: [{ items: [log("1", { triggerSource: "AUTOMATION+SYSTEM" }), log("2", { triggerSource: "AI_AGENT" }), log("3", { triggerSource: "RETRY" })] }] } };
    render(<TabHistorico ctx={ctx()} />);
    expect(screen.getByText("· Automação + Sistema")).toBeTruthy();
    expect(screen.getByText("· Agente de IA")).toBeTruthy();
    expect(screen.getByText("· Reprocessar")).toBeTruthy();
    const opts = (await openChoice("Origem")).map((o) => o.textContent);
    expect(opts).toEqual(["Todas as origens", "Agente de IA", "Automação", "Reprocessar", "Sistema"]);
    fireEvent.click(screen.getByRole("option", { name: "Agente de IA" }));
    expect(screen.getByRole("combobox", { name: "Origem" }).textContent).toContain("Agente de IA");
    expect(screen.queryByText("· Reprocessar")).toBeNull();
    fireEvent.click(rows()[0]!);
    expect(screen.queryByText("AI_AGENT")).toBeNull();
  });

  it("registro sem conversa avisa que não há vínculo", () => {
    render(<TabHistorico ctx={ctx()} />);
    fireEvent.click(rows()[1]!);
    expect(screen.getByText("Conversa não vinculada.")).toBeTruthy();
  });

  it("filtra por resultado e limpa os filtros", async () => {
    render(<TabHistorico ctx={ctx()} />);
    await openChoice("Resultado");
    fireEvent.click(screen.getByRole("option", { name: "Sem responsável" }));
    expect(screen.queryByText("Marina Duarte")).toBeNull();
    expect(screen.getByText("Sérgio Paiva")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Limpar filtros/ }));
    expect(screen.getByText("Marina Duarte")).toBeTruthy();
  });

  it("erro não vira lista vazia: mostra o motivo e tenta de novo", () => {
    m.logs = { ...m.logs, data: undefined, error: new Error("falhou"), isLoading: false };
    render(<TabHistorico ctx={ctx()} />);
    expect(screen.getByText("Não foi possível carregar o histórico")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));
    expect(m.logs.refetch).toHaveBeenCalled();
  });

  it("sem registros e filtro sem resultado têm mensagens diferentes", () => {
    m.logs = { ...m.logs, data: { pages: [{ items: [] }] } };
    render(<TabHistorico ctx={ctx()} />);
    expect(screen.getByText("Nenhuma distribuição registrada")).toBeTruthy();
    cleanup();
    m.logs = { ...m.logs, data: { pages: [{ items: [log("1")] }] } };
    render(<TabHistorico ctx={ctx()} />);
    fireEvent.change(screen.getByLabelText("Buscar por contato, telefone, responsável ou departamento"), { target: { value: "zzz" } });
    expect(screen.getByText("Nada com esses filtros")).toBeTruthy();
  });
});

const person = (userId: string, over: Record<string, unknown> = {}) => ({
  userId,
  name: `Pessoa ${userId}`,
  email: `${userId}@x.com`,
  avatarUrl: null,
  status: "ACTIVE",
  weight: 2,
  note: "",
  slots: [0, 1, 2, 3, 4].map((i) => ({ slotIndex: i, active: i < 2, lastAssignedAt: null })),
  totalReceived: 0,
  departments: [{ id: "d1", name: "Comercial" }],
  eligibility: { eligibleNow: true, reason: "RULES_OFF", override: null },
  ...over,
});

const rowOf = (name: string) => screen.getAllByText(name).map((el) => el.closest("tr")).find(Boolean)!;

describe("Equipe (Por Leads)", () => {
  beforeEach(() => {
    m.participants = { ...m.participants, data: { participants: [person("a"), person("b", { status: "INACTIVE", weight: 0 })] } };
    m.lstats = { data: { total: 10, byUser: [{ userId: "a", name: "Pessoa a", count: 7 }], ranking: [{ userId: "a", name: "Pessoa a", count: 7 }] } };
  });

  it("mostra recebidos, indicadores e o resumo da equipe", () => {
    render(<TabEquipeLeads ctx={ctx({ mode: "leads" })} />);
    expect(screen.getByText("Leads distribuídos")).toBeTruthy();
    expect(screen.getByText("de 2 na equipe")).toBeTruthy();
    expect(screen.getByText("2 consultores")).toBeTruthy();
    const rowA = rowOf("Pessoa a");
    expect(within(rowA).getByText("7")).toBeTruthy();
  });

  it("peso e status gravam pelo mesmo hook da clássica", () => {
    render(<TabEquipeLeads ctx={ctx({ mode: "leads" })} />);
    const rowA = rowOf("Pessoa a");
    fireEvent.click(within(rowA).getByRole("button", { name: "4" }));
    expect(m.update).toHaveBeenCalledWith({ userId: "a", input: { weight: 4 } });
    fireEvent.click(screen.getByRole("button", { name: "Ativar Pessoa b" }));
    expect(m.update).toHaveBeenCalledWith({ userId: "b", input: { status: "ACTIVE" } });
  });

  it("sem permissão para gerenciar não há ações nem adicionar", () => {
    render(<TabEquipeLeads ctx={ctx({ mode: "leads", canManage: false })} />);
    expect(screen.queryByRole("button", { name: /Adicionar consultores/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /Inativar/ })).toBeNull();
    const rowA = rowOf("Pessoa a");
    fireEvent.click(within(rowA).getByRole("button", { name: "4" }));
    expect(m.update).not.toHaveBeenCalled();
  });

  it("elegibilidade e observação abrem os diálogos da clássica", () => {
    render(<TabEquipeLeads ctx={ctx({ mode: "leads" })} />);
    fireEvent.click(screen.getByRole("button", { name: /Pausar até… — Pessoa a/ }));
    expect(screen.getByRole("dialog").textContent).toContain("liberar Pessoa a");
    cleanup();
    render(<TabEquipeLeads ctx={ctx({ mode: "leads" })} />);
    fireEvent.click(screen.getByRole("button", { name: /observação de Pessoa a/ }));
    expect(screen.getByRole("dialog").textContent).toContain("observação Pessoa a");
  });

  it("adicionar consultores oferece só membros que ainda não estão no rodízio", () => {
    render(<TabEquipeLeads ctx={ctx({ mode: "leads" })} />);
    fireEvent.click(screen.getByRole("button", { name: /Adicionar consultores/ }));
    expect(screen.queryByText("Chefe")).toBeNull();
    expect(screen.getByText("Novo Membro")).toBeTruthy();
  });

  it("achado 16: busca de consultor por nome, e-mail ou departamento", () => {
    m.participants = {
      ...m.participants,
      data: { participants: [person("a"), person("b", { name: "Zélia Prado", departments: [{ id: "d2", name: "Suporte" }] })] },
    };
    render(<TabEquipeLeads ctx={ctx({ mode: "leads" })} />);
    const box = screen.getByLabelText("Buscar consultor por nome, e-mail ou departamento");
    fireEvent.change(box, { target: { value: "zélia" } });
    const table = () => screen.getByRole("table", { name: "Consultores no rodízio" });
    expect(within(table()).queryByText("Pessoa a")).toBeNull();
    expect(within(table()).getByText("Zélia Prado")).toBeTruthy();
    expect(screen.getByText("1 consultor de 2")).toBeTruthy();
    fireEvent.change(box, { target: { value: "suporte" } });
    expect(screen.getByText("Zélia Prado")).toBeTruthy();
    fireEvent.change(box, { target: { value: "nada disso" } });
    expect(screen.getByText("Ninguém com essa busca")).toBeTruthy();
    fireEvent.change(box, { target: { value: "" } });
    expect(screen.getByText("2 consultores")).toBeTruthy();
  });

  it("lista vazia explica o próximo passo", () => {
    m.participants = { ...m.participants, data: { participants: [] } };
    render(<TabEquipeLeads ctx={ctx({ mode: "leads" })} />);
    expect(screen.getByText("Nenhum consultor configurado")).toBeTruthy();
  });
});

describe("Histórico (Por Leads)", () => {
  beforeEach(() => {
    m.participants = { ...m.participants, data: { participants: [person("a")] } };
    m.lstats = { data: { total: 3, byUser: [], ranking: [{ userId: "a", name: "Pessoa a", count: 3 }] } };
    m.lhistory = { ...m.lhistory, data: { pages: [{ total: 9, nextCursor: "c", items: [{ id: "h1", createdAt: "2026-03-10T15:00:00Z", userId: "a", userName: "Pessoa a", slotIndex: 1, leadLabel: "+5511900000001" }] }] }, hasNextPage: true };
  });

  it("atribuições com posição e Carregar mais", () => {
    render(<HistoricoLeads ctx={ctx({ mode: "leads" })} />);
    expect(screen.getByText("+5511900000001")).toBeTruthy();
    expect(screen.getByText("· posição 2")).toBeTruthy();
    expect(screen.getByText("1 de 9 distribuições")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Carregar mais" }));
    expect(m.lhistory.fetchNextPage).toHaveBeenCalled();
  });

  it("troca para o ranking", () => {
    render(<HistoricoLeads ctx={ctx({ mode: "leads" })} />);
    fireEvent.click(screen.getByRole("button", { name: "Ranking" }));
    expect(screen.getByRole("list").textContent).toContain("Pessoa a");
  });
});
