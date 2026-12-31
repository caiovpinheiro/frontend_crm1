/** @vitest-environment jsdom */
/**
 * Editar e Redistribuir: a clássica segue sem papel de diálogo nem marcas da D4; na nova é a janela da peça (`FormDialog`),
 * com o mesmo foco inicial, Esc, clique fora e envio de quando a casca era escrita à mão.
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import type { DistributionResponsibleDto } from "../types";

const h = vi.hoisted(() => ({ d4: false, update: vi.fn(), redis: vi.fn() }));
vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => h.d4 }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() } }));
vi.mock("@/features/conversations-settings/hooks/use-departments", () => ({ useDepartments: () => ({ data: [] }) }));
vi.mock("../hooks", () => ({
  useUpdateResponsible: () => ({ mutate: h.update, isPending: false }),
  useRedistributeResponsible: () => ({ mutate: h.redis, isPending: false }),
}));

import { useTopDialogNode } from "@/components/ui/top-dialog";
import { EditResponsibleDialog } from "../edit-responsible-dialog";
import { RedistributeDialog } from "../redistribute-dialog";

const r = {
  userId: "u1",
  name: "Ana",
  email: "a@x.com",
  role: "MEMBER",
  participates: true,
  queueLimit: 10,
  volume: 1,
  type: null,
  paused: false,
  lastExecutionAt: null,
  status: "ONLINE",
  hasSchedule: false,
  queueCount: 2,
  eligible: true,
  blockedReasons: [],
  departments: [],
} as unknown as DistributionResponsibleDto;

const wrap = (ui: React.ReactNode) => <QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>;

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
});
afterEach(() => {
  cleanup();
  h.update.mockClear();
  h.redis.mockClear();
});

describe.each([
  ["Editar responsável", (onClose: () => void) => <EditResponsibleDialog responsible={r} onClose={onClose} />, "Limite de fila", "Salvar", () => h.update],
  ["Redistribuir", (onClose: () => void) => <RedistributeDialog source={r} candidates={[{ ...r, userId: "u2" }]} onClose={onClose} />, /^Dividir igualmente/, "Redistribuir", () => h.redis],
] as const)("%s", (_name, ui, primeiroCampo, acao, envio) => {
  it("achado 17: na interface atual não há papel de diálogo, aria-modal, tabindex nem data-d4-part, e o foco não é mexido", () => {
    h.d4 = false;
    const before = document.activeElement;
    render(wrap(ui(() => {})));
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    expect(document.querySelector("[aria-modal]")).toBeNull();
    expect(document.querySelector("[data-d4-part]")).toBeNull();
    expect(document.querySelector("form")!.hasAttribute("tabindex")).toBe(false);
    expect(document.querySelector("[aria-labelledby]")).toBeNull();
    expect(document.activeElement).toBe(before);
  });

  it("clássica: Esc fecha, em qualquer lugar da tela", () => {
    h.d4 = false;
    const onClose = vi.fn();
    render(wrap(ui(onClose)));
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  const abrir = async () => {
    h.d4 = true;
    const onClose = vi.fn();
    render(wrap(ui(onClose)));
    const dlg = screen.getByRole("dialog", { hidden: true }) as HTMLDialogElement;
    await waitFor(() => expect(dlg.open).toBe(true));
    return { dlg, onClose };
  };

  it("na D4 é a janela da peça, e o foco inicial é o 1º campo", async () => {
    const { dlg } = await abrir();
    expect(dlg.tagName).toBe("DIALOG");
    expect(dlg.querySelector('[data-d4-part="dlg-panel"] [data-d4-part="dlg-foot"]')).not.toBeNull();
    expect(document.activeElement).toBe(screen.getByLabelText(primeiroCampo));
    for (const sw of screen.queryAllByRole("switch")) {
      const id = sw.getAttribute("aria-labelledby");
      expect(id && document.getElementById(id)?.textContent).toBeTruthy();
    }
  });

  it("na D4, Esc, clique fora, X e Cancelar fecham sem enviar", async () => {
    let j = await abrir();
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    expect(j.onClose).toHaveBeenCalledTimes(1);
    cleanup();
    j = await abrir();
    fireEvent.pointerDown(j.dlg);
    fireEvent.click(j.dlg);
    expect(j.onClose).toHaveBeenCalledTimes(1);
    cleanup();
    for (const name of ["Fechar", "Cancelar"]) {
      j = await abrir();
      const b = screen.getByRole("button", { name });
      fireEvent.pointerDown(b);
      fireEvent.click(b);
      expect(j.onClose).toHaveBeenCalledTimes(1);
      cleanup();
    }
    expect(envio()).not.toHaveBeenCalled();
  });

  it("na D4, o botão do rodapé envia o formulário uma vez", async () => {
    await abrir();
    const go = screen.getByRole("button", { name: acao }) as HTMLButtonElement;
    expect(go.type).toBe("submit");
    expect(go.form).toBe(document.querySelector("form"));
    fireEvent.click(go);
    expect(envio()).toHaveBeenCalledTimes(1);
  });
});

describe("Editar responsável: os avisos sabem que a janela está aberta", () => {
  const Probe = () => <i data-testid="top">{String(useTopDialogNode() !== null)}</i>;
  it("na D4 ela entra no registro da janela de cima; na atual não", () => {
    h.d4 = false;
    const a = render(wrap(<><Probe /><EditResponsibleDialog responsible={r} onClose={() => {}} /></>));
    expect(screen.getByTestId("top").textContent).toBe("false");
    a.unmount();
    h.d4 = true;
    const b = render(wrap(<><Probe /><EditResponsibleDialog responsible={r} onClose={() => {}} /></>));
    expect(screen.getByTestId("top").textContent).toBe("true");
    b.unmount();
  });
});
