/** @vitest-environment jsdom */
/**
 * Publicação barrada (E0.2): achado crítico não tem contorno; flexibilizável
 * só passa por quebra de vidro com motivo e validade; quebra de vidro vigente
 * publica direto; erros aparecem no diálogo, sem sumir calados.
 */
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

// O <dialog> nativo não abre no jsdom (sem showModal): o conteúdo fica fora da
// árvore de acessibilidade, por isso as consultas por papel usam `hidden: true`.

import { PublishBlockedDialog, looksLikePersonalData, publishErrorText, type BreakGlassInput, type BreakGlassState } from "../config-validation";
import type { ValidationFinding } from "../config-validation-target";

const flexible: ValidationFinding = { code: "destino_desligado", severity: "bloqueia", agentId: "ag", path: "handoff.defaultDestination", message: "Destino desligado." };
const critical: ValidationFinding = { code: "referencia_outra_organizacao", severity: "bloqueia", agentId: "ag", path: "handoff.defaultDestination.id", message: "Outra organização." };

function renderDialog(over: { findings?: ValidationFinding[]; critical?: ValidationFinding[]; breakGlass?: BreakGlassState; onBreakGlassPublish?: (i: BreakGlassInput | null) => Promise<void> } = {}) {
  const onBreakGlassPublish = over.onBreakGlassPublish ?? vi.fn(async () => undefined);
  const onCancel = vi.fn();
  render(
    <PublishBlockedDialog
      findings={over.findings ?? [flexible]}
      critical={over.critical ?? []}
      breakGlass={over.breakGlass ?? { allowed: true, active: false }}
      config={{}}
      publishing={false}
      onCancel={onCancel}
      onBreakGlassPublish={onBreakGlassPublish}
      onGoTo={vi.fn()}
    />,
  );
  return { onBreakGlassPublish, onCancel };
}

afterEach(() => cleanup());

describe("PublishBlockedDialog", () => {
  it("com achado crítico não oferece contorno nenhum", () => {
    renderDialog({ findings: [critical, flexible], critical: [critical], breakGlass: { allowed: false } });
    expect(screen.queryByText(/quebra de vidro/i, { selector: "button" })).toBeNull();
    expect(screen.queryByText(/mesmo assim/i)).toBeNull();
    expect(screen.getByText(/não pode ser contornado/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Corrigir", hidden: true })).toBeTruthy();
  });

  it("servidor sem `breakGlass.allowed` (antigo ou recusa) também não oferece contorno", () => {
    renderDialog({ breakGlass: { allowed: false } });
    expect(screen.queryByRole("button", { name: /quebra de vidro/i, hidden: true })).toBeNull();
  });

  it("flexibilizável: pede categoria, complemento sem dado pessoal e validade antes de publicar", async () => {
    const { onBreakGlassPublish } = renderDialog();
    fireEvent.click(screen.getByRole("button", { name: /Publicar por quebra de vidro/, hidden: true }));
    const submit = screen.getByRole("button", { name: /Abrir quebra de vidro e publicar/, hidden: true }) as HTMLButtonElement;
    expect(submit.disabled).toBe(true);

    // "Outro" exige descrever.
    fireEvent.click(screen.getByRole("radio", { name: /Outro motivo/, hidden: true }));
    fireEvent.change(screen.getByLabelText(/Descreva o motivo/), { target: { value: "curto" } });
    expect(submit.disabled).toBe(true);

    // Dado pessoal no complemento bloqueia e avisa.
    fireEvent.click(screen.getByRole("radio", { name: /Destino apagado/, hidden: true }));
    fireEvent.change(screen.getByLabelText(/Complemento/), { target: { value: "cliente 11 98765-4321 sem resposta" } });
    expect(submit.disabled).toBe(true);
    expect(screen.getByText(/Não escreva telefone, e-mail ou CPF/)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Complemento/), { target: { value: "  fila   parada desde 9h  " } });
    fireEvent.click(screen.getByRole("tab", { name: "60 min", hidden: true }));
    expect(submit.disabled).toBe(false);
    fireEvent.click(submit);
    await waitFor(() => expect(onBreakGlassPublish).toHaveBeenCalledWith({ category: "destino_removido", note: "fila parada desde 9h", minutes: 60 }));
  });

  it("quebra de vidro vigente publica direto, sem pedir motivo de novo", async () => {
    const { onBreakGlassPublish } = renderDialog({ breakGlass: { allowed: true, active: true, expiresAt: "2026-11-30T15:30:00Z" } });
    fireEvent.click(screen.getByRole("button", { name: /quebra de vidro aberta/, hidden: true }));
    await waitFor(() => expect(onBreakGlassPublish).toHaveBeenCalledWith(null));
  });

  it("erro da publicação aparece no diálogo", async () => {
    renderDialog({ onBreakGlassPublish: vi.fn(async () => { throw new Error("Sem permissão de quebra de vidro."); }) });
    fireEvent.click(screen.getByRole("button", { name: /Publicar por quebra de vidro/, hidden: true }));
    fireEvent.click(screen.getByRole("radio", { name: /falso|não existe/i, hidden: true }));
    fireEvent.click(screen.getByRole("button", { name: /Abrir quebra de vidro e publicar/, hidden: true }));
    expect(await screen.findByText("Sem permissão de quebra de vidro.")).toBeTruthy();
  });
});

describe("looksLikePersonalData", () => {
  it("pega e-mail, telefone e CPF; não pega texto comum", () => {
    for (const t of ["a@b.com.br", "11 98765-4321", "123.456.789-09"]) expect(looksLikePersonalData(t), t).toBe(true);
    for (const t of ["versão 12, destino 3", "vence às 14:30 de 30/11"]) expect(looksLikePersonalData(t), t).toBe(false);
  });
});

describe("publishErrorText", () => {
  it("tem texto próprio para cada recusa do servidor", () => {
    expect(publishErrorText({ code: "VALIDATION_UNAVAILABLE" }).description).toMatch(/nada foi publicado/);
    expect(publishErrorText({ code: "DRAFT_CHANGED" }).title).toBe("O rascunho mudou");
    expect(publishErrorText({ code: "BREAK_GLASS_FORBIDDEN" }).description).toMatch(/permissão de quebra de vidro/);
    expect(publishErrorText({ code: "BREAK_GLASS_REQUIRED" }).description).toMatch(/Abra outra/);
  });

  it("erro desconhecido mostra a mensagem do servidor", () => {
    expect(publishErrorText(new Error("Agente não encontrado."))).toEqual({ title: "Não foi publicado", description: "Agente não encontrado." });
  });
});
