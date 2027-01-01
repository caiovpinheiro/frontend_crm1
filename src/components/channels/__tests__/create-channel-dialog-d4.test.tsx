/** @vitest-environment jsdom */
/** Adicionar canal na nova interface: os mesmos passos e as mesmas chamadas da clássica. */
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
const pick = (name: RegExp) => {
  fireEvent.click(screen.getByRole("radio", { name, ...opts }));
  fireEvent.click(btn("Continuar"));
};

it("tipo, provedor e nome, um passo por vez, sem nada marcado ao abrir", () => {
  setup();
  expect(screen.getAllByRole("radio", opts).map((r) => (r as HTMLInputElement).value)).toEqual(["WHATSAPP", "INSTAGRAM", "FACEBOOK", "EMAIL", "WEBCHAT"]);
  expect(screen.getAllByRole("radio", opts).some((r) => (r as HTMLInputElement).checked)).toBe(false);
  expect((btn("Continuar") as HTMLButtonElement).disabled).toBe(true);
  expect(screen.queryByLabelText("Nome do canal")).toBeNull();
  pick(/^WhatsApp/);
  expect(screen.getByText("Como conectar o WhatsApp")).toBeTruthy();
  pick(/QR Code/);
  expect(screen.getByLabelText("Nome do canal")).toBeTruthy();
  // O número vem na conexão; equipe por canal o servidor não guarda, então não aparece.
  expect((screen.getByLabelText("Número com DDD") as HTMLInputElement).disabled).toBe(true);
  for (const t of [/Equipe padrão/, "Dado pendente"]) expect(screen.queryByText(t)).toBeNull();
  fireEvent.click(btn("Voltar"));
  expect(screen.getByText("Como conectar o WhatsApp")).toBeTruthy();
  fireEvent.click(btn("Voltar"));
  expect(screen.getByText("Tipo de canal")).toBeTruthy();
});

it("QR Code e Webchat criam com o corpo de hoje", async () => {
  setup();
  pick(/^WhatsApp/);
  pick(/QR Code/);
  typeName(" Vendas ");
  fireEvent.click(btn("Criar canal"));
  await waitFor(() => expect(posts).toHaveLength(1));
  expect(posts[0]).toEqual({ url: "/api/channels", body: { name: "Vendas", type: "WHATSAPP", provider: "BAILEYS_MD" } });
  cleanup();
  setup();
  pick(/Webchat/);
  typeName("Site");
  fireEvent.click(btn("Criar canal"));
  await waitFor(() => expect(posts).toHaveLength(2));
  expect(posts[1]).toEqual({ url: "/api/channels", body: { name: "Site", type: "WEBCHAT", provider: "WEBCHAT" } });
});

it("API oficial: conexão com a Meta ou à mão, pelas mesmas rotas", async () => {
  setup();
  pick(/^WhatsApp/);
  pick(/API oficial/);
  typeName("Oficial");
  fireEvent.click(btn("Conectar com Meta"));
  await waitFor(() => expect(h.connect).toHaveBeenCalledWith({ name: "Oficial" }));
  expect(posts).toEqual([]);
  cleanup();
  setup();
  pick(/^WhatsApp/);
  pick(/API oficial/);
  typeName("Oficial");
  fireEvent.click(btn("Ou configure manualmente"));
  for (const [l, v] of [["Token de acesso", "tk"], ["ID do número de telefone", "1"], ["ID da conta do WhatsApp Business", "2"]] as const)
    fireEvent.change(screen.getByLabelText(l), { target: { value: v } });
  fireEvent.click(btn("Criar canal"));
  await waitFor(() => expect(posts).toHaveLength(1));
  expect(posts[0]).toEqual({ url: "/api/channels/manual-cloud", body: { name: "Oficial", accessToken: "tk", phoneNumberId: "1", wabaId: "2" } });
});

it("sem nome: o aviso de sempre, na parte fixa da janela, e nada é chamado", () => {
  setup();
  pick(/E-mail/);
  fireEvent.click(btn("Criar canal"));
  expect(screen.getByRole("alert", opts).textContent).toBe("Preencha o nome do canal.");
  expect(posts).toEqual([]);
});

it("logos e frases da nova interface; exemplo de nome conforme o tipo; a clássica não muda", () => {
  setup();
  const zap = screen.getByRole("radio", { name: /^WhatsApp/, ...opts }).closest("label")!;
  expect(zap.querySelector(".tabler-icon-brand-whatsapp")).not.toBeNull();
  expect(screen.getByRole("radio", { name: /^Instagram/, ...opts }).closest("label")!.querySelector(".tabler-icon-brand-instagram")).not.toBeNull();
  expect(screen.getByText("Directs e respostas a stories")).toBeTruthy();
  pick(/^Webchat/);
  expect((screen.getByLabelText("Nome do canal") as HTMLInputElement).placeholder).toBe("Ex.: Webchat da página de preços");
  cleanup();
  h.d4 = false;
  setup();
  expect(screen.getByText("Direct e comentários")).toBeTruthy();
  expect(screen.queryByText("Directs e respostas a stories")).toBeNull();
});
