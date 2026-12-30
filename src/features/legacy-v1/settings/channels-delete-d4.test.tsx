/** @vitest-environment jsdom */
/** Excluir canal: o que a janela diz na nova interface e na clássica. */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ d4: true, calls: [] as string[], provider: "META_CLOUD_API" }));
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
  Object.assign(m, { d4: true, calls: [], provider: "META_CLOUD_API" });
  vi.stubGlobal("fetch", async (i: RequestInfo | URL, init?: RequestInit) => {
    m.calls.push(`${init?.method ?? "GET"} ${new URL(String(i), "http://x").pathname}`);
    const ch = { id: "c1", name: "Vendas", type: "WHATSAPP", provider: m.provider, status: "CONNECTED", config: {}, phoneNumber: null, createdAt: "2026-01-01T10:00:00Z", updatedAt: "2026-01-01T10:00:00Z", organizationSlug: "x", defaultPipelineId: null };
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
  fireEvent.click(screen.getByRole("menuitem", { name: /Excluir/ }));
  return screen.findByRole("alertdialog");
}

it("nova interface: campanhas no quadro vermelho, conversas em cinza fora dele", async () => {
  const dlg = await openD4();
  const list = within(dlg).getByRole("list").textContent;
  expect(list).toContain("As campanhas deste canal são apagadas, com os destinatários e os resultados.");
  expect(list).not.toContain("conversas");
  expect(list).not.toContain("grupos");
  expect(dlg.textContent).toContain("As conversas continuam no CRM, com todas as mensagens, mas ficam sem canal.");
  expect(dlg.textContent).not.toContain("banco");
  expect(m.calls.some((c) => c.startsWith("DELETE"))).toBe(false);
  fireEvent.click(within(dlg).getByRole("button", { name: "Excluir canal" }));
  await waitFor(() => expect(m.calls).toContain("DELETE /api/channels/c1"));
});

it("nova interface: canal por QR Code avisa dos grupos", async () => {
  m.provider = "BAILEYS_MD";
  const dlg = await openD4();
  expect(within(dlg).getByRole("list").textContent).toContain("Os grupos de WhatsApp deste canal são apagados, com as mensagens.");
});

it("nova interface: o X fecha como o Cancelar, sem excluir", async () => {
  for (const name of ["Fechar", "Cancelar"]) {
    const dlg = await openD4();
    const b = within(dlg).getByRole("button", { name });
    // A janela só aceita fechar depois do primeiro toque (o clique que abriu não conta).
    fireEvent.pointerDown(b);
    fireEvent.click(b);
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    expect(m.calls.some((c) => c.startsWith("DELETE"))).toBe(false);
    cleanup();
  }
});

it("clássica: texto igual ao de antes", async () => {
  m.d4 = false;
  setup();
  fireEvent.click((await screen.findAllByRole("button", { name: /Excluir/ }))[0]!);
  expect(await screen.findByText('Excluir canal "Vendas"?')).toBeTruthy();
  expect(screen.getByText(/o histórico permanece no banco/)).toBeTruthy();
  expect(screen.queryByText(/campanhas deste canal/)).toBeNull();
});
