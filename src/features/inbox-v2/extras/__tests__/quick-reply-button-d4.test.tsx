/** @vitest-environment jsdom */
/** Raio do campo de mensagem na D4: abre a janela "Respostas rápidas" e a escolha preenche o campo, como o menu antigo. */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createRef } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("@/features/inbox-v2/api", () => ({ listAgentEnabledTemplates: vi.fn(async () => []) }));

import { findMockResponse } from "@/lib/preview-mocks";

import { QuickReplyButtonD4, type QuickReplyButtonD4Handle } from "../quick-reply-button-d4";
import { WhatsappTemplatePickerModal } from "../template-picker-popover";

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

function setup() {
  document.documentElement.classList.add("ui-d4");
  const fetchMock = vi.fn(
    async (url: string) => new Response(JSON.stringify(String(url).endsWith("/groups") ? [{ id: "g", name: "Vendas", order: 0 }] : ROWS), { status: 200 }),
  );
  vi.stubGlobal("fetch", fetchMock);
  const onSend = vi.fn();
  const onOpenChange = vi.fn();
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <QuickReplyButtonD4
        contactName="Ana Costa"
        onSend={onSend}
        onOpenChange={onOpenChange}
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
    expect(fetchMock.mock.calls.map((c) => c[0]).sort()).toEqual(["/api/settings/quick-replies", "/api/settings/quick-replies/groups"]);
    expect(onSend).toHaveBeenCalledExactlyOnceWith({
      id: "q1",
      title: "Saudação",
      content: "Olá! Como posso ajudar?",
      group: "Vendas",
      attachmentUrl: "https://x/a.png",
    });
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
  });

  it("sem texto não entra na lista; o filtro por grupo e a busca funcionam juntos", async () => {
    setup();
    openWindow();
    await screen.findByText("Saudação");
    expect(screen.queryByText("Vazia")).toBeNull();
    const rows = () => screen.queryAllByRole("row", { hidden: true });
    const chip = (name: string) => screen.getByRole("button", { name, hidden: true });
    expect(rows()).toHaveLength(2);
    fireEvent.click(chip("Sem grupo"));
    expect(rows()).toHaveLength(1);
    expect(screen.queryByText("Saudação")).toBeNull();
    fireEvent.change(screen.getByRole("combobox", { hidden: true }), { target: { value: "olá" } });
    expect(rows()).toHaveLength(0);
    fireEvent.click(chip("Todas"));
    expect(rows()).toHaveLength(1);
  });

  it("só escolhe: sem criar, editar nem templates", async () => {
    setup();
    openWindow();
    await screen.findByText("Saudação");
    expect(screen.queryAllByRole("link", { hidden: true })).toEqual([]);
    expect(screen.queryByRole("button", { name: /Editar|Nova resposta|Templates/, hidden: true })).toBeNull();
  });

  it("abre com os dados da prévia, na ordem dos grupos", async () => {
    const { fetchMock } = setup();
    fetchMock.mockImplementation(async (url: string) => findMockResponse(new URL(url, "http://x"))!);
    openWindow();
    await screen.findByText("Saudação");
    const filtros = await screen.findByRole("group", { name: "Filtrar por grupo", hidden: true });
    expect(Array.from(filtros.children).map((b) => b.textContent)).toEqual(["Todas", "Início", "Atendimento"]);
    expect(screen.getAllByRole("row", { hidden: true })).toHaveLength(2);
  });
});

describe("rodapé de Templates do WhatsApp (D4)", () => {
  const picker = (props: { onOpenQuickReplies?: () => void; onClose: () => void }) =>
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <WhatsappTemplatePickerModal open conversationId="c1" onPick={vi.fn()} {...props} />
      </QueryClientProvider>,
    );

  it("o botão fecha esta janela e abre a de respostas rápidas; sem ela, não aparece", () => {
    document.documentElement.classList.add("ui-d4");
    const calls: string[] = [];
    const { unmount } = picker({ onClose: () => calls.push("fecha"), onOpenQuickReplies: () => calls.push("abre") });
    fireEvent.click(screen.getByRole("button", { name: "Respostas rápidas", hidden: true }));
    expect(calls).toEqual(["fecha", "abre"]);
    unmount();
    picker({ onClose: vi.fn() });
    expect(screen.queryByRole("button", { name: "Respostas rápidas", hidden: true })).toBeNull();
  });

  it("a janela do raio também abre por fora", async () => {
    document.documentElement.classList.add("ui-d4");
    vi.stubGlobal("fetch", vi.fn(async () => new Response("[]", { status: 200 })));
    const ref = createRef<QuickReplyButtonD4Handle>();
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <QuickReplyButtonD4 ref={ref} onSend={vi.fn()} />
      </QueryClientProvider>,
    );
    act(() => ref.current?.open());
    expect(await screen.findByRole("heading", { name: "Respostas rápidas", hidden: true })).toBeTruthy();
  });
});
