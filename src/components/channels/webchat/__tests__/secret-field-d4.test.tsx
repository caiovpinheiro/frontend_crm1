/** @vitest-environment jsdom */
/** Trocar a chave do Chat do Site: na nova interface a confirmação é uma janela; nada sai antes de "Confirmar troca". */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ d4: true }));
vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => m.d4 }));

import { WebchatSecretField } from "../secret-field";

const AVISO = "A chave atual deixa de valer na hora: o site precisa usar a nova.";
const fetchMock = vi.fn();
beforeEach(() => {
  m.d4 = true;
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
  fetchMock.mockReset();
  fetchMock.mockImplementation(async () => new Response(JSON.stringify({ kind: "s2s", secret: "valor-de-teste", rotatedAt: null, secrets: { identity: { configured: false, rotatedAt: null }, s2s: { configured: true, rotatedAt: null } } }), { status: 201 }));
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
const campo = (configured: boolean) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <WebchatSecretField channelId="ch-wc" kind="s2s" label="Chave" status={{ configured, rotatedAt: null }} onRotated={vi.fn()} />
    </QueryClientProvider>,
  );

it("nova interface: a janela mostra o mesmo aviso; Cancelar não troca, Confirmar troca faz a mesma chamada", async () => {
  campo(true);
  fireEvent.click(screen.getByRole("button", { name: "Gerar nova chave" }));
  const dlg = await screen.findByRole("alertdialog");
  expect(dlg.textContent).toContain(AVISO);
  expect(fetchMock).not.toHaveBeenCalled();
  fireEvent.click(within(dlg).getByRole("button", { name: "Cancelar" }));
  await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
  expect(fetchMock).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole("button", { name: "Gerar nova chave" }));
  fireEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Confirmar troca" }));
  await waitFor(() => expect(screen.getByDisplayValue("valor-de-teste")).toBeTruthy());
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(String(fetchMock.mock.calls[0]![0])).toContain("/api/channels/ch-wc/webchat-secrets/s2s");
  expect(fetchMock.mock.calls[0]![1].method).toBe("POST");
});

it("nova interface, sem chave ainda: gera direto, como antes", async () => {
  campo(false);
  fireEvent.click(screen.getByRole("button", { name: "Gerar chave" }));
  await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
  expect(screen.queryByRole("alertdialog")).toBeNull();
});

it("clássica: segue o segundo clique no mesmo botão, sem janela", async () => {
  m.d4 = false;
  campo(true);
  fireEvent.click(screen.getByRole("button", { name: "Gerar nova chave" }));
  expect(screen.getByRole("alert").textContent).toBe(AVISO);
  expect(document.querySelector("dialog")).toBeNull();
  expect(fetchMock).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Confirmar troca" }));
  await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
});
