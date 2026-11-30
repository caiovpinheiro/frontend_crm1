/** @vitest-environment jsdom */
/**
 * Passo "Transferir para agente IA": "O que muda de responsável" (padrão =
 * comportamento de antes) e "Responder agora a última mensagem do cliente"
 * (padrão desligado).
 */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { STEP_FIELDS } from "../editor-fields";
import { NodeConfigEditor } from "../inline-editor";
import { defaultStepConfig } from "@/lib/automation-workflow";

// Só os campos sem busca de dados (o seletor de agente consulta a API).
const fields = STEP_FIELDS.transfer_to_ai_agent.filter((f) => f.kind !== "source");

afterEach(cleanup);

describe("transfer_to_ai_agent — campos", () => {
  it("novo passo nasce sem mudança: responsável conforme antes e sem responder agora", () => {
    expect(defaultStepConfig("transfer_to_ai_agent")).toEqual(
      expect.objectContaining({ target: "deal", ownership: "", replyNow: false }),
    );
  });

  it("oferece só a conversa e o padrão", () => {
    const ownership = fields.find((f) => "key" in f && f.key === "ownership");
    expect(ownership).toEqual(
      expect.objectContaining({
        kind: "select",
        label: "O que muda de responsável",
        options: [
          { value: "", label: "Seguir o 'Aplicar em' (padrão)" },
          { value: "conversation_only", label: "Só a conversa" },
        ],
      }),
    );
  });

  it("caixa de responder agora grava true/false", () => {
    const onChange = vi.fn();
    const { rerender } = render(
      <NodeConfigEditor stepType="transfer_to_ai_agent" config={{ agentUserId: "ai-1" }} steps={[]} fields={fields} onChange={onChange} />,
    );
    const box = screen.getByRole("checkbox", { name: "Responder agora a última mensagem do cliente" }) as HTMLInputElement;
    expect(box.checked).toBe(false);
    fireEvent.click(box);
    expect(onChange).toHaveBeenLastCalledWith({ agentUserId: "ai-1", replyNow: true });

    rerender(
      <NodeConfigEditor stepType="transfer_to_ai_agent" config={{ agentUserId: "ai-1", replyNow: true }} steps={[]} fields={fields} onChange={onChange} />,
    );
    const on = screen.getByRole("checkbox", { name: "Responder agora a última mensagem do cliente" }) as HTMLInputElement;
    expect(on.checked).toBe(true);
    fireEvent.click(on);
    expect(onChange).toHaveBeenLastCalledWith({ agentUserId: "ai-1", replyNow: false });
  });
});
