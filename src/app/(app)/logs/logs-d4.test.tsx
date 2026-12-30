/** @vitest-environment jsdom */
/** Logs na nova interface (D4): cartão por dia, Detalhes com antes e depois, chips e estados. */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { IconBriefcase, IconList, IconPhone } from "@tabler/icons-react";

(globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

import { LOGS_VERB_D4, LogsExportD4, LogsFeedD4, LogsPeriodSegD4, type LogRowD4, type LogsFeedD4Props } from "./logs-d4";

const row = (over: Partial<LogRowD4> = {}): LogRowD4 => ({
  id: "ev1", occurredAt: new Date().toISOString(), time: "14:21", when: "26/12/2026 às 14:21",
  actor: { label: "Ana Souza", sublabel: null, kind: "HUMAN", avatarUrl: null, seed: "u1" },
  label: "Etapa alterada", entityType: "Negócio", entityLabel: "Plano Pro", entityIcon: IconBriefcase,
  origin: "WhatsApp", detail: "Novo lead → Qualificação", change: null, href: "/pipeline?deal=d1", hrefLabel: "Abrir negócio",
  entityId: "d1", danger: false, ...over,
});

const onType = vi.fn();
const onClear = vi.fn();
const onRetry = vi.fn();
const onCopyId = vi.fn();
const base = (over: Partial<LogsFeedD4Props> = {}): LogsFeedD4Props => ({
  rows: [row(), row({ id: "ev2", danger: true, actor: { label: "Sistema", sublabel: null, kind: "SYSTEM", avatarUrl: null, seed: "s" }, change: { field: "Valor", before: "R$ 1.000", after: "R$ 2.500" } })],
  loading: false, error: false, onRetry, scope: null, demoBanner: null, searchBar: <input aria-label="Buscar" />,
  filtering: false, onClearFilters: onClear,
  types: [{ value: "ALL", label: "Todos", icon: IconList }, { value: "DEAL", label: "Negócios", icon: IconBriefcase, count: 5 }, { value: "__calls", label: "Ligações", icon: IconPhone, pending: "Dado pendente: x" }],
  type: "ALL", onType, page: 1, canPrev: false, canNext: true, onPrev: vi.fn(), onNext: vi.fn(), perPage: 25, onPerPage: vi.fn(),
  onCopyId, onCopyLink: vi.fn(), ...over,
});

beforeEach(() => { onType.mockReset(); onClear.mockReset(); onRetry.mockReset(); onCopyId.mockReset(); });
afterEach(() => cleanup());

describe("LogsFeedD4", () => {
  it("agrupa por dia e abre os detalhes com antes e depois", () => {
    render(<LogsFeedD4 {...base()} />);
    expect(screen.getByText("2 eventos")).toBeTruthy();
    const btns = screen.getAllByRole("button", { name: /Detalhes/ });
    fireEvent.click(btns[1]);
    expect(screen.getByRole("table", { name: "O que mudou" })).toBeTruthy();
    expect(screen.getByText("R$ 2.500")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Copiar identificador" }));
    expect(onCopyId).toHaveBeenCalledWith("ev2");
  });

  it("frase do protótipo para tipo conhecido; os outros ficam neutros", () => {
    render(<LogsFeedD4 {...base({ rows: [row({ verb: "criou o negócio", entityLabel: "Plano Pro — Acme Ltda" }), row({ id: "ev3", verb: null, label: "Mensagem lida", entityLabel: "Marina" })] })} />);
    const texts = [...document.querySelectorAll(".d4-k1-lg-text")].map((p) => p.textContent?.replace(/\s+/g, " ").trim());
    expect(texts[0]).toBe("Ana Souza criou o negócio Plano Pro — Acme Ltda");
    expect(texts[1]).toBe("Ana Souza · Mensagem lida · Marina");
  });

  it("linha neutra sem nome da entidade e quando quem fez foi o sistema", () => {
    const system = { label: "Sistema", sublabel: null, kind: "SYSTEM" as const, avatarUrl: null, seed: "s" };
    render(<LogsFeedD4 {...base({ rows: [row({ verb: "mudou a etapa de", entityLabel: null }), row({ id: "ev4", actor: system, label: "Contato criado", entityLabel: "Carla Mendes" })] })} />);
    const texts = [...document.querySelectorAll(".d4-k1-lg-text")].map((p) => p.textContent?.replace(/\s+/g, " ").trim());
    expect(texts).toEqual(["Ana Souza · Etapa alterada", "Contato criado · Carla Mendes"]);
  });

  it("Nota adicionada não tem verbo: o evento grava o nome de quem escreveu", () => {
    expect(LOGS_VERB_D4.NOTE_ADDED).toBeUndefined();
    expect(LOGS_VERB_D4.CREATED).toBe("criou o negócio");
  });

  it("vazio com busca diz o texto procurado; sem busca, sugere mudar os filtros", () => {
    const { rerender } = render(<LogsFeedD4 {...base({ rows: [], filtering: true, query: "zzqq" })} />);
    expect(screen.getByText("Nada encontrado para “zzqq”. Busque pelo nome da pessoa ou do contato.")).toBeTruthy();
    rerender(<LogsFeedD4 {...base({ rows: [], filtering: true, query: "" })} />);
    expect(screen.getByText("Mude o tipo, a pessoa ou o período para ver mais eventos.")).toBeTruthy();
  });

  it("chip de tipo sem filtro na API fica desligado com dado pendente; os outros filtram", () => {
    render(<LogsFeedD4 {...base()} />);
    const calls = screen.getByRole("button", { name: /Ligações/ }) as HTMLButtonElement;
    expect(calls.disabled).toBe(true);
    expect(calls.title).toMatch(/^Dado pendente/);
    fireEvent.click(screen.getByRole("button", { name: /Negócios/ }));
    expect(onType).toHaveBeenCalledWith("DEAL");
  });

  it("erro com Tentar de novo e vazio por filtro com Limpar filtros", () => {
    const { rerender } = render(<LogsFeedD4 {...base({ error: true })} />);
    fireEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));
    expect(onRetry).toHaveBeenCalled();
    rerender(<LogsFeedD4 {...base({ rows: [], filtering: true })} />);
    fireEvent.click(screen.getAllByRole("button", { name: /Limpar filtros/ })[0]);
    expect(onClear).toHaveBeenCalled();
  });
});

