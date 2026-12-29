/** @vitest-environment jsdom */
/** Adicionar canal por QR Code: na nova interface, criar abre o código na hora, com um só pedido de conexão. */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ d4: true, calls: [] as string[], createFails: false, connectFails: false, created: false, gate: null as Promise<void> | null }));
vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => m.d4 }));
vi.mock("@/hooks/use-facebook-login", () => ({ useFacebookLogin: () => ({ sdkReady: false, isConfigured: false }) }));
vi.mock("@/app/(app)/settings/_v2-shell", () => ({ useSettingsHeaderSlots: () => null }));
vi.mock("@/components/channels/channel-pipeline-select", () => ({ ChannelPipelineSelect: () => null }));
vi.mock("@/components/channels/meta-config-panel", () => ({ MetaConfigPanel: () => null }));
vi.mock("@/components/channels/webchat-config-panel", () => ({ WebchatConfigPanel: () => null }));

import { ConfirmProvider } from "@/hooks/use-confirm";
import SettingsChannelsPage from "./channels";

(globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
window.matchMedia ??= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} })) as unknown as typeof window.matchMedia;

const CH = { id: "n1", name: "Vendas", type: "WHATSAPP", provider: "BAILEYS_MD", status: "DISCONNECTED", config: {}, phoneNumber: null, lastConnectedAt: null, qrCode: null, createdAt: "2026-01-01T10:00:00Z", updatedAt: "2026-01-01T10:00:00Z", organizationSlug: "x", defaultPipelineId: null };
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { "content-type": "application/json" } });

beforeEach(() => {
  const proto = HTMLDialogElement.prototype as unknown as Record<string, unknown>;
  proto.showModal = function (this: HTMLDialogElement) {
    this.setAttribute("open", "");
  };
  proto.close = function (this: HTMLDialogElement) {
    this.removeAttribute("open");
  };
  Object.assign(m, { d4: true, calls: [], createFails: false, connectFails: false, created: false, gate: null });
  vi.stubGlobal("fetch", async (i: RequestInfo | URL, init?: RequestInit) => {
    const call = `${init?.method ?? "GET"} ${new URL(String(i), "http://x").pathname}`;
    m.calls.push(call);
    if (call === "GET /api/channels") return json(m.created ? [CH] : []);
    if (call === "POST /api/channels") {
      if (m.createFails) return json({ message: "Limite de canais." }, 400);
      m.created = true;
      return json({ channel: CH }, 201);
    }
    if (call === "POST /api/channels/n1/connect") {
      await m.gate;
      return m.connectFails ? json({ message: "Fila fora do ar." }, 500) : json({ status: "CONNECTING" });
    }
    if (call === "GET /api/channels/n1/qr") return json({ qrCode: "data:image/png;base64,AA==", status: "QR_READY" });
    if (call === "GET /api/channels/n1/status") return json({ status: "QR_READY" });
    throw new Error(`chamada fora do simulado: ${call}`);
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

async function setup() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <ConfirmProvider>
        <SettingsChannelsPage createOpen onCreateOpenChange={vi.fn()} />
      </ConfirmProvider>
    </QueryClientProvider>,
  );
  // A lista (vazia) já chegou, como na tela de verdade.
  await act(() => new Promise((r) => setTimeout(r, 20)));
}
const button = (name: string) => screen.getByRole("button", { name, hidden: true }) as HTMLButtonElement;
async function create() {
  await setup();
  fireEvent.change(document.getElementById("ch-name")!, { target: { value: "Vendas" } });
  const go = button("Continuar");
  fireEvent.click(go);
  fireEvent.click(go);
}
const posts = () => m.calls.filter((c) => c.startsWith("POST"));

it("cria uma vez, pede a conexão uma vez e só depois busca o código", async () => {
  await create();
  expect(await screen.findByText("Conectar Vendas")).toBeTruthy();
  expect(await screen.findByAltText("QR Code para conectar Vendas")).toBeTruthy();
  expect(posts()).toEqual(["POST /api/channels", "POST /api/channels/n1/connect"]);
  expect(m.calls.indexOf("GET /api/channels/n1/qr")).toBeGreaterThan(m.calls.indexOf("POST /api/channels/n1/connect"));
});

it("criação falhou: erro na janela de criar e nada de código", async () => {
  m.createFails = true;
  await create();
  // Um aviso só, na parte fixa da janela (o rodapé, junto dos botões).
  const msg = await screen.findByText("Limite de canais.");
  expect(msg.closest('[role="alert"]')).toBeTruthy();
  expect(msg.closest(".d4-cj-chfoot")!.contains(button("Continuar"))).toBe(true);
  expect(screen.getAllByRole("alert", { hidden: true })).toHaveLength(1);
  expect(posts()).toEqual(["POST /api/channels"]);
  expect(screen.queryByText("Conectar Vendas")).toBeNull();
});

it("conexão falhou: a janela do código mostra o erro e tenta de novo; o canal fica na lista", async () => {
  m.connectFails = true;
  await create();
  expect(await screen.findByText("Fila fora do ar.")).toBeTruthy();
  expect(m.calls).not.toContain("GET /api/channels/n1/qr");
  expect(await screen.findByRole("button", { name: "Mais ações de Vendas", hidden: true })).toBeTruthy();
  m.connectFails = false;
  fireEvent.click(button("Tentar de novo"));
  expect(await screen.findByAltText("QR Code para conectar Vendas")).toBeTruthy();
  expect(posts().filter((c) => c.endsWith("/connect"))).toHaveLength(2);
});

it("fechou antes da resposta: a janela não volta sozinha", async () => {
  let release = () => {};
  m.gate = new Promise<void>((r) => (release = r));
  await create();
  const dlg = (await screen.findByText("Conectar Vendas")).closest("dialog")!;
  const cancel = within(dlg).getByRole("button", { name: "Cancelar", hidden: true });
  fireEvent.pointerDown(cancel);
  fireEvent.click(cancel);
  await waitFor(() => expect(screen.queryByText("Conectar Vendas")).toBeNull());
  await act(async () => {
    release();
    await new Promise((r) => setTimeout(r, 50));
  });
  expect(screen.queryByText("Conectar Vendas")).toBeNull();
  expect(posts()).toHaveLength(2);
});

it("clássica: criar não pede conexão", async () => {
  m.d4 = false;
  await setup();
  fireEvent.click(within(document.querySelector("dialog[open]") as HTMLElement).getByText("WhatsApp"));
  fireEvent.click(button("Continuar"));
  fireEvent.click(screen.getByText("WhatsApp QR Code"));
  fireEvent.click(button("Continuar"));
  fireEvent.change(document.getElementById("ch-name")!, { target: { value: "Vendas" } });
  fireEvent.click(button("Criar canal"));
  await waitFor(() => expect(m.created).toBe(true));
  await act(() => new Promise((r) => setTimeout(r, 50)));
  expect(posts()).toEqual(["POST /api/channels"]);
});

it("canal esperando a leitura: por extenso na nova interface, texto de sempre na clássica", async () => {
  const base = globalThis.fetch;
  vi.stubGlobal("fetch", async (i: RequestInfo | URL, init?: RequestInit) =>
    new URL(String(i), "http://x").pathname === "/api/channels" ? json([{ ...CH, status: "QR_READY" }]) : base(i, init),
  );
  await setup();
  expect((await screen.findAllByText("Aguardando QR")).length).toBeGreaterThan(0);
  expect(screen.queryByText("Aguard. QR")).toBeNull();
  cleanup();
  m.d4 = false;
  await setup();
  expect((await screen.findAllByText("Aguard. QR")).length).toBeGreaterThan(0);
});
