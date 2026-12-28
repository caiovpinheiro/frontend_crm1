/** @vitest-environment jsdom */
/** Configurações › App Mobile na nova interface: carregar, falhar e salvamento recusado. */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { MobileLayoutClientPage } from "./mobile-layout";

vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => true }));

const SALVO = {
  bottomNav: ["inbox", "reports"],
  enabled: ["inbox", "reports", "tasks"],
  startRoute: "/inbox",
  brandColor: null,
  version: 3,
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

let qc: QueryClient;
let responderGet: () => Promise<Response>;
let responderPut: () => Promise<Response>;
const fetchMock = vi.fn(async (_url: string, init?: RequestInit) =>
  init?.method === "PUT" ? responderPut() : responderGet(),
);
const puts = () => fetchMock.mock.calls.filter(([, init]) => init?.method === "PUT");

const abrir = () =>
  render(<MobileLayoutClientPage />, {
    wrapper: ({ children }: { children: ReactNode }) => <QueryClientProvider client={qc}>{children}</QueryClientProvider>,
  });
const botao = (name: string) => screen.getByRole("button", { name }) as HTMLButtonElement;

beforeEach(() => {
  qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  responderGet = async () => json(SALVO);
  responderPut = async () => json(SALVO);
  fetchMock.mockClear();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("Configurações › App Mobile na nova interface", () => {
  it("enquanto carrega, avisa e não oferece salvar", async () => {
    let liberar!: (r: Response) => void;
    responderGet = () => new Promise((ok) => { liberar = ok; });
    abrir();
    expect(screen.getByRole("status").textContent).toContain("Carregando o layout salvo…");
    expect(screen.queryByRole("button", { name: /Salvar/ })).toBeNull();
    expect(screen.queryByRole("button", { name: "Restaurar padrão" })).toBeNull();
    await act(async () => liberar(json(SALVO)));
    await screen.findByRole("button", { name: "Restaurar padrão" });
    expect(screen.queryByRole("button", { name: /Salvar/ })).toBeNull();
    // Só as pontas da lista têm seta desligada.
    expect(botao("Mover Inbox para cima").disabled).toBe(true);
    expect(botao("Mover Inbox para baixo").disabled).toBe(false);
    expect(botao("Mover Relatórios para baixo").disabled).toBe(false);
    expect(botao("Mover Chat para baixo").disabled).toBe(true);
  });

  it("se falhar, não salva e deixa tentar de novo", async () => {
    responderGet = async () => json({}, 500);
    abrir();
    expect((await screen.findByRole("alert")).textContent).toContain("Não foi possível carregar o layout salvo");
    expect(screen.queryByRole("button", { name: /Salvar/ })).toBeNull();
    expect(puts()).toHaveLength(0);
    responderGet = async () => json(SALVO);
    fireEvent.click(botao("Tentar de novo"));
    await screen.findByRole("button", { name: "Restaurar padrão" });
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it.each([
    ["com explicação da API", () => json({ error: "forbidden", message: "Apenas administradores e gestores podem editar o layout do app." }, 403), "Apenas administradores e gestores podem editar o layout do app."],
    ["sem explicação", () => json({ error: "invalid_json" }, 400), "Não foi possível salvar o layout. Tente novamente."],
  ])("salvamento recusado %s: avisa e mantém a alteração", async (_nome, resposta, texto) => {
    responderPut = async () => resposta();
    abrir();
    fireEvent.click(await screen.findByRole("button", { name: "Remover Relatórios da barra inferior" }));
    fireEvent.click(botao("Salvar"));
    expect((await screen.findByRole("alert")).textContent).toBe(texto);
    expect(screen.queryByText("Salvo")).toBeNull();
    expect(botao("Salvar").disabled).toBe(false);
    expect(JSON.parse(String(puts()[0][1]?.body)).startRoute).toBe("/inbox");
    fireEvent.click(botao("Descartar"));
    await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
    expect(screen.getByRole("button", { name: "Remover Relatórios da barra inferior" })).toBeTruthy();
  });
});