describe("Exportar e período", () => {
  it("Exportar abre o menu do protótipo: itens desligados, descrição do protótipo, um selo e a explicação no title", () => {
    render(<LogsExportD4 summary="248 eventos nos últimos 30 dias" />);
    const b = screen.getByRole("button", { name: /Exportar/ }) as HTMLButtonElement;
    expect(b.disabled).toBe(false);
    fireEvent.click(b);
    const items = screen.getAllByRole("menuitem") as HTMLButtonElement[];
    expect(items.map((i) => i.getAttribute("data-d4-label"))).toEqual(["Planilha (CSV)", "JSON", "Enviar por e-mail"]);
    expect(items[0].textContent).toContain("Uma linha por evento, com antes e depois");
    expect(items[1].textContent).toContain("Para auditoria ou integração");
    expect(items[2].textContent).toBe("Enviar por e-mail");
    for (const i of items) {
      expect(i.disabled).toBe(true);
      expect(i.title).toBe("Dado pendente: a exportação de Logs ainda não existe");
      expect(i.textContent).not.toMatch(/servidor|Dado pendente/);
    }
    expect(screen.getAllByText("Dado pendente")).toHaveLength(1);
    expect(screen.getByText("248 eventos nos últimos 30 dias")).toBeTruthy();
  });
  it("sem total na tela, o menu não tem a linha de resumo", () => {
    render(<LogsExportD4 />);
    fireEvent.click(screen.getByRole("button", { name: /Exportar/ }));
    expect(screen.queryByText(/eventos nos/)).toBeNull();
    expect(screen.getAllByText("Dado pendente")).toHaveLength(1);
  });
  it("segmentado Hoje · Ontem · 7 dias", () => {
    const on = vi.fn();
    render(<LogsPeriodSegD4 value="today" onChange={on} />);
    expect(screen.getByRole("button", { name: "Hoje" }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "7 dias" }));
    expect(on).toHaveBeenCalledWith("last_7");
  });
});
