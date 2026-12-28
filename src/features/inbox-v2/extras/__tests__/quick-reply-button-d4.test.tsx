/** @vitest-environment jsdom */
/** Raio do campo de mensagem na D4: abre a janela "Respostas rápidas" e a escolha preenche o campo, como o menu antigo. */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("@/hooks/use-user-role", () => ({ useUserRole: () => ({ isManagerUp: true }) }));
vi.mock("../template-picker-popover", () => ({
  WhatsappTemplatePickerModal: ({ open }: { open: boolean }) => (open ? <p>janela de templates</p> : null),
}));
vi.mock("@/features/inbox-v2/api", () => ({}));

import { QuickReplyButtonD4 } from "../quick-reply-button-d4";

const ROWS = [
  { id: "q1", title: "Saudação", content: "  Olá! Como posso ajudar?  ", groupId: "g", attachmentUrl: "https://x/a.png", position: 0, group: { id: "g", name: "Vendas" } },
  { id: "q2", title: "Horário", content: "Atendemos das 8h às 18h.", groupId: null, attachmentUrl: null, position: 1, group: null },
  { id: "q3", title: "Vazia", content: " ", groupId: null, attachmentUrl: null, position: 2, group: null },
];

beforeAll(() => {
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
    this.removeAttribute("open");
  };
  Element.prototype.scrollIntoView ??= function () {};
});
afterEach(() => {
  cleanup();
  document.documentElement.classList.remove("ui-d4");
  vi.unstubAllGlobals();
});

function setup(whatsapp = true) {
  document.documentElement.classList.add("ui-d4");
  const fetchMock = vi.fn(async () => new Response(JSON.stringify(ROWS), { status: 200 }));
  vi.stubGlobal("fetch", fetchMock);
  const onSend = vi.fn();
  const onOpenChange = vi.fn();
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <QuickReplyButtonD4
        conversationId="c1"
        contactName="Ana Costa"
        onSend={onSend}
        onOpenChange={onOpenChange}
        onPickTemplate={whatsapp ? vi.fn() : undefined}
      />
    </QueryClientProvider>,
  );
  return { fetchMock, onSend, onOpenChange };
}
const openWindow = () => fireEvent.click(screen.getByRole("button", { name: "Respostas rápidas" }));

describe("Respostas rápidas pelo raio (D4)", () => {
  it("só busca ao abrir e entrega a mesma resposta de antes (texto, grupo e anexo)", async () => {
    const { fetchMock, onSend, onOpenChange } = setup();
    expect(fetchMock).not.toHaveBeenCalled();
    openWindow();
    expect(onOpenChange).toHaveBeenLastCalledWith(true);
    fireEvent.click((await screen.findByText("Saudação")).closest("button")!);
    expect(fetchMock.mock.calls.map((c) => (c as unknown[])[0])).toEqual(["/api/settings/quick-replies"]);
    expect(onSend).toHaveBeenCalledExactlyOnceWith({
      id: "q1",
      title: "Saudação",
      content: "Olá! Como posso ajudar?",
      group: "Vendas",
      attachmentUrl: "https://x/a.png",
    });
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
  });

  it("sem texto não entra na lista; a busca acha pelo grupo; criar e editar vão para Respostas rápidas", async () => {
    setup();
    openWindow();
    await screen.findByText("Saudação");
    expect(screen.queryByText("Vazia")).toBeNull();
    fireEvent.change(screen.getByRole("combobox", { hidden: true }), { target: { value: "vendas" } });
    expect(screen.getAllByRole("option", { hidden: true })).toHaveLength(1);
    expect(screen.getByRole("link", { name: "Editar /saudacao", hidden: true }).getAttribute("href")).toBe(
      "/settings/quick-replies?edit=q1",
    );
    expect(screen.getByRole("link", { name: "Nova resposta", hidden: true }).getAttribute("href")).toBe(
      "/settings/quick-replies?new=1",
    );
  });

  it("Templates do WhatsApp abre a janela de templates da conversa", async () => {
    setup();
    openWindow();
    fireEvent.click(await screen.findByRole("button", { name: "Templates do WhatsApp", hidden: true }));
    expect(screen.getByText("janela de templates")).toBeTruthy();
  });
});
