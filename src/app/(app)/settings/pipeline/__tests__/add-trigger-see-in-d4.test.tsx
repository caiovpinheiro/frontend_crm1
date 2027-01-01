/** @vitest-environment jsdom */
/** Gatilho da etapa (D4): o que existe no fluxo aponta para Automações; o que não existe não aparece. */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.mock("@/hooks/use-user-role", () => ({ useUserRole: () => ({ role: "ADMIN", isSuperAdmin: false }) }));
vi.mock("@/hooks/use-my-permissions", () => ({ useMyPermissions: () => ({ data: { permissions: ["*"] } }) }));
vi.mock("@/features/automations-v2/hooks", () => ({ useAutomations: () => ({ data: { items: [] }, isLoading: false }) }));
vi.mock("@/components/automations/editor-data", () => ({
  useChannelOptions: () => ({ options: [] }),
  useFieldOptions: () => ({ options: [] }),
  useTagOptions: () => ({ options: [] }),
}));

import { AddTriggerDialogD4 } from "../add-trigger-dialog-d4";

beforeEach(() => {
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) { this.open = true; };
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) { this.open = false; };
  document.documentElement.classList.add("ui-d4");
});
afterEach(() => {
  cleanup();
  document.documentElement.classList.remove("ui-d4");
});

const base = { open: true, stageName: "Novo", currentStageId: "s1", stages: [{ id: "s1", name: "Novo" }], onClose: vi.fn(), onConfirm: vi.fn() };
const links = () => screen.getAllByRole("link", { name: "Automações", hidden: true });

it("as outras ações continuam desligadas e apontam para Automações", () => {
  render(<AddTriggerDialogD4 {...base} />);
  const msg = screen.getByRole("button", { name: /Enviar mensagem/, hidden: true });
  expect(msg.getAttribute("aria-disabled")).toBe("true");
  expect(msg.title).toContain("Veja em Automações");
  expect(document.body.innerHTML).not.toContain("Dado pendente");
  fireEvent.click(msg);
  expect(links()[0].getAttribute("href")).toBe("/automations");
  expect(links()[0].getAttribute("target")).toBe("_blank");
});

it("ao editar: espera e pausa ficam em Automações; o que o CRM não faz não aparece", () => {
  render(<AddTriggerDialogD4 {...base} initialAutomationId="a1" />);
  expect(screen.getByText("Depois de um tempo").closest("label")!.title).toContain("Veja em Automações");
  expect(screen.queryByText("No próximo horário de atendimento")).toBeNull();
  expect(screen.queryByText(/Aplicar aos negócios que já estão/)).toBeNull();
  expect(document.body.innerHTML).not.toContain("Dado pendente");
  expect(screen.getByText("Gatilho ligado").textContent).toBe("Gatilho ligado");
  expect(links()).toHaveLength(2);
});
