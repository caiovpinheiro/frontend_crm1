// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { InboxAlertsSettings } from "../inbox-alerts-settings";

const fetchMock = vi.fn();
const scrolled = vi.fn();
const ok = { ok: true, json: async () => ({ defaults: {}, tabAudience: null, departments: [], users: [] }) };

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  fetchMock.mockResolvedValue(ok);
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
  document.documentElement.classList.remove("ui-d4");
  window.location.hash = "";
});

function open(d4: boolean, hash = "") {
  document.documentElement.classList.toggle("ui-d4", d4);
  window.location.hash = hash;
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <div
        style={{ overflowY: "auto" }}
        ref={(el) => {
          if (el) Object.defineProperty(el, "scrollTop", { configurable: true, get: () => 0, set: scrolled });
        }}
      >
        <InboxAlertsSettings />
      </div>
    </QueryClientProvider>,
  );
}

describe("Alertas do inbox: chegar pelo menu", () => {
  it("nova interface com #alertas-do-inbox: rola ao cartão ao abrir e quando os dados chegam", async () => {
    open(true, "#alertas-do-inbox");
    expect(scrolled).toHaveBeenCalledTimes(1);
    await screen.findByText("Nenhum departamento.");
    expect(scrolled).toHaveBeenCalledTimes(2);
  });

  it("se a pessoa rolar antes, a página não volta sozinha", async () => {
    open(true, "#alertas-do-inbox");
    fireEvent.wheel(window);
    await screen.findByText("Nenhum departamento.");
    expect(scrolled).toHaveBeenCalledTimes(1);
  });

  it("sem a âncora, ou na clássica, não rola", async () => {
    open(true);
    await screen.findByText("Nenhum departamento.");
    cleanup();
    open(false, "#alertas-do-inbox");
    await screen.findByText("Nenhum departamento.");
    expect(scrolled).not.toHaveBeenCalled();
  });
});

describe("Alertas do inbox: erro ao carregar", () => {
  it("nova interface: Tentar de novo refaz a mesma consulta", async () => {
    fetchMock.mockResolvedValueOnce({ ok: false, status: 500 });
    open(true);
    fireEvent.click(await screen.findByRole("button", { name: "Tentar de novo" }));
    await screen.findByText("Nenhum departamento.");
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    expect(fetchMock.mock.calls[1]).toEqual(fetchMock.mock.calls[0]);
  });

  it("clássica: a frase de sempre, sem botão", async () => {
    fetchMock.mockResolvedValueOnce({ ok: false, status: 500 });
    open(false);
    expect(await screen.findByText("Não foi possível carregar as configurações.")).toBeTruthy();
    expect(screen.queryByRole("button")).toBeNull();
  });
});
