/** @vitest-environment jsdom */
/** Desconectar canal: qual canal, o que acontece, o que fica, e a mesma chamada de sempre. */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ d4: true, calls: [] as string[], provider: "META_CLOUD_API", type: "WHATSAPP" }));
vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => m.d4 }));
vi.mock("@/app/(app)/settings/_v2-shell", () => ({ useSettingsHeaderSlots: () => null }));
vi.mock("@/components/channels/channel-pipeline-select", () => ({ ChannelPipelineSelect: () => null }));
vi.mock("@/components/channels/create-channel-dialog", () => ({ CreateChannelDialog: () => null }));
vi.mock("@/components/channels/meta-config-panel", () => ({ MetaConfigPanel: () => null }));
vi.mock("@/components/channels/webchat-config-panel", () => ({ WebchatConfigPanel: () => null }));
vi.mock("@/components/channels/whatsapp-qr-modal", () => ({ WhatsappQrModal: () => null }));

import { ConfirmProvider } from "@/hooks/use-confirm";
import SettingsChannelsPage from "./channels";

(globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
window.matchMedia ??= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} })) as unknown as typeof window.matchMedia;

beforeEach(() => {
  const proto = HTMLDialogElement.prototype as unknown as Record<string, unknown>;
  proto.showModal = function (this: HTMLDialogElement) {
    this.setAttribute("open", "");
  };
  proto.close = function (this: HTMLDialogElement) {
    this.removeAttribute("open");
  };
  Object.assign(m, { d4: true, calls: [], provider: "META_CLOUD_API", type: "WHATSAPP" });
  vi.stubGlobal("fetch", async (i: RequestInfo | URL, init?: RequestInit) => {
    m.calls.push(`${init?.method ?? "GET"} ${new URL(String(i), "http://x").pathname} ${init?.body ?? ""}`.trim());
    const ch = { id: "c1", name: "Vendas", type: m.type, provider: m.provider, status: "CONNECTED", config: {}, phoneNumber: null, createdAt: "2026-01-01T10:00:00Z", updatedAt: "2026-01-01T10:00:00Z", organizationSlug: "x", defaultPipelineId: null };
    return new Response(JSON.stringify(init?.method === "DELETE" ? { ok: true } : [ch]), { status: 200, headers: { "content-type": "application/json" } });
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function setup() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <ConfirmProvider>
        <SettingsChannelsPage />
      </ConfirmProvider>
    </QueryClientProvider>,
  );
}
async function openD4() {
  setup();
  fireEvent.click(await screen.findByRole("button", { name: "Mais ações de Vendas" }));
  fireEvent.click(screen.getByRole("menuitem", { name: "Desconectar" }));
  return screen.findByRole("alertdialog");
}

it("nova interface: diz o canal, o efeito e que o histórico fica; a chamada não muda", async () => {
  const dlg = await openD4();
  expect(within(dlg).getByText("Desconectar Vendas?")).toBeTruthy();
  expect(dlg.textContent).toContain("A Inbox para de receber e enviar por este canal até você conectar de novo.");
  expect(within(dlg).getByRole("list").textContent).toBe("O histórico das conversas continua salvo");
  expect(within(dlg).getByRole("button", { name: "Fechar" })).toBeTruthy();
  // Desenho próprio desta janela: ícone ao lado do título e botão sem ícone (`iconBeside`).
  expect(dlg.querySelector('[data-d4-part="confirm-stack"]')?.hasAttribute("data-d4-row")).toBe(true);
  expect(dlg.querySelector('[data-d4-part="confirm-go-ic"]')).toBeNull();
  expect(m.calls.some((c) => c.startsWith("POST"))).toBe(false);
  fireEvent.click(within(dlg).getByRole("button", { name: "Desconectar" }));
  await waitFor(() => expect(m.calls.filter((c) => c.startsWith("POST"))).toEqual(["POST /api/channels/c1/disconnect"]));
});

it("nova interface: o X fecha sem desconectar", async () => {
  const dlg = await openD4();
  const x = within(dlg).getByRole("button", { name: "Fechar" });
  // A janela só aceita fechar depois do primeiro toque (o clique que abriu não conta).
  fireEvent.pointerDown(x);
  fireEvent.click(x);
  await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
  expect(m.calls.some((c) => c.startsWith("POST"))).toBe(false);
});

it("nova interface: Instagram não promete parar de receber (o servidor só troca o status)", async () => {
  Object.assign(m, { type: "INSTAGRAM" });
  const dlg = await openD4();
  expect(dlg.textContent).toContain("Mensagens do Instagram ainda podem chegar na Inbox.");
  expect(dlg.textContent).not.toContain("para de receber");
});

it("clássica: texto igual ao de antes", async () => {
  m.d4 = false;
  setup();
  fireEvent.click((await screen.findAllByRole("button", { name: /^Desconectar / }))[0]!);
  expect(await screen.findByText("Desconectar canal")).toBeTruthy();
  expect(screen.getByText("Desconectar este canal?")).toBeTruthy();
  expect(screen.queryByText(/histórico/)).toBeNull();
});
