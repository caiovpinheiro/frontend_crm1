/** @vitest-environment jsdom */
/**
 * Previsão de espera: validações locais, prévia ao vivo e o comportamento
 * "opcional": nada é gravado sozinho, apagar um campo remove a chave.
 */
import * as React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  WAIT_DEFAULTS,
  WaitEstimateCard,
  previewWaitMessage,
  validateWaitEstimate,
  type WaitEstimateValue,
} from "../wait-estimate-card";

afterEach(cleanup);

const ctx = { businessHoursEnabled: true, tabulations: [{ id: "t1", name: "Sem retorno" }], destinationType: "department" };
const codes = (w: WaitEstimateValue | undefined, c = ctx) => validateWaitEstimate(w, c).map((i) => i.code);
const blocks = (w: WaitEstimateValue | undefined, c = ctx) => validateWaitEstimate(w, c).filter((i) => i.level === "block").map((i) => i.code);

describe("validateWaitEstimate", () => {
  it("ausente ou desligada: nada a validar, mesmo com valores soltos", () => {
    expect(validateWaitEstimate(undefined, ctx)).toEqual([]);
    expect(validateWaitEstimate({}, ctx)).toEqual([]);
    expect(validateWaitEstimate({ mode: "off", minMinutes: 100, maxMinutes: 1 }, ctx)).toEqual([]);
  });

  it("ligada só com o modo: sem bloqueio (os padrões valem)", () => {
    expect(blocks({ mode: "always" })).toEqual([]);
    expect(blocks({ mode: "above_threshold" })).toEqual([]);
  });

  it("bloqueia mínimo >= máximo", () => {
    expect(blocks({ mode: "always", minMinutes: 30, maxMinutes: 30 })).toContain("minmax");
    expect(blocks({ mode: "always", minMinutes: 31, maxMinutes: 30 })).toContain("minmax");
    expect(blocks({ mode: "always", minMinutes: 29, maxMinutes: 30 })).not.toContain("minmax");
  });

  it("bloqueia limite fora de [mín, máx] só no modo 'acima do limite'", () => {
    expect(blocks({ mode: "above_threshold", thresholdMinutes: 1 })).toContain("limite");
    expect(blocks({ mode: "above_threshold", thresholdMinutes: 121 })).toContain("limite");
    expect(blocks({ mode: "above_threshold", thresholdMinutes: 2 })).not.toContain("limite");
    expect(blocks({ mode: "above_threshold", thresholdMinutes: 120 })).not.toContain("limite");
    expect(blocks({ mode: "always", thresholdMinutes: 500 })).not.toContain("limite");
  });

  it("bloqueia janela fora de 15 a 240 e amostras fora de 3 a 50", () => {
    for (const [v, bad] of [[14, true], [15, false], [240, false], [241, true]] as const) {
      expect(blocks({ mode: "always", windowMinutes: v }).includes("janela")).toBe(bad);
    }
    for (const [v, bad] of [[2, true], [3, false], [50, false], [51, true]] as const) {
      expect(blocks({ mode: "always", minSamples: v }).includes("amostras")).toBe(bad);
    }
  });

  it("bloqueia rótulos com mais de 20 caracteres ou iguais (ignora maiúsculas e usa o padrão quando vazio)", () => {
    expect(blocks({ mode: "always", waitLabel: "x".repeat(21) })).toContain("rotulo_aguardar");
    expect(blocks({ mode: "always", laterLabel: "x".repeat(20) })).not.toContain("rotulo_depois");
    expect(blocks({ mode: "always", waitLabel: "Sim", laterLabel: "sim" })).toContain("rotulo_igual");
    expect(blocks({ mode: "always", waitLabel: WAIT_DEFAULTS.laterLabel })).toContain("rotulo_igual");
  });

  it("o modelo com o tempo precisa de {faixa} ou {minutos}; vazio vale o padrão", () => {
    expect(blocks({ mode: "always", busyMessage: "Aguarde um pouco." })).toContain("modelo");
    expect(blocks({ mode: "always", busyMessage: "Cerca de {minutos} min." })).not.toContain("modelo");
    expect(blocks({ mode: "always", busyMessage: "Em {faixa}." })).not.toContain("modelo");
    expect(blocks({ mode: "always", busyMessage: "" })).not.toContain("modelo");
    expect(blocks({ mode: "always", unknownMessage: "Sem minutos aqui." })).not.toContain("modelo");
  });

  it("encerrar exige tabulação existente", () => {
    expect(blocks({ mode: "always", laterAction: "close" })).toContain("tabulacao");
    expect(blocks({ mode: "always", laterAction: "close", laterTabulationId: "x" })).toContain("tabulacao_inexistente");
    expect(blocks({ mode: "always", laterAction: "close", laterTabulationId: "t1" })).toEqual([]);
    expect(blocks({ mode: "always", laterAction: "callback_task" })).toEqual([]);
  });

  it("avisa (sem bloquear): destino de IA/automação e horário de atendimento desligado", () => {
    const w: WaitEstimateValue = { mode: "always" };
    expect(codes(w, { ...ctx, destinationType: "ai_agent" })).toContain("destino");
    expect(codes(w, { ...ctx, destinationType: "automation" })).toContain("destino");
    expect(codes(w, ctx)).not.toContain("destino");
    expect(codes(w, { ...ctx, businessHoursEnabled: false })).toContain("horario");
    expect(blocks(w, { ...ctx, destinationType: "ai_agent", businessHoursEnabled: false })).toEqual([]);
  });
});

