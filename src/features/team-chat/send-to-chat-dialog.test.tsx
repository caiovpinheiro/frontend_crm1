// @vitest-environment jsdom
/**
 * "Enviar para o Bwipo Chat" (⋯ da conversa). A API sempre devolve `{ destinations }`
 * (backend: services/team-chat-records.ts, listShareDestinations). A prévia não tinha essa rota
 * e o fallback `{ items }` derrubava a tela: aqui a janela abre com a resposta da prévia.
 */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { findMockResponse } from "@/lib/preview-mocks";

const ui = vi.hoisted(() => ({ d4: true }));
vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => ui.d4 }));

import { SendToChatProvider, SendToChatTrigger } from "./send-to-chat-dialog";

beforeEach(() => {
  HTMLDialogElement.prototype.showModal ??= function () { this.open = true; };
  HTMLDialogElement.prototype.close ??= function () { this.open = false; };
  vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL, init?: RequestInit) =>
    findMockResponse(new URL(String(input), "http://localhost"), init)));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe.each([["nova", true], ["clássica", false]])("Enviar para o Bwipo Chat · interface %s", (_n, d4) => {
  it("abre a janela e lista os destinos", async () => {
    ui.d4 = d4;
    render(
      <SendToChatProvider>
        <SendToChatTrigger target={{ type: "conversation", id: "cv-1" } as never}>Abrir</SendToChatTrigger>
      </SendToChatProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Abrir" }));
    expect(await screen.findByText(/Time comercial/)).toBeTruthy();
    expect(screen.getByText(/Agente Demo B/)).toBeTruthy();
  });
});
