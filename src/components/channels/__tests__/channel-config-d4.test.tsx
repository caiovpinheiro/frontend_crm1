/** @vitest-environment jsdom */
/** Configurar canal na nova interface: campos do protótipo primeiro e o mesmo PUT da clássica. */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ d4: true, connect: vi.fn() }));
vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => h.d4 }));
vi.mock("@/lib/meta-connect-start", () => ({ redirectToMetaConnect: h.connect }));
vi.mock("@/components/channels/channel-pipeline-select", () => ({ ChannelPipelineSelect: () => <span>Funil de destino</span> }));

vi.mock("@/components/crm/tooltip-glass", async (original) => ({
  ...(await original<object>()),
  TooltipGlass: ({ children }: { children: React.ReactNode }) => children,
}));

import { MetaConfigPanel } from "../meta-config-panel";
import { WebchatConfigPanel } from "../webchat-config-panel";
import type { ApiChannel } from "../types";

const channel = (over: Partial<ApiChannel> = {}) =>
  ({
    id: "c1",
    name: "Vendas",
    type: "WHATSAPP",
    provider: "META_CLOUD_API",
    status: "CONNECTED",
    config: { accessToken: "EAAsegredo1234", phoneNumberId: "11", businessAccountId: "22", appName: "Loja", outra: 1 },
    phoneNumber: null,
    defaultPipelineId: "p1",
    createdAt: "2026-01-01T10:00:00Z",
    updatedAt: "2026-01-01T10:00:00Z",
    organizationSlug: "x",
    ...over,
  }) as unknown as ApiChannel;

let calls: { url: string; method?: string; body: unknown }[] = [];
beforeEach(() => {
  calls = [];
  h.d4 = true;
  h.connect.mockReset().mockResolvedValue(undefined);
  vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
    calls.push({ url: new URL(String(url), "http://x").pathname, method: init?.method, body: init?.body ? JSON.parse(String(init.body)) : undefined });
    return new Response(JSON.stringify({ status: "CONNECTED" }), { status: 200, headers: { "content-type": "application/json" } });
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
const wrap = (node: React.ReactNode) => render(<QueryClientProvider client={new QueryClient()}>{node}</QueryClientProvider>);

async function saveBody(d4: boolean) {
  h.d4 = d4;
  calls = [];
  wrap(<MetaConfigPanel channel={channel()} />);
  fireEvent.change(screen.getByLabelText("Nome do canal"), { target: { value: " Vendas 2 " } });
  fireEvent.click(screen.getByRole("switch"));
  fireEvent.change(screen.getByLabelText(d4 ? "ID do número de telefone" : "Phone Number ID"), { target: { value: "99" } });
  fireEvent.click(screen.getByRole("button", { name: d4 ? "Salvar" : "Salvar alterações" }));
  await waitFor(() => expect(calls).toHaveLength(1));
  cleanup();
  return calls[0];
}

it("WhatsApp oficial: salvar manda o mesmo corpo nas duas interfaces", async () => {
  const classic = await saveBody(false);
  const d4 = await saveBody(true);
  expect(d4).toEqual(classic);
  expect(d4).toEqual({
    url: "/api/channels/c1",
    method: "PUT",
    body: {
      name: "Vendas 2",
      defaultPipelineId: "p1",
      config: { accessToken: "EAAsegredo1234", phoneNumberId: "99", businessAccountId: "22", appName: "Loja", outra: 1, sendReadReceipts: false },
    },
  });
});

it("nova interface: Nome, Equipe padrão e Saudação primeiro; nada do CRM some", async () => {
  const { container } = wrap(<MetaConfigPanel channel={channel()} details={<p>Detalhes</p>} />);
  const text = container.textContent ?? "";
  const order = ["Nome do canal", "Equipe padrão", "Saudação automática", "Detalhes", "Fonte do contato", "Funil de destino", "Confirmação de leitura", "Conexão com a Meta", "Token de acesso", "ID da conta do WhatsApp", "ID do aplicativo"].map((t) => text.indexOf(t));
  expect(order.every((i) => i >= 0)).toBe(true);
  expect([...order].sort((a, b) => a - b)).toEqual(order);
  expect(screen.getAllByText("Dado pendente")).toHaveLength(2);
  expect(text).not.toMatch(/Embedded|global|App Secret|Phone Number ID|[Ww]ebhook/);
  expect(text).not.toContain("EAAsegredo1234");
  fireEvent.click(screen.getByRole("button", { name: "Conectar com a Meta" }));
  await waitFor(() => expect(h.connect).toHaveBeenCalledWith({ channelId: "c1" }));
  fireEvent.click(screen.getByRole("button", { name: "Testar conexão" }));
  expect(await screen.findByText("Conexão funcionando.")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Renovar o recebimento" }));
  await waitFor(() => expect(calls.at(-1)?.url).toBe("/api/channels/manual-cloud"));
  expect(calls.at(-1)?.body).toEqual({ channelId: "c1", name: "Vendas", accessToken: "EAAsegredo1234", phoneNumberId: "11", wabaId: "22" });
});

it("Instagram: chave secreta e Reconectar continuam", () => {
  wrap(<MetaConfigPanel channel={channel({ type: "INSTAGRAM" as ApiChannel["type"] })} />);
  expect(screen.getByLabelText("Chave secreta do aplicativo do Instagram")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Reconectar" })).toBeTruthy();
  expect(screen.queryByRole("button", { name: /com a Meta/ })).toBeNull();
  expect(screen.queryByRole("switch")).toBeNull();
});

it("Webchat: a saudação de verdade vem no alto e é salva", async () => {
  wrap(<WebchatConfigPanel channel={channel({ type: "WEBCHAT" as ApiChannel["type"], config: { publicKey: "wc_abcdefghijklmnopqrstuvwx" } })} />);
  fireEvent.change(screen.getByLabelText("Saudação automática"), { target: { value: "Oi!" } });
  fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
  await waitFor(() => expect(calls.some((c) => c.method === "PUT")).toBe(true));
  const put = calls.find((c) => c.method === "PUT")!;
  expect(put.url).toBe("/api/channels/c1");
  expect((put.body as { config: { greeting: string } }).config.greeting).toBe("Oi!");
  expect(screen.getAllByText("Dado pendente")).toHaveLength(1);
});
