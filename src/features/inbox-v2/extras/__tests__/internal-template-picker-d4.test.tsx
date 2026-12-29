/** @vitest-environment jsdom */
/**
 * "Modelos internos" na nova interface (D4) = janela "Respostas rápidas" do
 * protótipo: chip /atalho, título, texto, lápis, dicas de teclado e rodapé.
 */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));
vi.mock("@/features/inbox-v2/api", () => ({ sendInternalTemplateSequence: vi.fn() }));
vi.mock("@/features/inbox-v2/hooks", () => ({
  applyOutboundPreviewToInboxCaches: vi.fn(),
  messagesKey: () => ["messages"],
}));
const role = { isManagerUp: true };
vi.mock("@/hooks/use-user-role", () => ({ useUserRole: () => role }));

import { InternalTemplatePickerModal } from "../internal-template-picker-modal";
import { firstName, templateShortcut } from "../internal-template-picker-d4";

const TPL = [
  { id: "t1", name: "Tabela de preços", content: "Olá {{contato.nome}}, segue a tabela.", category: "Vendas", channelType: null, mediaUrl: "https://x/a.png" },
  { id: "t2", name: "Horário de atendimento", content: "Atendemos de segunda a sexta.", category: null, channelType: null },
  { id: "t3", name: "Pendência de documento", content: "Falta o histórico.", category: null, channelType: null },
];

function wrap(node: ReactNode) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={qc}>{node}</QueryClientProvider>;
}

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
  role.isManagerUp = true;
});

function setup(props: Partial<Parameters<typeof InternalTemplatePickerModal>[0]> = {}, data: unknown[] = TPL) {
  document.documentElement.classList.add("ui-d4");
  vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(data), { status: 200 })));
  const onPick = vi.fn();
  const onClose = vi.fn();
  render(
    wrap(
      <InternalTemplatePickerModal
        open
        onClose={onClose}
        conversationId="c1"
        templateContext={{ contact: { name: "Dra. Helena Prado" } }}
        onPick={onPick}
        {...props}
      />,
    ),
  );
  return { onPick, onClose };
}

describe("Respostas rápidas (D4)", () => {
  it("atalho e primeiro nome como o protótipo", () => {
    expect(templateShortcut("Pendência de documento")).toBe("/pendencia");
    expect(templateShortcut("Boas-vindas ao aluno")).toBe("/boas-vindas");
    expect(firstName("Dra. Helena Prado")).toBe("Helena");
  });

  it("título, subtítulo, busca, itens com chip/título/texto/lápis, dicas e rodapé", async () => {
    setup({ onOpenWhatsappTemplates: vi.fn() });
    expect(await screen.findByText("Tabela de preços")).toBeTruthy();
    expect(screen.getByText("Respostas rápidas", { selector: "h2" })).toBeTruthy();
    expect(screen.getByText("Insira no campo de mensagem para Helena. Você ainda pode editar antes de enviar.")).toBeTruthy();
    const box = screen.getByRole("combobox", { name: "Buscar resposta rápida", hidden: true });
    expect(box.getAttribute("placeholder")).toBe("Buscar por atalho ou texto");
    expect(screen.getByText("/tabela")).toBeTruthy();
    // texto com as variáveis já preenchidas, no grupo da categoria; sem "com anexo"
    expect(screen.getByText("Olá Dra. Helena Prado, segue a tabela.")).toBeTruthy();
    expect(screen.getByRole("group", { name: "Vendas", hidden: true }).textContent).toContain("Tabela de preços");
    expect(screen.queryByText(/com anexo/)).toBeNull();
    expect(screen.getByRole("link", { name: "Editar /tabela", hidden: true }).getAttribute("href")).toBe(
      "/settings/message-models?tab=internal&edit=t1",
    );
    expect(screen.getByText("escolher")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Templates do WhatsApp", hidden: true })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Nova resposta", hidden: true }).getAttribute("href")).toBe(
      "/settings/message-models?tab=internal&new=1",
    );
  });

  it("setas movem o ativo e Enter insere", async () => {
    const { onPick, onClose } = setup();
    await screen.findByText("Tabela de preços");
    const box = screen.getByRole("combobox", { name: "Buscar resposta rápida", hidden: true });
    const opts = () => screen.getAllByRole("option", { hidden: true });
    expect(opts()[0].getAttribute("aria-selected")).toBe("true");
    fireEvent.keyDown(box, { key: "ArrowDown" });
    expect(opts()[1].getAttribute("aria-selected")).toBe("true");
    expect(box.getAttribute("aria-activedescendant")).toBe("d4-qr-t2");
    fireEvent.keyDown(box, { key: "ArrowUp" });
    fireEvent.keyDown(box, { key: "ArrowUp" });
    expect(opts()[2].getAttribute("aria-selected")).toBe("true");
    fireEvent.keyDown(box, { key: "Enter" });
    expect(onPick).toHaveBeenCalledWith("Falta o histórico.", null);
    expect(onClose).toHaveBeenCalled();
  });

  it("busca por atalho com / e estado sem resultado", async () => {
    setup();
    await screen.findByText("Tabela de preços");
    const box = screen.getByRole("combobox", { name: "Buscar resposta rápida", hidden: true });
    fireEvent.change(box, { target: { value: "/horario" } });
    expect(screen.getAllByRole("option", { hidden: true })).toHaveLength(1);
    fireEvent.change(box, { target: { value: "zzz" } });
    expect(screen.getByText("Nenhuma resposta para “zzz”.")).toBeTruthy();
  });

  // Produção (9d527c29, internal-template-picker-modal.tsx:241-262): grupos por categoria na ordem da
  // lista, sem categoria = "Geral", e a busca também acha pela categoria.
  it("agrupa por categoria, busca pela categoria e as setas seguem a ordem da tela", async () => {
    setup({}, [TPL[1], TPL[0], TPL[2]]);
    await screen.findByText("Tabela de preços");
    const groups = () => screen.getAllByRole("group", { hidden: true }).map((g) => g.getAttribute("aria-label"));
    expect(groups()).toEqual(["Geral", "Vendas"]);
    const box = screen.getByRole("combobox", { name: "Buscar resposta rápida", hidden: true });
    fireEvent.keyDown(box, { key: "ArrowDown" });
    expect(box.getAttribute("aria-activedescendant")).toBe("d4-qr-t3");
    fireEvent.change(box, { target: { value: "vendas" } });
    expect(groups()).toEqual(["Vendas"]);
    expect(screen.getAllByRole("option", { hidden: true })).toHaveLength(1);
  });

  it("vazio como o protótipo; sem gestão, criar/editar ficam desabilitados", async () => {
    role.isManagerUp = false;
    setup({}, []);
    expect(await screen.findByText("Nenhuma resposta rápida ainda")).toBeTruthy();
    const nova = screen.getByRole("button", { name: "Nova resposta", hidden: true });
    expect(nova.getAttribute("aria-disabled")).toBe("true");
    expect(screen.getByRole("button", { name: "Templates do WhatsApp", hidden: true }).getAttribute("aria-disabled")).toBe("true");
  });
});
