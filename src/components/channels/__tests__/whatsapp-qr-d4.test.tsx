/** @vitest-environment jsdom */
/** Reconectar por QR Code: janela do protótipo na nova interface, com as mesmas chamadas da clássica. */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ d4: true, status: "QR_READY" }));
vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => h.d4 }));

import type { ApiChannel } from "../types";
import { WhatsappQrModal } from "../whatsapp-qr-modal";

let calls: string[] = [];
beforeEach(() => {
  calls = [];
  h.d4 = true;
  h.status = "QR_READY";
  const proto = HTMLDialogElement.prototype as unknown as Record<string, unknown>;
  proto.showModal = function (this: HTMLDialogElement) {
    this.setAttribute("open", "");
  };
  proto.close = function (this: HTMLDialogElement) {
    this.removeAttribute("open");
  };
  vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
    const path = new URL(String(url), "http://x").pathname;
    calls.push(`${init?.method ?? "GET"} ${path}`);
    const body = path.endsWith("/status") ? { status: h.status } : { qrCode: "data:image/png;base64,AA==", status: "QR_READY" };
    return new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } });
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const channel = { id: "c1", name: "Vendas", phoneNumber: "+5511999990020", status: "QR_READY", type: "WHATSAPP", provider: "BAILEYS_MD" } as ApiChannel;
const setup = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <WhatsappQrModal channel={channel} open onOpenChange={vi.fn()} />
    </QueryClientProvider>,
  );
const btn = (name: string) => screen.getByRole("button", { name, hidden: true }) as HTMLButtonElement;

it("mostra o canal, o número e o código; não pede código novo com o atual valendo", async () => {
  setup();
  expect(screen.getByText("Reconectar Vendas")).toBeTruthy();
  expect(await screen.findByAltText("QR Code para conectar Vendas")).toBeTruthy();
  expect(screen.getByText("+55 (11) 99999-0020")).toBeTruthy();
  expect(btn("Gerar novo código").disabled).toBe(true);
  expect(calls.filter((c) => c.startsWith("POST"))).toEqual([]);
});

it("Já li o código fica à vista, desligado e com o selo: clicar não chama nada", async () => {
  setup();
  await screen.findByAltText("QR Code para conectar Vendas");
  const before = calls.length;
  expect(btn("Já li o código").disabled).toBe(true);
  expect(screen.getByText("Dado pendente")).toBeTruthy();
  fireEvent.click(btn("Já li o código"));
  await new Promise((r) => setTimeout(r, 30));
  expect(calls).toHaveLength(before);
});

it("a janela percebe sozinha que conectou", async () => {
  h.status = "CONNECTED";
  setup();
  expect(await screen.findByText("WhatsApp conectado")).toBeTruthy();
  expect(calls.filter((c) => c.startsWith("POST"))).toEqual([]);
});

it("código vencido: Gerar novo código usa a rota de conectar", async () => {
  h.status = "FAILED";
  setup();
  expect(await screen.findByText("O código venceu")).toBeTruthy();
  fireEvent.click(btn("Gerar novo código"));
  await waitFor(() => expect(calls).toContain("POST /api/channels/c1/connect"));
});

it("clássica: a janela de sempre", () => {
  h.d4 = false;
  setup();
  expect(screen.getByText("Escaneie o QR Code com WhatsApp")).toBeTruthy();
  expect(screen.queryByText("Já li o código")).toBeNull();
});
