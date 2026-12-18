/** @vitest-environment jsdom */
/** "Nova automação" na nova interface (D4): mesmos 3 passos e mesmo envio da clássica. */
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ create: vi.fn(), push: vi.fn(), toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: h.push }) }));
vi.mock("sonner", () => ({ toast: h.toast }));
vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => true }));
vi.mock("../hooks", () => ({ useCreateAutomation: () => ({ mutateAsync: h.create, isPending: false }) }));

import { NewAutomationModal } from "../new-automation-modal";

const button = (name: string) => screen.getByRole("button", { name, hidden: true }) as HTMLButtonElement;
const radio = (name: string) => screen.getByRole("radio", { name, hidden: true });

beforeEach(() => {
  h.create.mockReset();
  h.create.mockResolvedValue({ id: "a1", number: 7 });
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

it("três passos, setas no gatilho, Voltar guarda a escolha e cria pausada", async () => {
  const onOpenChange = vi.fn();
  render(<NewAutomationModal open onOpenChange={onOpenChange} />);
  expect(button("Próximo").disabled).toBe(true);
  fireEvent.change(screen.getByLabelText("Nome"), { target: { value: " Inscrição " } });
  fireEvent.change(screen.getByLabelText("Descrição"), { target: { value: "Avisa" } });
  fireEvent.click(button("Próximo"));

  expect(radio("Estágio alterado").getAttribute("aria-checked")).toBe("true");
  radio("Estágio alterado").focus();
  fireEvent.keyDown(radio("Estágio alterado"), { key: "ArrowDown" });
  expect(radio("Tag adicionada").getAttribute("aria-checked")).toBe("true");
  expect(document.activeElement).toBe(radio("Tag adicionada"));
  fireEvent.click(button("Próximo"));

  fireEvent.click(screen.getByRole("switch", { name: "Continuar mesmo se o consultor responder", hidden: true }));
  expect(screen.getByText("Continua se o consultor responder").nextSibling?.textContent).toBe("Sim");
  fireEvent.click(button("Voltar"));
  expect(radio("Tag adicionada").getAttribute("aria-checked")).toBe("true");
  fireEvent.click(button("Próximo"));
  fireEvent.click(button("Criar e abrir o fluxo"));

  await waitFor(() => expect(h.push).toHaveBeenCalledWith("/automations/7"));
  expect(h.create).toHaveBeenCalledTimes(1);
  expect(h.create.mock.calls[0]![0]).toEqual({
    name: "Inscrição",
    description: "Avisa",
    triggerType: "tag_added",
    triggerConfig: {},
    active: false,
    allowManualRun: false,
    keepRunningOnAgentReply: true,
  });
  expect(onOpenChange).toHaveBeenCalledWith(false);
});
