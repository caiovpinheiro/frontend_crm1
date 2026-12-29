/** @vitest-environment jsdom */
/** Adicionar canal na nova interface: uma janela só, com as mesmas chamadas da clássica. */
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ d4: true, connect: vi.fn() }));
vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => h.d4 }));
vi.mock("@/lib/meta-connect-start", () => ({ redirectToMetaConnect: h.connect }));
vi.mock("@/hooks/use-facebook-login", () => ({
  useFacebookLogin: () => ({ sdkReady: false, isConfigured: false, launchLogin: vi.fn(), reset: vi.fn() }),
}));

import { CreateChannelDialog } from "../create-channel-dialog";

let posts: { url: string; body: unknown }[] = [];
beforeEach(() => {
  posts = [];
  h.d4 = true;
  h.connect.mockReset().mockResolvedValue(undefined);
  const proto = HTMLDialogElement.prototype as unknown as Record<string, unknown>;
  proto.showModal = function (this: HTMLDialogElement) {
    this.setAttribute("open", "");
  };
  proto.close = function (this: HTMLDialogElement) {
    this.removeAttribute("open");
  };
  vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
    if (init?.method === "POST") posts.push({ url: new URL(String(url), "http://x").pathname, body: JSON.parse(String(init.body)) });
    return new Response(JSON.stringify({ channel: { id: "c1" } }), { status: 200, headers: { "content-type": "application/json" } });
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const opts = { hidden: true };
const setup = () => render(<CreateChannelDialog open onOpenChange={vi.fn()} />);
const btn = (name: string) => screen.getByRole("button", { name, ...opts });
const typeName = (v: string) => fireEvent.change(screen.getByLabelText("Nome do canal"), { target: { value: v } });

it("os dois WhatsApp separados, com nome, número e equipe na mesma janela", () => {
  setup();
  expect(screen.getAllByRole("radio", opts).map((r) => (r as HTMLInputElement).value)).toEqual([
    "whatsapp-qr",
    "whatsapp-api",
    "instagram",
    "facebook",
    "email",
    "webchat",
  ]);
  expect((screen.getByRole("radio", { name: /QR Code/, ...opts }) as HTMLInputElement).checked).toBe(true);
  expect((screen.getByLabelText("Número com DDD") as HTMLInputElement).disabled).toBe(true);
  expect(screen.getByText("Equipe padrão")).toBeTruthy();
  expect(screen.getByText("Dado pendente")).toBeTruthy();
  expect(screen.queryByText("Só gerentes")).toBeNull();
});

it("QR Code cria direto, com o corpo de hoje", async () => {
  setup();
  typeName(" Vendas ");
  fireEvent.click(btn("Criar canal"));
  await waitFor(() => expect(posts).toHaveLength(1));
  expect(posts[0]).toEqual({ url: "/api/channels", body: { name: "Vendas", type: "WHATSAPP", provider: "BAILEYS_MD" } });
});

it("Webchat cria direto, com o corpo de hoje", async () => {
  setup();
  fireEvent.click(screen.getByRole("radio", { name: /Webchat/, ...opts }));
  typeName("Site");
  fireEvent.click(btn("Criar canal"));
  await waitFor(() => expect(posts).toHaveLength(1));
  expect(posts[0]).toEqual({ url: "/api/channels", body: { name: "Site", type: "WEBCHAT", provider: "WEBCHAT" } });
});

it("API oficial segue para a conexão com a Meta, com o nome já preenchido", async () => {
  setup();
  fireEvent.click(screen.getByRole("radio", { name: /API oficial/, ...opts }));
  typeName("Oficial");
  fireEvent.click(btn("Continuar"));
  fireEvent.click(btn("Conectar com Meta"));
  await waitFor(() => expect(h.connect).toHaveBeenCalledWith({ name: "Oficial" }));
  expect(posts).toEqual([]);
  fireEvent.click(btn("Voltar"));
  expect(screen.getByText("Tipo de canal")).toBeTruthy();
});

it("API oficial à mão usa a mesma rota e o mesmo corpo", async () => {
  setup();
  fireEvent.click(screen.getByRole("radio", { name: /API oficial/, ...opts }));
  typeName("Oficial");
  fireEvent.click(btn("Continuar"));
  fireEvent.click(btn("Ou configure manualmente"));
  for (const [l, v] of [["Token de acesso", "tk"], ["ID do número de telefone", "1"], ["ID da conta do WhatsApp Business", "2"]] as const)
    fireEvent.change(screen.getByLabelText(l), { target: { value: v } });
  fireEvent.click(btn("Criar canal"));
  await waitFor(() => expect(posts).toHaveLength(1));
  expect(posts[0]).toEqual({ url: "/api/channels/manual-cloud", body: { name: "Oficial", accessToken: "tk", phoneNumberId: "1", wabaId: "2" } });
});

it("sem nome: o erro fica no campo Nome, com o foco nele, e nada é chamado", () => {
  setup();
  typeName("   ");
  fireEvent.click(btn("Criar canal"));
  const field = screen.getByLabelText("Nome do canal") as HTMLInputElement;
  expect(field.getAttribute("aria-invalid")).toBe("true");
  const said = (field.getAttribute("aria-describedby") ?? "").split(" ").map((id) => document.getElementById(id)?.textContent).join(" ");
  expect(said).toContain("Dê um nome ao canal.");
  expect(document.activeElement).toBe(field);
  expect(posts).toEqual([]);
  typeName("Vendas");
  expect(screen.queryByText("Dê um nome ao canal.")).toBeNull();
});

it("fechar e reabrir volta limpa: tipo, nome e erro", () => {
  const props = { onOpenChange: vi.fn() };
  const { rerender } = render(<CreateChannelDialog open {...props} />);
  typeName("Rascunho");
  fireEvent.click(screen.getByRole("radio", { name: /Webchat/, ...opts }));
  typeName("");
  fireEvent.click(btn("Criar canal"));
  expect(screen.getByText("Dê um nome ao canal.")).toBeTruthy();
  typeName("Rascunho");
  fireEvent.click(btn("Cancelar"));
  expect(props.onOpenChange).toHaveBeenCalledWith(false);
  rerender(<CreateChannelDialog open={false} {...props} />);
  rerender(<CreateChannelDialog open {...props} />);
  expect((screen.getByLabelText("Nome do canal") as HTMLInputElement).value).toBe("");
  expect((screen.getByRole("radio", { name: /QR Code/, ...opts }) as HTMLInputElement).checked).toBe(true);
  expect(screen.queryByText("Dê um nome ao canal.")).toBeNull();
});

it("fechar com o erro na tela também reabre sem erro", () => {
  const { rerender } = render(<CreateChannelDialog open onOpenChange={vi.fn()} />);
  fireEvent.click(btn("Criar canal"));
  fireEvent.click(btn("Cancelar"));
  rerender(<CreateChannelDialog open={false} onOpenChange={vi.fn()} />);
  rerender(<CreateChannelDialog open onOpenChange={vi.fn()} />);
  expect(screen.getByLabelText("Nome do canal").getAttribute("aria-invalid")).not.toBe("true");
});

it("clássica: três passos, sem nada marcado", () => {
  h.d4 = false;
  setup();
  expect(screen.queryAllByRole("radio", opts)).toHaveLength(0);
  expect((btn("Continuar") as HTMLButtonElement).disabled).toBe(true);
  fireEvent.click(screen.getByText("WhatsApp"));
  fireEvent.click(btn("Continuar"));
  expect(screen.getByText("Meta Cloud API (Oficial)")).toBeTruthy();
});
