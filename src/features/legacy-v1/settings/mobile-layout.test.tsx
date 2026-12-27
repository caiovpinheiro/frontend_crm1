/** @vitest-environment jsdom */
/**
 * Configurações › App Mobile no computador (1440): mostra o layout salvo e não
 * deixa salvar sem ele. O resto do app segue sem buscar o layout nessa largura.
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, renderHook, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useMobileLayout } from "@/hooks/use-mobile-layout";
import { DEFAULT_BOTTOM_NAV } from "@/lib/mobile-layout";

import { MobileLayoutClientPage } from "./mobile-layout";

const SALVO = {
  bottomNav: ["inbox", "reports", "team-chat"],
  enabled: ["inbox", "reports", "team-chat", "tasks"],
  startRoute: "/inbox",
  brandColor: null,
  version: 3,
};

let qc: QueryClient;
let responderGet: () => Promise<Response>;
const fetchMock = vi.fn(async (_url: string, init?: RequestInit) =>
  init?.method === "PUT" ? new Response(JSON.stringify(SALVO)) : responderGet(),
);
const chamadas = (metodo: string) =>
  fetchMock.mock.calls.filter(([, init]) => (init?.method ?? "GET") === metodo);

function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
}
const abrir = () => render(<MobileLayoutClientPage />, { wrapper });
const salvar = () => screen.getByRole("button", { name: "Salvar layout" }) as HTMLButtonElement;
const naBarra = () => screen.getAllByRole("listitem").map((li) => li.querySelector("p")?.textContent);

beforeEach(() => {
  qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  responderGet = async () => new Response(JSON.stringify(SALVO));
  fetchMock.mockClear();
  vi.stubGlobal("fetch", fetchMock);
  vi.stubGlobal("innerWidth", 1440);
  // 1440: nenhuma consulta de largura máxima (celular) casa.
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: !query.includes("max-width"),
    media: query,
    addEventListener() {},
    removeEventListener() {},
  }));
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("Configurações › App Mobile a 1440", () => {
  it("mostra o layout salvo e salva a partir dele", async () => {
    abrir();
    await screen.findByText("Barra inferior do app");
    expect(naBarra()).toEqual(["Inbox", "Relatórios", "Chat"]);
    expect(salvar().disabled).toBe(true);

    fireEvent.click(screen.getByRole("button", { name: "Remover Relatórios da barra inferior" }));
    fireEvent.click(salvar());
    await waitFor(() => expect(chamadas("PUT")).toHaveLength(1));
    const corpo = JSON.parse(String(chamadas("PUT")[0][1]?.body));
    expect(corpo.bottomNav).toEqual(["inbox", "team-chat"]);
    expect([...corpo.enabled].sort()).toEqual([...SALVO.enabled].sort());
    // A tela inicial gravada volta no salvamento; a cor da marca não é enviada.
    expect(corpo.startRoute).toBe("/inbox");
    expect("brandColor" in corpo).toBe(false);
    await screen.findByText("Salvo");
  });

  it("não envia PUT antes de carregar", async () => {
    let liberar!: (r: Response) => void;
    responderGet = () => new Promise((ok) => { liberar = ok; });
    abrir();
    await waitFor(() => expect(chamadas("GET")).toHaveLength(1));
    expect(screen.getByRole("status").textContent).toContain("Carregando o layout salvo");
    expect(screen.queryByRole("button", { name: "Restaurar padrão" })).toBeNull();
    expect(screen.queryByText("Você tem alterações não salvas.")).toBeNull();
    expect(salvar().disabled).toBe(true);
    fireEvent.click(salvar());
    expect(chamadas("PUT")).toHaveLength(0);

    await act(async () => liberar(new Response(JSON.stringify(SALVO))));
    await screen.findByText("Barra inferior do app");
    expect(naBarra()).toEqual(["Inbox", "Relatórios", "Chat"]);
  });

  it.each([
    ["resposta de erro", async () => new Response("{}", { status: 500 })],
    ["sem conexão", async () => { throw new TypeError("Failed to fetch"); }],
  ])("não envia PUT após falha da leitura (%s)", async (_nome, falha) => {
    responderGet = falha;
    abrir();
    expect((await screen.findByRole("alert")).textContent).toContain("Não foi possível carregar o layout salvo");
    expect(screen.queryByRole("button", { name: "Restaurar padrão" })).toBeNull();
    expect(salvar().disabled).toBe(true);
    fireEvent.click(salvar());
    expect(chamadas("PUT")).toHaveLength(0);
  });

  it("'Tentar de novo' refaz a leitura", async () => {
    responderGet = async () => new Response("{}", { status: 500 });
    abrir();
    await screen.findByRole("alert");
    responderGet = async () => new Response(JSON.stringify(SALVO));
    fireEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));
    await screen.findByText("Barra inferior do app");
    expect(chamadas("GET")).toHaveLength(2);
    expect(naBarra()).toEqual(["Inbox", "Relatórios", "Chat"]);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("fora dessa tela, o app continua sem buscar o layout no computador", async () => {
    const { result } = renderHook(() => useMobileLayout(), { wrapper });
    await act(async () => {});
    expect(fetchMock).not.toHaveBeenCalled();
    expect(result.current.config.bottomNav).toEqual(DEFAULT_BOTTOM_NAV);
  });
});
