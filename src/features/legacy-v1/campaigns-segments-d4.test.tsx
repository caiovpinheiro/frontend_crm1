/** @vitest-environment jsdom */
/** Segmentos na nova interface (D4): lista, editor, OU desligado, salvar e excluir com confirmação. */
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

(globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
vi.mock("@/hooks/use-my-permissions", () => ({ useMyPermissions: () => ({ data: { permissions: ["*"] } }), useCan: () => true }));
vi.mock("@/hooks/use-user-role", () => ({ useUserRole: () => ({ role: "ADMIN", isSuperAdmin: false }) }));
vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => true }));

import { SegmentsD4, updatedAgo, type SegmentsD4Props } from "./campaigns-segments-d4";

const fetchMock = vi.fn();
const onSave = vi.fn();
const onDelete = vi.fn();
const segs = [
  { id: "s1", name: "Clientes ativos", filters: { lifecycleStage: "CUSTOMER" }, createdAt: "2026-12-01T10:00:00Z" },
  { id: "s2", name: "Leads", filters: { search: "ana" }, createdAt: "2026-12-02T10:00:00Z" },
];
function ui(over: Partial<SegmentsD4Props> = {}) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <SegmentsD4 segments={segs} loading={false} error={false} onRetry={vi.fn()} tags={[]} saving={false} onSave={onSave} onDelete={onDelete} {...over} />
    </QueryClientProvider>,
  );
}
beforeEach(() => {
  fetchMock.mockReset();
  onSave.mockReset();
  onDelete.mockReset();
  fetchMock.mockImplementation(async () => new Response(JSON.stringify({ count: 12, sample: [{ id: "c1", name: "Marina" }] }), { status: 200 }));
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe("SegmentsD4", () => {
  it("a lista diz há quanto tempo o segmento mudou", () => {
    const now = new Date(2026, 11, 29, 9, 0);
    const at = (d: number, h = 23) => updatedAgo(new Date(2026, 11, d, h).toISOString(), now);
    expect([at(29, 1), at(28), at(26)]).toEqual(["hoje", "ontem", "há 3 dias"]);
    expect(updatedAgo(new Date(2026, 9, 5).toISOString(), now)).toBe("em 05/10/2026");
    expect([updatedAgo(undefined), updatedAgo("x")]).toEqual(["", ""]);
  });

  it("abre o primeiro segmento no editor; OU fica desligado com dado pendente", async () => {
    ui();
    expect(screen.getByRole("heading", { name: "Editar segmento" })).toBeTruthy();
    expect((screen.getByLabelText("Nome do segmento") as HTMLInputElement).value).toBe("Clientes ativos");
    const ou = screen.getByRole("button", { name: "Qualquer condição (OU)" }) as HTMLButtonElement;
    expect(ou.disabled).toBe(true);
    expect(ou.title).toMatch(/^Dado pendente/);
  });

  // Produção (9d527c29, campaigns-segments.tsx:109-121 e 327): conta só no clique, com os filtros da tela.
  it("Prévia: nenhuma chamada nem nome de contato antes do clique; um clique, uma chamada", async () => {
    ui();
    fireEvent.click(screen.getByRole("button", { name: /^Leads/ }));
    fireEvent.change(screen.getByLabelText("Valor da condição 1"), { target: { value: "bia" } });
    await new Promise((r) => setTimeout(r, 600));
    expect(fetchMock).not.toHaveBeenCalled();
    expect(screen.queryByText(/Marina/)).toBeNull();
    const count = document.querySelector(".d4-k1-sg-count")!;
    expect(count.querySelector("[role=status]")?.textContent).toBe("—contatos. Total da base: Veja em Contatos");
    expect(count.querySelector(".d4-k1-sg-meter")?.childElementCount).toBe(0);
    expect(count.querySelector(".d4-k1-sg-meta")?.textContent).toContain("bia");
    // Lista: "—" em cada segmento; os selos ficam só no cabeçalho (Campanhas e Contatos).
    const rows = Array.from(document.querySelectorAll(".d4-k1-sg-end strong"));
    expect(rows.length).toBeGreaterThan(0);
    expect(new Set(rows.map((r) => r.textContent))).toEqual(new Set(["—"]));
    expect(document.querySelectorAll(".d4-k1-sg-cols [title^='Dado pendente']")).toHaveLength(2);
    fireEvent.click(screen.getByRole("button", { name: "Prévia" }));
    // Produção (campaigns-segments.tsx:331-333): só o número; a API manda nomes, a tela não mostra.
    // O total da base pediria outra chamada: fica "—" e a barra, vazia.
    const total = await screen.findByText("12");
    expect(total.closest("p")?.textContent).toBe("12contatos. Total da base: Veja em Contatos");
    expect(screen.queryByText(/Marina|Por exemplo/)).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(new URL(url, "http://x").pathname).toBe("/api/campaigns/preview");
    expect(init.method).toBe("POST");
    expect(JSON.parse(String(init.body))).toEqual({ filters: { search: "bia" } });
  });

  it("lista: um selo em cada cabeçalho (Campanhas e Contatos) e \"—\" em cada linha", () => {
    ui();
    const list = screen.getByRole("region", { name: "Segmentos salvos" });
    const heads = Array.from(list.querySelectorAll(".d4-k1-sg-cols > span"));
    expect(heads.map((h) => h.textContent)).toEqual(["Campanhas Dado pendente", "Contatos Dado pendente"]);
    expect(within(list).getAllByText("Dado pendente")).toHaveLength(2);
    for (const row of within(list).getAllByRole("button")) {
      expect(row.textContent).toContain("— campanhas");
      expect(row.textContent).not.toContain("Dado pendente");
    }
  });

  it("Novo segmento: nome vazio mostra erro; com nome salva com os filtros", async () => {
    onSave.mockResolvedValue({ id: "s9", name: "X", filters: {}, createdAt: "" });
    ui();
    fireEvent.click(screen.getByRole("button", { name: "Novo segmento" }));
    expect(screen.getByRole("heading", { name: "Novo segmento" })).toBeTruthy();
    await waitFor(() => expect(document.activeElement).toBe(screen.getByLabelText("Nome do segmento")));
    fireEvent.click(screen.getByRole("button", { name: "Salvar segmento" }));
    expect(screen.getByText("Dê um nome ao segmento para salvar.")).toBeTruthy();
    expect(onSave).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("Nome do segmento"), { target: { value: "VIP" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar segmento" }));
    await waitFor(() => expect(onSave).toHaveBeenCalledWith({ id: null, name: "VIP", filters: {} }));
  });

  it("Excluir pede confirmação (modelo 2) e só então apaga", async () => {
    onDelete.mockResolvedValue(undefined);
    ui();
    fireEvent.click(screen.getByRole("button", { name: "Excluir" }));
    await waitFor(() => expect(document.querySelector("dialog")).not.toBeNull());
    const dlg = document.querySelector("dialog")!;
    expect(dlg.getAttribute("role")).toBe("alertdialog");
    expect(dlg.textContent).toContain("As campanhas concluídas mantêm o histórico de envios.");
    expect(dlg.textContent).toContain("Os contatos não são apagados, só o agrupamento. Não dá para desfazer.");
    expect(dlg.textContent).not.toMatch(/perdem o vínculo/);
    expect(dlg.textContent).toContain("Confira antes se alguma campanha em rascunho ou agendada usa este segmento.");
    // Como no protótipo: X "Fechar" no canto e foco inicial em Cancelar.
    expect(dlg.querySelector('[aria-label="Fechar"]')).not.toBeNull();
    // O X não muda o desenho: ícone em cima do título e repetido no botão.
    expect(dlg.querySelector('[data-d4-part="confirm-stack"]')?.hasAttribute("data-d4-row")).toBe(false);
    expect(dlg.querySelector('[data-d4-part="confirm-go-ic"]')).not.toBeNull();
    await waitFor(() => expect(document.activeElement?.textContent).toMatch(/Cancelar/));
    expect(onDelete).not.toHaveBeenCalled();
    fireEvent.click([...dlg.querySelectorAll("button")].find((b) => /Excluir segmento/.test(b.textContent ?? ""))!);
    await waitFor(() => expect(onDelete).toHaveBeenCalledWith("s1"));
  });

  it("o X do Excluir fecha sem apagar", async () => {
    ui();
    onDelete.mockClear();
    fireEvent.click(screen.getByRole("button", { name: "Excluir" }));
    await waitFor(() => expect(document.querySelector("dialog")).not.toBeNull());
    fireEvent.click(document.querySelector('dialog [aria-label="Fechar"]')!);
    await waitFor(() => expect(document.querySelector("dialog[open]")).toBeNull());
    expect(onDelete).not.toHaveBeenCalled();
  });
});
