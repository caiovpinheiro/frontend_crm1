/** @vitest-environment jsdom */
/**
 * Ligações na nova interface (D4): indicadores, cartão por dia, linha (tipo, contato, status),
 * Detalhes de perdida, vazio por filtro e segmento de direção.
 */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { CallRecord } from "../api/types";

(globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
vi.mock("next/link", () => ({
  default: ({ children, href, ...rest }: { children?: ReactNode; href: string }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));
const dial = vi.fn();
vi.mock("../hooks/use-deal-dial", () => ({ useDealDial: () => ({ dial, canDial: true, loading: false, error: null }) }));
vi.mock("../hooks/use-softphone", () => ({ useSoftphone: () => ({ status: "registered" }) }));

import { CallPlayerD4, CallSummaryD4, CallsListD4, CallsToolbarD4, callDuration, segmentOf, type CallsListD4Props } from "./calls-d4";

const now = new Date().toISOString();
function call(id: string, over: Partial<CallRecord> = {}): CallRecord {
  return {
    id, direction: "OUTBOUND", status: "COMPLETED", phone: "+55 11 90000-0000", durationSeconds: 125, startedAt: now, endedAt: null,
    recordUrl: null, contactId: "c" + id, dealId: null, extensionId: null, contact: { id: "c" + id, name: `Pessoa ${id}`, phone: "+55 11 90000-0000" },
    agent: { id: "u1", name: "Marina Albuquerque", avatarUrl: null }, ...over,
  };
}
const onClear = vi.fn();
function props(over: Partial<CallsListD4Props> = {}): CallsListD4Props {
  return {
    calls: [call("1"), call("2", { direction: "INBOUND", status: "MISSED", durationSeconds: null, agent: null })],
    total: 2, loading: false, error: null, onRetry: vi.fn(), stats: { answered: 1, missed: 1, avg: 125, rate: 50 },
    toolbar: null, filtering: false, onClearFilters: onClear, page: 1, lastPage: 1, perPage: 50, onPage: vi.fn(), ...over,
  };
}

beforeEach(() => {
  dial.mockReset();
  onClear.mockReset();
});
afterEach(cleanup);

describe("CallsListD4", () => {
  it("mostra indicadores, o dia e as linhas", () => {
    render(<CallsListD4 {...props()} />);
    expect(screen.getByText("50% do total")).toBeTruthy();
    expect(screen.getByText(/^Hoje, /)).toBeTruthy();
    expect(screen.getByText("2 ligações")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Pessoa 1" }).getAttribute("href")).toBe("/contacts/c1");
    expect(screen.getByText("Atendente: Marina")).toBeTruthy();
    expect(screen.getByText("Sem duração")).toBeTruthy();
    // chip do status com ícone (protótipo), não bolinha
    expect(screen.getByText("Completada").closest(".d4-badge")?.querySelector("svg")).toBeTruthy();
  });

  it("ícones do protótipo: telefone em Atendidas e telefone cortado em Perdidas", () => {
    render(<CallsListD4 {...props()} />);
    const icon = (label: string) => screen.getByText(label).closest(".d4-kpi")?.querySelector("svg")?.getAttribute("class");
    expect(icon("Atendidas")).toContain("phone-call");
    expect(icon("Perdidas")).toContain("phone-off");
    expect(document.querySelector('.d4-cl-dir[data-d4-tone="danger"] svg')?.getAttribute("class")).toContain("phone-off");
  });

  it("Retornar liga pelo softphone e Detalhes abre o aviso de perdida", () => {
    render(<CallsListD4 {...props()} />);
    fireEvent.click(screen.getByRole("button", { name: /Retornar/ }));
    expect(dial).toHaveBeenCalled();
    fireEvent.click(screen.getAllByRole("button", { name: /Detalhes/ })[1]);
    expect(screen.getByText("Ligação perdida, sem gravação")).toBeTruthy();
  });

  // Produção (9d527c29, call-history-timeline.tsx:378-399 e call-history-list.tsx, `AudioPlayer` que toca ao montar):
  // um clique em ouvir já toca; outro clique fecha o player e para o som.
  it("Gravação: o primeiro clique já toca e o segundo para", () => {
    const play = vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(undefined);
    const pause = vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
    const [first] = props().calls;
    const src = "https://gravacoes.example/a.mp3";
    render(<CallsListD4 {...props({ calls: [{ ...first, recordUrl: src }], total: 1 })} />);
    expect(document.querySelector("audio")).toBeNull();
    const button = screen.getByRole("button", { name: "Gravação" });
    fireEvent.click(button);
    const audio = document.querySelector("audio") as HTMLAudioElement;
    expect(play).toHaveBeenCalledTimes(1);
    expect(play.mock.contexts[0]).toBe(audio);
    expect(audio.getAttribute("src")).toBe(src);
    fireEvent.click(button);
    expect(document.querySelector("audio")).toBeNull();
    expect(pause).toHaveBeenCalledTimes(1);
    play.mockRestore();
    pause.mockRestore();
  });

  it("telefone com a máscara de Canais; número que não é telefone fica como veio", () => {
    const base = props().calls[0];
    render(
      <CallsListD4
        {...props({
          calls: [
            { ...base, id: "a", contact: { id: "ca", name: "Helena", phone: "+5511987654321" } },
            { ...base, id: "b", contact: null, contactId: null, phone: "8533224455" },
            { ...base, id: "c", contact: null, contactId: null, phone: "2041" },
            { ...base, id: "d", contact: { id: "cd", name: "+5531988887777", phone: null }, phone: "0800" },
          ],
        })}
      />,
    );
    expect(screen.getByText("+55 (11) 98765-4321")).toBeTruthy();
    expect(screen.getByText("+55 (85) 3322-4455")).toBeTruthy();
    expect(screen.getByText("2041")).toBeTruthy();
    expect(screen.getByRole("link", { name: "+55 (31) 98888-7777" })).toBeTruthy();
  });

  it("vazio por filtro oferece Limpar filtros", () => {
    render(<CallsListD4 {...props({ calls: [], total: 0, filtering: true, query: "zzzz" })} />);
    expect(screen.getByText("Nada encontrado para “zzzz”. Busque por nome ou número.")).toBeTruthy();
    expect(screen.getByText("0 ligações")).toBeTruthy();
    expect(screen.getByRole("navigation", { name: "Páginas" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Limpar filtros/ }));
    expect(onClear).toHaveBeenCalled();
  });
});

describe("CallsToolbarD4", () => {
  it("segmento marca o filtro de direção", () => {
    const onSegment = vi.fn();
    render(<CallsToolbarD4 search="" onSearch={vi.fn()} segment="all" onSegment={onSegment} status="" onStatus={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Todas" }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: /Perdidas/ }));
    expect(onSegment).toHaveBeenCalledWith("missed");
  });

  it("utilitários", () => {
    expect(callDuration(368)).toBe("06:08");
    expect(segmentOf(undefined, "MISSED")).toBe("missed");
    expect(segmentOf("INBOUND")).toBe("in");
  });
});

describe("CallPlayerD4 / CallSummaryD4", () => {
  beforeEach(() => {
    dial.mockReset();
  });
  afterEach(() => {
    cleanup();
  });

  it("abre pausado com a duração da ligação, toca no áudio real e troca a velocidade", () => {
    const play = vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(function (this: HTMLMediaElement) {
      this.dispatchEvent(new Event("play"));
      return Promise.resolve();
    });
    render(<CallPlayerD4 src="https://gravacoes.example/a.mp3" seconds={724} who="Helena" />);
    expect(screen.getByRole("group", { name: "Gravação da ligação com Helena" })).toBeTruthy();
    expect(screen.getByText("00:00")).toBeTruthy();
    expect(screen.getByText("12:04")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Reproduzir gravação" }));
    expect(play).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "Pausar gravação" })).toBeTruthy();
    const speed = screen.getByRole("button", { name: "Velocidade de reprodução: 1 vez" });
    fireEvent.click(speed);
    expect(speed.textContent).toBe("1,5×");
    expect((document.querySelector("audio") as HTMLAudioElement).playbackRate).toBe(1.5);
    expect(screen.getByRole("link", { name: "Baixar gravação" }).getAttribute("href")).toBe("https://gravacoes.example/a.mp3");
    play.mockRestore();
  });

  it("não vira link de baixar com endereço que não é http(s)", () => {
    render(<CallPlayerD4 src="javascript:alert(1)" seconds={null} who="Helena" />);
    expect(screen.queryByRole("link", { name: "Baixar gravação" })).toBeNull();
  });

  it("resumo da IA fica desligado com dado pendente", () => {
    const { container } = render(<CallSummaryD4 />);
    const box = container.querySelector(".d4-cl-sum") as HTMLElement;
    expect(box.getAttribute("aria-disabled")).toBe("true");
    const badge = screen.getByText("Dado pendente");
    expect(badge.previousElementSibling?.textContent).toBe("Resumo da Bwipo IA");
    expect(badge.title).toBe("O CRM ainda não faz o resumo das gravações.");
    expect(screen.getAllByText("—")).toHaveLength(3);
    expect(container.innerHTML).not.toMatch(/servidor/i);
    expect(screen.getByText("Assuntos")).toBeTruthy();
    expect(screen.getByText("Próximo passo")).toBeTruthy();
  });
});
