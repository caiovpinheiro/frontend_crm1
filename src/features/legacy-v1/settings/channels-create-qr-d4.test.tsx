/** @vitest-environment jsdom */
/** Adicionar canal por QR Code: criar só cria, como na produção; o código vem no Reconectar. */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ d4: true, calls: [] as string[], created: false }));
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
  Object.assign(m, { d4: true, calls: [], created: false });
  vi.stubGlobal("fetch", async (i: RequestInfo | URL, init?: RequestInit) => {
    const call = `${init?.method ?? "GET"} ${new URL(String(i), "http://x").pathname}`;
    m.calls.push(call);
    if (call === "GET /api/channels") return json(m.created ? [CH] : []);
    if (call === "POST /api/channels") {
      m.created = true;
      return json({ channel: CH }, 201);
    }
    if (call === "POST /api/channels/n1/connect") return json({ status: "CONNECTING" });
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
const posts = () => m.calls.filter((c) => c.startsWith("POST"));

it.each([true, false])("criar só cria: a conexão espera o clique da pessoa (nova interface: %s)", async (d4) => {
  m.d4 = d4;
  await setup();
  const dlg = document.querySelector("dialog[open]") as HTMLElement;
  fireEvent.click(within(dlg).getByText("WhatsApp"));
  fireEvent.click(button("Continuar"));
  fireEvent.click(screen.getByText(d4 ? "WhatsApp por QR Code" : "WhatsApp QR Code"));
  fireEvent.click(button("Continuar"));
  fireEvent.change(document.getElementById("ch-name")!, { target: { value: "Vendas" } });
  fireEvent.click(button("Criar canal"));
  await waitFor(() => expect(m.created).toBe(true));
  await act(() => new Promise((r) => setTimeout(r, 50)));
  expect(posts()).toEqual(["POST /api/channels"]);
  expect(screen.queryByText("Conectar Vendas")).toBeNull();
});

it("Reconectar pede a conexão uma vez e abre o código", async () => {
  m.created = true;
  await setup();
  fireEvent.click((await screen.findAllByRole("button", { name: /^Reconectar.*Vendas/, hidden: true }))[0]!);
  expect(await screen.findByAltText("QR Code para conectar Vendas")).toBeTruthy();
  expect(posts()).toEqual(["POST /api/channels/n1/connect"]);
});

it("Reconectar: a resposta atrasada de um canal não troca a janela aberta de outro", async () => {
  const other = { ...CH, id: "n2", name: "Suporte", status: "QR_READY" };
  const base = globalThis.fetch;
  let release = () => {};
  const gate = new Promise<void>((r) => (release = r));
  vi.stubGlobal("fetch", async (i: RequestInfo | URL, init?: RequestInit) => {
    const path = new URL(String(i), "http://x").pathname;
    if (path === "/api/channels") return json([CH, other]);
    if (path === "/api/channels/n2/qr") return json({ qrCode: "data:image/png;base64,BB==", status: "QR_READY" });
    if (path === "/api/channels/n2/status") return json({ status: "QR_READY" });
    if (path === "/api/channels/n1/connect") await gate;
    return base(i, init);
  });
  await setup();
  fireEvent.click((await screen.findAllByRole("button", { name: /^Reconectar.*Vendas/, hidden: true }))[0]!);
  fireEvent.click(screen.getAllByRole("button", { name: /^Ver QR.*Suporte/, hidden: true })[0]!);
  expect(await screen.findByAltText("QR Code para conectar Suporte")).toBeTruthy();
  await act(async () => {
    release();
    await new Promise((r) => setTimeout(r, 50));
  });
  expect(posts()).toEqual(["POST /api/channels/n1/connect"]);
  expect(screen.getByAltText("QR Code para conectar Suporte").getAttribute("src")).toContain("BB==");
  expect(screen.queryByAltText("QR Code para conectar Vendas")).toBeNull();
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
