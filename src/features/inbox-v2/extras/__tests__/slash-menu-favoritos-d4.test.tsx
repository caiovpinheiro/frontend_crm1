/** @vitest-environment jsdom */
/**
 * Menu "/" na nova interface (D4): Destaques, grupos por tipo e estrela de
 * favorito, com a mesma gravação da produção (9d527c29,
 * `slash-command-menu.tsx`: `toggleFavorite` e `postAgentShortcut`).
 */
import * as React from "react";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));
vi.mock("@/hooks/use-user-role", () => ({ useUserRole: () => ({ isManagerUp: false }) }));

import { SlashCommandMenu, useSlashMenu } from "@/components/inbox/slash-command-menu";

const DATA: Record<string, unknown> = {
  "/api/templates": [
    { id: "t1", name: "Tabela de preços", content: "Segue a tabela.", category: null, channelType: null },
    { id: "t2", name: "Horário", content: "Seg a sex.", category: null, channelType: null },
  ],
  "/api/settings/quick-replies": [{ id: "q1", title: "Saudação", content: "Olá!", group: null }],
};
const posts: { url: string; method?: string; body: unknown }[] = [];
let shortcuts: unknown[] = [];

function Harness() {
  const [draft, setDraft] = React.useState("");
  const ref = React.useRef<HTMLTextAreaElement>(null);
  const slash = useSlashMenu({ draft, setDraft, textareaRef: ref, onPickMetaTemplate: vi.fn(), whatsappFeatures: false });
  return (
    <>
      <textarea aria-label="Mensagem" ref={ref} value={draft} onChange={(e) => setDraft(e.target.value)} />
      <SlashCommandMenu open={slash.state.open} state={slash.state} onSelectItem={slash.onSelectItem} onToggleFavorite={slash.toggleFavorite} />
      <output data-testid="draft">{draft}</output>
    </>
  );
}

beforeAll(() => {
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
    this.removeAttribute("open");
  };
});
afterEach(() => {
  cleanup();
  document.documentElement.classList.remove("ui-d4");
  vi.unstubAllGlobals();
  posts.length = 0;
  shortcuts = [];
});

function setup() {
  document.documentElement.classList.add("ui-d4");
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      const path = String(url).replace(/^https?:\/\/[^/]+/, "").split("?")[0];
      if (init?.method === "POST") {
        const body = JSON.parse(String(init.body));
        posts.push({ url: path, method: init.method, body });
        return new Response(JSON.stringify(body));
      }
      return new Response(JSON.stringify(path === "/api/slash-shortcuts" ? { items: shortcuts } : (DATA[path] ?? [])));
    }),
  );
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <Harness />
    </QueryClientProvider>,
  );
  fireEvent.change(screen.getByLabelText("Mensagem"), { target: { value: "/" } });
}
const groups = () => screen.getAllByRole("rowgroup", { hidden: true }).map((g) => g.getAttribute("aria-label"));

describe('menu "/" (D4): favoritos e grupos da produção', () => {
  it("Destaques com favoritos e mais usados no topo; o resto agrupado por tipo", async () => {
    shortcuts = [
      { itemKind: "internal-template", itemId: "t2", favorite: false, useCount: 3 },
      { itemKind: "quick-reply", itemId: "q1", favorite: true, useCount: 0 },
    ];
    setup();
    await waitFor(() => expect(groups()).toEqual(["Destaques", "Modelos internos do CRM"]));
    const top = within(screen.getByRole("rowgroup", { name: "Destaques", hidden: true })).getAllByRole("row", { hidden: true });
    expect(top.map((o) => o.querySelector("strong")?.textContent)).toEqual(["Saudação", "Horário"]);
    expect(top[0].id).toBe("slash-opt-0");
  });

  it("a estrela grava o favorito sem inserir a resposta", async () => {
    setup();
    await waitFor(() => expect(groups()).toEqual(["Modelos internos do CRM", "Mensagens rápidas"]));
    fireEvent.click(screen.getByRole("button", { name: "Adicionar Tabela de preços aos favoritos", hidden: true }));
    await waitFor(() => expect(posts).toHaveLength(1));
    expect(posts[0]).toEqual({
      url: "/api/slash-shortcuts",
      method: "POST",
      body: { action: "favorite", itemKind: "internal-template", itemId: "t1", favorite: true },
    });
    const star = await screen.findByRole("button", { name: "Remover Tabela de preços dos favoritos", hidden: true });
    expect(star.getAttribute("aria-pressed")).toBe("true");
    expect(groups()[0]).toBe("Destaques");
    expect(screen.getByTestId("draft").textContent).toBe("/");
  });
});