describe("previewWaitMessage", () => {
  it("usa o texto padrão quando vazio e troca as variáveis pelo exemplo", () => {
    expect(previewWaitMessage(undefined, "busy")).toBe(
      "Nosso volume de atendimento está alto. A previsão é que você seja atendido em entre 20 e 30 min. Você quer aguardar ou prefere nos chamar depois?",
    );
    expect(previewWaitMessage("Cerca de {minutos} min, posição {posicao_fila}.", "busy")).toBe("Cerca de 20 min, posição 4.");
  });

  it("sem estimativa não mostra minutos; variável sem valor some", () => {
    const text = previewWaitMessage(undefined, "unknown");
    expect(text).not.toMatch(/\d/);
    expect(previewWaitMessage("Em {faixa}. Posição {posicao_fila}.", "unknown")).toBe("Em. Posição 4.");
  });

  it("fora do horário: vazio explica o padrão; com texto usa o retorno de exemplo", () => {
    expect(previewWaitMessage("", "closed")).toContain("aviso de horário de sempre");
    expect(previewWaitMessage("Voltamos {horario_retorno}.", "closed")).toBe("Voltamos na segunda-feira, 13/10, às 08:00.");
  });
});

function Harness({ initial, destinationType = "department", businessHoursEnabled = true }: { initial?: WaitEstimateValue; destinationType?: string; businessHoursEnabled?: boolean }) {
  const [value, setValue] = React.useState<WaitEstimateValue | undefined>(initial);
  const spy = React.useRef(vi.fn());
  return (
    <>
      <WaitEstimateCard
        value={value}
        destinationType={destinationType}
        businessHoursEnabled={businessHoursEnabled}
        tabulations={[{ id: "t1", name: "Sem retorno" }]}
        onChange={(key, v) => {
          spy.current(key, v);
          setValue((cur) => {
            const next = { ...(cur ?? {}), [key]: v } as Record<string, unknown>;
            if (v === undefined) delete next[key];
            return next as WaitEstimateValue;
          });
        }}
      />
      <pre data-testid="value">{JSON.stringify(value ?? null)}</pre>
    </>
  );
}
const current = () => JSON.parse(screen.getByTestId("value").textContent ?? "null");

