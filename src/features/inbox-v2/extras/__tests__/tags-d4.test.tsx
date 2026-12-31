/** @vitest-environment jsdom */
/**
 * Caixa de tags da conversa e do contato na nova interface: a peça única
 * (`D4TagPicker`) com o comportamento de sempre — busca, cria e já aplica, marca
 * e desmarca com uma chamada por clique, e não abre sem conversa ou contato.
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({
  listTags: vi.fn(),
  createTag: vi.fn(),
  addConversationTag: vi.fn(),
  removeConversationTag: vi.fn(),
  addContactTag: vi.fn(),
  removeContactTag: vi.fn(),
}));
vi.mock("@/features/inbox-v2/api", () => api);
vi.mock("@/features/directory-v2/api", () => api);
vi.mock("@/features/inbox-v2/hooks/inbox-list-refresh", () => ({ refreshInboxLists: vi.fn() }));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => true }));

import { ContactTagsPopover } from "../contact-tags-popover";
import { TagsPopover } from "../tags-popover";

const tag = (name: string) => ({ id: name, name, color: null });
beforeEach(() => {
  vi.clearAllMocks();
  api.listTags.mockResolvedValue(["Quente", "Frio"].map(tag));
  api.createTag.mockImplementation(async ({ name }: { name: string }) => tag(name));
  for (const f of [api.addConversationTag, api.removeConversationTag, api.addContactTag, api.removeContactTag]) f.mockResolvedValue({});
});
afterEach(cleanup);

const CASOS = [
  {
    onde: "conversa",
    ui: (id: string | null, atuais = ["Quente"]) => <TagsPopover conversationId={id} currentTags={atuais.map(tag)} triggerVariant="d4" />,
    titulo: "Tags da conversa",
    por: api.addConversationTag,
    tirar: api.removeConversationTag,
  },
  {
    onde: "contato",
    ui: (id: string | null, atuais = ["Quente"]) => <ContactTagsPopover contactId={id} currentTags={atuais.map(tag)} triggerVariant="d4" />,
    titulo: "Tags do contato",
    por: api.addContactTag,
    tirar: api.removeContactTag,
  },
];

describe.each(CASOS)("Tags: $onde", ({ ui, titulo, por, tirar }) => {
  const mostrar = (id: string | null = "x1", atuais?: string[]) =>
    render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{ui(id, atuais)}</QueryClientProvider>);
  const gatilho = () => screen.getByRole("button", { name: `Editar tags ${titulo.slice(5)}` }) as HTMLButtonElement;
  const abrir = async () => {
    mostrar();
    fireEvent.click(gatilho());
    return screen.findByRole("option", { name: /Frio/ });
  };
  const buscar = (v: string) => fireEvent.change(screen.getByPlaceholderText("Buscar ou criar tag…"), { target: { value: v } });

  it("abre com título, as tags e a marcada", async () => {
    await abrir();
    expect(screen.getByRole("region", { name: titulo })).toBeTruthy();
    expect(screen.getByRole("option", { name: /Quente/ }).getAttribute("aria-selected")).toBe("true");
    expect(screen.queryByRole("button", { name: "Salvar" })).toBeNull();
  });

  it("marcar grava na hora, uma chamada, e a caixa fica aberta", async () => {
    fireEvent.click(await abrir());
    await waitFor(() => expect(por.mock.calls).toEqual([["x1", "Frio"]]));
    expect(tirar).not.toHaveBeenCalled();
    expect(screen.getByRole("option", { name: /Frio/ })).toBeTruthy();
  });

  it("desmarcar tira só aquela", async () => {
    await abrir();
    fireEvent.click(screen.getByRole("option", { name: /Quente/ }));
    await waitFor(() => expect(tirar.mock.calls).toEqual([["x1", "Quente"]]));
    expect(por).not.toHaveBeenCalled();
  });

  it("Limpar com 3 tags tira as 3", async () => {
    api.listTags.mockResolvedValue(["Quente", "Frio", "VIP", "Outra"].map(tag));
    mostrar("x1", ["Quente", "Frio", "VIP"]);
    fireEvent.click(gatilho());
    await screen.findByRole("option", { name: /VIP/ });
    fireEvent.click(screen.getByRole("button", { name: "Limpar" }));
    await waitFor(() => expect(tirar.mock.calls).toEqual([["x1", "Quente"], ["x1", "Frio"], ["x1", "VIP"]]));
    expect(por).not.toHaveBeenCalled();
    expect(screen.getByText("3 etiquetas removidas")).toBeTruthy();
  });

  it("buscar filtra; nome novo cria e já aplica; nome igual não oferece criar", async () => {
    await abrir();
    buscar("fri");
    expect(screen.queryByRole("option", { name: /Quente/ })).toBeNull();
    buscar("frio");
    expect(screen.queryByText(/Criar etiqueta/)).toBeNull();
    buscar("Retorno");
    fireEvent.click(screen.getByText(/Criar etiqueta/));
    await waitFor(() => expect(api.createTag.mock.calls).toEqual([[{ name: "Retorno" }]]));
    await waitFor(() => expect(por.mock.calls).toEqual([["x1", "Retorno"]]));
  });

  it("sem registro, o botão fica desligado", () => {
    mostrar(null);
    expect(gatilho().disabled).toBe(true);
  });
});
