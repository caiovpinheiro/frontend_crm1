/** @vitest-environment jsdom */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ d4: true }));
vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => h.d4 }));
vi.mock("@/components/channels/channel-pipeline-select", () => ({ ChannelPipelineSelect: () => null }));

import type { ApiChannel } from "../types";
import { WebchatConfigPanel } from "../webchat-config-panel";

const channel = {
  id: "ch-wc",
  name: "Site",
  type: "WEBCHAT",
  provider: "WEBCHAT",
  status: "CONNECTED",
  config: { publicKey: "wc_abcdefghijklmnopqrstuvwx", identification: "none" },
  phoneNumber: null,
  lastConnectedAt: null,
  qrCode: null,
  sessionData: null,
  defaultPipelineId: null,
  createdAt: "2026-10-17T00:00:00.000Z",
  updatedAt: "2026-10-17T00:00:00.000Z",
  organizationSlug: "acme",
  publicKey: "wc_abcdefghijklmnopqrstuvwx",
} as ApiChannel;

const CAMPOS = [
  ["wc-position", "Posição da bolha"],
  ["wc-identification", "Pedir dados antes de conversar"],
  ["wc-match-field", "Onde fica o identificador do site no contato"],
  ["wc-s2s-tag", "Etiqueta ao abrir conversa nova"],
  ["wc-ref-field", "Campo do negócio que recebe o ref"],
] as const;

const abre = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <WebchatConfigPanel channel={channel} onSaved={() => {}} />
    </QueryClientProvider>,
  ).container;

beforeEach(() => {
  vi.stubGlobal("fetch", vi.fn(async () => new Response("[]", { status: 200 })));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("na nova, cada escolha e a lista que ela abre levam o nome do campo", async () => {
  h.d4 = true;
  const c = abre();
  for (const [id, nome] of CAMPOS) {
    const campo = c.querySelector<HTMLElement>(`#${id}`)!;
    expect(campo.getAttribute("aria-label"), id).toBe(nome);
    fireEvent.click(campo);
    expect(await screen.findByRole("listbox", { name: nome }), id).toBeTruthy();
    fireEvent.click(campo);
    await waitFor(() => expect(screen.queryByRole("listbox", { name: nome })).toBeNull());
  }
});

it("na clássica o nome continua vindo só do rótulo", () => {
  h.d4 = false;
  const c = abre();
  for (const [id, nome] of CAMPOS) {
    const campo = c.querySelector<HTMLSelectElement>(`#${id}`)!;
    expect(campo.tagName, id).toBe("SELECT");
    expect(campo.hasAttribute("aria-label"), id).toBe(false);
    expect(campo.labels?.[0]?.textContent?.trim(), id).toBe(nome);
  }
});