describe("WaitEstimateCard", () => {
  it("desligada por padrão: só o seletor aparece e nada é gravado", () => {
    render(<Harness />);
    expect(screen.getByRole("tab", { name: "Desligada" }).getAttribute("aria-selected")).toBe("true");
    expect(screen.queryByLabelText("Mensagem com o tempo")).toBeNull();
    expect(current()).toBeNull();
  });

  it("ligar mostra os campos; voltar para Desligada remove só o modo", () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole("tab", { name: "Acima do limite" }));
    expect(current()).toEqual({ mode: "above_threshold" });
    expect(screen.getByLabelText("Avisar acima de (min)")).toBeTruthy();
    fireEvent.click(screen.getByRole("tab", { name: "Sempre" }));
    expect(screen.queryByLabelText("Avisar acima de (min)")).toBeNull();
    fireEvent.click(screen.getByRole("tab", { name: "Desligada" }));
    expect(current()).toEqual({});
  });

  it("campo numérico vazio remove a chave (vale o padrão)", () => {
    render(<Harness initial={{ mode: "always", windowMinutes: 90 }} />);
    const input = screen.getByLabelText("Janela do ritmo recente (min)") as HTMLInputElement;
    expect(input.value).toBe("90");
    fireEvent.change(input, { target: { value: "" } });
    expect(current()).toEqual({ mode: "always" });
    fireEvent.change(input, { target: { value: "120" } });
    expect(current().windowMinutes).toBe(120);
  });

  it("prévia ao vivo acompanha o modelo; chip insere a variável", () => {
    render(<Harness initial={{ mode: "always", busyMessage: "Espera de {minutos} min." }} />);
    expect(screen.getByTestId("wait-busy-preview").textContent).toContain("Espera de 20 min.");
    const area = screen.getByLabelText("Mensagem com o tempo") as HTMLTextAreaElement;
    fireEvent.change(area, { target: { value: "Previsão: " } });
    area.setSelectionRange(area.value.length, area.value.length);
    fireEvent.click(screen.getByRole("button", { name: "{faixa}" }));
    expect(current().busyMessage).toBe("Previsão: {faixa}");
    expect(screen.getByTestId("wait-busy-preview").textContent).toContain("Previsão: entre 20 e 30 min");
  });

  it("mostra o bloqueio do modelo sem {faixa}/{minutos} e some ao corrigir", () => {
    render(<Harness initial={{ mode: "always", busyMessage: "Aguarde." }} />);
    expect(screen.getByText(/precisa ter \{faixa\} ou \{minutos\}/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Mensagem com o tempo"), { target: { value: "Em {faixa}." } });
    expect(screen.queryByText(/precisa ter \{faixa\} ou \{minutos\}/)).toBeNull();
  });

  it("rótulos: contador de caracteres e aviso de iguais", () => {
    render(<Harness initial={{ mode: "always", waitLabel: "Sim", laterLabel: "sim" }} />);
    expect(screen.getByText(/Os dois botões precisam ter textos diferentes/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Botão de chamar depois"), { target: { value: "Depois" } });
    expect(screen.queryByText(/Os dois botões precisam/)).toBeNull();
  });

  it("encerrar mostra o seletor de tabulação e bloqueia sem escolha; trocar a ação limpa a tabulação", () => {
    render(<Harness initial={{ mode: "always" }} />);
    expect(screen.queryByLabelText("Tabulação ao encerrar")).toBeNull();
    fireEvent.change(screen.getByLabelText("Quando o cliente escolhe “chamar depois”"), { target: { value: "close" } });
    expect(screen.getByText(/escolha uma tabulação/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Tabulação ao encerrar"), { target: { value: "t1" } });
    expect(current()).toMatchObject({ laterAction: "close", laterTabulationId: "t1" });
    expect(screen.queryByText(/escolha uma tabulação/)).toBeNull();
    fireEvent.change(screen.getByLabelText("Quando o cliente escolhe “chamar depois”"), { target: { value: "keep_queue" } });
    expect(current().laterTabulationId).toBeUndefined();
    expect(current().laterAction).toBeUndefined();
  });

  it("avisos de destino de IA e de horário desligado aparecem sem bloquear", () => {
    render(<Harness initial={{ mode: "always" }} destinationType="ai_agent" businessHoursEnabled={false} />);
    expect(screen.getByText(/agente de IA ou automação/)).toBeTruthy();
    expect(screen.getByText(/horário de atendimento está desligado/)).toBeTruthy();
  });
});
