/** @vitest-environment jsdom */
/** Aba Notas na D4: a mesma gravação de antes, com o que não existe desligado e sem dica de menção. */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { noteTimeD4 } from "../deal-notes-d4";
import { DealNotesTab } from "../deal-notes-tab";

const NOTE = { id: "n1", content: "Pediu desconto", createdAt: "2026-12-02T10:00:00", user: { id: "u", name: "Marina Alves" } };

beforeEach(() => document.documentElement.classList.add("ui-d4"));
afterEach(() => {
  cleanup();
  document.documentElement.classList.remove("ui-d4");
  vi.unstubAllGlobals();
});

function setup(rows: unknown[], ok = true) {
  const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) => new Response(JSON.stringify(rows), { status: ok ? 200 : 500 }));
  vi.stubGlobal("fetch", fetchMock);
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <DealNotesTab dealId="d1" dealTitle="Plano Pro" />
    </QueryClientProvider>,
  );
  return fetchMock;
}

describe("aba Notas (D4)", () => {
  it("salva pelo botão com a mesma chamada", async () => {
    const fetchMock = setup([]);
    await screen.findByText("Nenhuma nota neste negócio");
    const field = screen.getByRole("textbox", { name: "Nova nota interna" });
    expect(field.getAttribute("placeholder")).not.toContain("@");
    expect((screen.getByRole("button", { name: "Salvar nota" }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(field, { target: { value: "  Ligar amanhã " } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar nota" }));
    await waitFor(() => expect(fetchMock.mock.calls.some((c) => c[1]?.method === "POST")).toBe(true));
    const [url, init] = fetchMock.mock.calls.find((c) => c[1]?.method === "POST")!;
    expect(url).toBe("/api/deals/d1/notes");
    expect(init?.body).toBe(JSON.stringify({ content: "Ligar amanhã" }));
  });

  it("nota com autor; Fixar, Excluir e Só eu vejo desligados", async () => {
    setup([NOTE]);
    await screen.findByText("Pediu desconto");
    expect(screen.getByText("Marina Alves")).toBeTruthy();
    for (const name of ["Fixar", "Excluir", "Editor completo"]) {
      expect((screen.getByRole("button", { name }) as HTMLButtonElement).disabled).toBe(true);
    }
    expect((screen.getByRole("checkbox", { name: "Só eu vejo" }) as HTMLInputElement).disabled).toBe(true);
  });

  it("em <negócio> só nas notas deste negócio, não nas do contato", async () => {
    setup([{ ...NOTE, dealId: "d1" }, { ...NOTE, id: "n2", dealId: null }, { ...NOTE, id: "n3", dealId: "d2" }]);
    expect((await screen.findAllByText("Pediu desconto")).length).toBe(3);
    expect(screen.getAllByText(/ · em Plano Pro$/).length).toBe(1);
  });

  it("erro ao carregar não vira lista vazia", async () => {
    setup([], false);
    expect(await screen.findByText("Não foi possível carregar as notas")).toBeTruthy();
    expect(screen.queryByText("Nenhuma nota neste negócio")).toBeNull();
  });

  it("hora da nota", () => {
    const now = new Date(2026, 11, 28, 12);
    expect(noteTimeD4("2026-12-28T11:59:40", now)).toBe("agora");
    expect(noteTimeD4("2026-12-28T11:48:00", now)).toBe("há 12 min");
    expect(noteTimeD4("2026-12-28T10:00:00", now)).toBe("há 2 h");
    expect(noteTimeD4("2026-12-27T16:05:00", now)).toBe("ontem às 16:05");
    expect(noteTimeD4("2026-12-02T16:05:00", now)).toBe("02/12 às 16:05");
    expect(noteTimeD4("", now)).toBe("");
  });
});
