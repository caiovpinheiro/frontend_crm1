/** @vitest-environment jsdom */
/**
 * Tela do kill switch de envio proativo (E0.1): estado lido da API, pedido de
 * motivo e confirmação explícita, tratamento de 403/409/503, e o que para x o
 * que continua. A API é simulada.
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  get: vi.fn(),
  set: vi.fn(),
}));

vi.mock("../api", () => ({
  getProactiveSends: () => h.get(),
  setProactiveSends: (input: unknown) => h.set(input),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/components/crm/app-loading", () => ({ AppLoading: () => <div>carregando</div> }));
vi.mock("@/components/crm/switch-glass", () => ({
  SwitchGlass: (p: { checked: boolean; onChange?: (v: boolean) => void; disabled?: boolean; "aria-label"?: string }) => (
    <button type="button" aria-label={p["aria-label"]} disabled={p.disabled} onClick={() => p.onChange?.(!p.checked)}>
      switch
    </button>
  ),
}));
vi.mock("@/components/crm/button-glass", () => ({
  ButtonGlass: ({ children, ...rest }: { children: ReactNode } & Record<string, unknown>) => (
    <button {...(rest as Record<string, unknown>)}>{children}</button>
  ),
}));
vi.mock("@/components/ui/form-dialog", () => ({
  FormDialog: (p: { open: boolean; title: ReactNode; footer?: ReactNode; children: ReactNode }) =>
    p.open ? (
      <div role="dialog">
        <h2>{p.title}</h2>
        {p.children}
        {p.footer}
      </div>
    ) : null,
  FormDialogIcon: ({ children }: { children: ReactNode }) => <span>{children}</span>,
  formDialogCancelClass: "",
  formDialogPrimaryClass: "",
  formLabelClass: "",
}));

import { ProactiveSendsPanel } from "../components/proactive-sends-panel";

class FakeApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

let qc: QueryClient;
function renderPanel() {
  qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <ProactiveSendsPanel />
    </QueryClientProvider>,
  );
}

async function openAndFill(reason: string, confirm = true) {
  fireEvent.click(await screen.findByRole("button", { name: /Parar envios proativos/ }));
  const dialog = await screen.findByRole("dialog");
  fireEvent.change(dialog.querySelector("textarea")!, { target: { value: reason } });
  if (confirm) fireEvent.click(dialog.querySelector('input[type="checkbox"]')!);
  return dialog;
}

beforeEach(() => {
  h.get.mockReset();
  h.set.mockReset();
  h.get.mockResolvedValue({ stopped: false, readable: true, updatedAt: null, holdMaxHours: 24 });
});
afterEach(() => cleanup());

describe("ProactiveSendsPanel", () => {
  it("mostra o estado lido da API e o que para x o que continua", async () => {
    renderPanel();
    expect(await screen.findByText("Envios proativos liberados")).toBeTruthy();
    expect(screen.getByText(/O que para quando acionado/)).toBeTruthy();
    expect(screen.getByText(/O que continua funcionando/)).toBeTruthy();
    expect(screen.getByText(/Respostas do agente de IA/)).toBeTruthy();
    expect(screen.getByText(/Campanhas/)).toBeTruthy();
  });

  it("acionar pede motivo e confirmação; sem os dois, não envia", async () => {
    renderPanel();
    const dialog = await openAndFill("abc", false);
    const submit = Array.from(dialog.querySelectorAll("button")).find((b) => b.textContent === "Parar envios proativos")!;
    expect((submit as HTMLButtonElement).disabled).toBe(true);
    fireEvent.submit(dialog.querySelector("form")!);
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(h.set).not.toHaveBeenCalled();
  });

  it("com motivo e confirmação, envia { stopped: true, reason } e relê o estado", async () => {
    h.set.mockResolvedValueOnce({ stopped: true, previous: false });
    renderPanel();
    const dialog = await openAndFill("campanha com texto errado");
    h.get.mockResolvedValue({ stopped: true, readable: true, updatedAt: "2026-11-30T12:00:00Z", holdMaxHours: 24 });
    fireEvent.submit(dialog.querySelector("form")!);
    await waitFor(() => expect(h.set).toHaveBeenCalledWith({ stopped: true, reason: "campanha com texto errado" }));
    expect(await screen.findByText("Envios proativos parados")).toBeTruthy();
  });

  it("retirar também pede motivo e envia { stopped: false }", async () => {
    h.get.mockResolvedValue({ stopped: true, readable: true, updatedAt: "2026-11-30T12:00:00Z" });
    h.set.mockResolvedValueOnce({ stopped: false, previous: true });
    renderPanel();
    fireEvent.click(await screen.findByRole("button", { name: /Retomar envios proativos/ }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(dialog.querySelector("textarea")!, { target: { value: "régua revisada e aprovada" } });
    fireEvent.click(dialog.querySelector('input[type="checkbox"]')!);
    fireEvent.submit(dialog.querySelector("form")!);
    await waitFor(() => expect(h.set).toHaveBeenCalledWith({ stopped: false, reason: "régua revisada e aprovada" }));
  });

  it.each([
    [403, /permissão/],
    [409, /mudou/],
    [503, /Nada foi alterado/],
  ])("erro %i: mensagem própria no diálogo", async (status, re) => {
    h.set.mockRejectedValueOnce(new FakeApiError("x", status));
    renderPanel();
    const dialog = await openAndFill("campanha com texto errado");
    const reads = h.get.mock.calls.length;
    fireEvent.submit(dialog.querySelector("form")!);
    expect((await screen.findByRole("alert")).textContent).toMatch(re);
    if (status !== 403) await waitFor(() => expect(h.get.mock.calls.length).toBeGreaterThan(reads));
  });

  it("estado ilegível (falha fechada): avisa que os proativos estão retidos e bloqueia o interruptor", async () => {
    h.get.mockResolvedValue({ stopped: true, readable: false, updatedAt: null });
    renderPanel();
    expect(await screen.findByText(/Estado ilegível/)).toBeTruthy();
    expect((screen.getByRole("button", { name: /Retomar envios proativos/ }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("GET falha (503): mostra erro e permite tentar de novo", async () => {
    h.get.mockRejectedValue(new FakeApiError("x", 503));
    renderPanel();
    expect((await screen.findByRole("alert")).textContent).toMatch(/Não foi possível ler o estado/);
    expect(screen.getByRole("button", { name: /Tentar de novo/ })).toBeTruthy();
  });
});
