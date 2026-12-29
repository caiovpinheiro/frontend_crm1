/** @vitest-environment jsdom */
/**
 * Dono por destino: o campo é opcional e só entra na configuração quando a
 * pessoa escolhe. "Como hoje (padrão)" remove a chave; trocar o tipo ou o
 * destino descarta a escolha; editar a mensagem preserva tudo.
 */
import * as React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  DestinationOwnershipField,
  OWNERSHIP_OPTIONS,
  destinationHasOwnership,
  nextDestination,
  type DestinationValue,
} from "../destination-ownership";
import { AgentFormContext } from "../form-context";

afterEach(cleanup);

const dest: DestinationValue = { type: "department", id: "d1", message: "Já te passo" };

describe("nextDestination", () => {
  it("ausente: nenhuma operação grava o campo sozinha", () => {
    expect(nextDestination(dest, { kind: "message", message: "Oi" })).not.toHaveProperty("ownership");
    expect(nextDestination(dest, { kind: "id", id: "d2" })).not.toHaveProperty("ownership");
    expect(nextDestination(dest, { kind: "type", type: "user" })).not.toHaveProperty("ownership");
    expect(nextDestination(undefined, { kind: "type", type: "user" })).toEqual({ type: "user" });
    expect(Object.keys(nextDestination(dest, { kind: "ownership", ownership: undefined }))).not.toContain("ownership");
  });

  it.each(OWNERSHIP_OPTIONS.map((o) => o.value))("grava %s", (value) => {
    expect(nextDestination(dest, { kind: "ownership", ownership: value })).toEqual({ ...dest, ownership: value });
  });

  it("voltar ao padrão remove a chave (não grava null nem string)", () => {
    const withOwner = { ...dest, ownership: "take_over" as const };
    const out = nextDestination(withOwner, { kind: "ownership", ownership: undefined });
    expect(out).toEqual(dest);
    expect("ownership" in out).toBe(false);
  });

  it("valor desconhecido nunca é gravado", () => {
    expect("ownership" in nextDestination(dest, { kind: "ownership", ownership: "qualquer" })).toBe(false);
  });

  it("editar a mensagem preserva a escolha e o destino", () => {
    const withOwner = { ...dest, ownership: "take_over_unless_human" as const };
    expect(nextDestination(withOwner, { kind: "message", message: "Nova" })).toEqual({ ...withOwner, message: "Nova" });
    expect(nextDestination(withOwner, { kind: "message", message: "" })).toMatchObject({ ownership: "take_over_unless_human", id: "d1" });
  });

  it("trocar o destino ou o tipo descarta a escolha (nunca herda)", () => {
    const withOwner = { ...dest, ownership: "take_over" as const };
    const sameKind = nextDestination(withOwner, { kind: "id", id: "d2" });
    expect(sameKind).toEqual({ type: "department", id: "d2", message: "Já te passo" });
    expect("ownership" in sameKind).toBe(false);
    expect(nextDestination(withOwner, { kind: "type", type: "ai_agent" })).toEqual({ type: "ai_agent" });
  });

  it("preserva campos desconhecidos do destino ao editar", () => {
    const v = { ...dest, extra: 1, ownership: "conversation_only" as const };
    expect(nextDestination(v, { kind: "message", message: "x" })).toMatchObject({ extra: 1, ownership: "conversation_only" });
    expect(nextDestination(v, { kind: "ownership", ownership: "take_over" })).toMatchObject({ extra: 1, ownership: "take_over" });
  });
});

describe("destinationHasOwnership", () => {
  it("vale para quem recebe a conversa; automação não", () => {
    for (const t of ["department", "distribution_rule", "user", "ai_agent"]) expect(destinationHasOwnership(t)).toBe(true);
    expect(destinationHasOwnership("automation")).toBe(false);
    expect(destinationHasOwnership(undefined)).toBe(false);
  });
});

function Harness({ initial, onChange, scope = false }: { initial: DestinationValue; onChange: (v: DestinationValue) => void; scope?: boolean }) {
  const [v, setV] = React.useState(initial);
  return (
    <DestinationOwnershipField
      value={v}
      idPrefix="t"
      agentTransferScope={scope}
      onChange={(n) => {
        setV(n);
        onChange(n);
      }}
    />
  );
}

function pick(label: string) {
  const select = screen.getByRole("combobox", { name: /Quem fica como dono/ }) as HTMLSelectElement;
  const opt = screen.getAllByRole("option").find((o) => o.textContent === label) as HTMLOptionElement;
  fireEvent.change(select, { target: { value: opt.value } });
}

describe("DestinationOwnershipField", () => {
  it("sem escolha mostra 'Como hoje (padrão)' e não chama onChange", () => {
    const onChange = vi.fn();
    render(<Harness initial={dest} onChange={onChange} />);
    expect((screen.getByRole("combobox") as HTMLSelectElement).selectedOptions[0].textContent).toBe("Como hoje (padrão)");
    expect(onChange).not.toHaveBeenCalled();
  });

  it("é uma lista nativa (teclado e leitor de tela), com rótulo e os cinco rótulos", () => {
    render(<Harness initial={dest} onChange={vi.fn()} />);
    screen.getByRole("combobox", { name: /Quem fica como dono/ });
    const names = screen.getAllByRole("option").map((o) => o.textContent);
    expect(names).toEqual([
      "Como hoje (padrão)",
      "Seguir o departamento",
      "Só atender",
      "Assumir tudo",
      "Assumir só se não houver dono humano",
    ]);
  });

  it("escolher grava; voltar ao padrão remove", () => {
    const onChange = vi.fn();
    render(<Harness initial={dest} onChange={onChange} />);
    pick("Assumir tudo");
    expect(onChange).toHaveBeenLastCalledWith({ ...dest, ownership: "take_over" });
    expect(screen.getByText(/pode trocar um dono humano/)).toBeTruthy();
    pick("Como hoje (padrão)");
    const last = onChange.mock.calls.at(-1)![0] as DestinationValue;
    expect(last).toEqual(dest);
    expect("ownership" in last).toBe(false);
  });

  it("explica que a escolha do destino vence 'O que transferir' só quando o agente usa e o destino é departamento", () => {
    const { rerender } = render(<DestinationOwnershipField value={{ ...dest, ownership: "conversation_only" }} idPrefix="a" agentTransferScope onChange={vi.fn()} />);
    expect(screen.getByText(/vence “O que transferir”/)).toBeTruthy();
    rerender(<DestinationOwnershipField value={{ type: "user", id: "u1", ownership: "conversation_only" }} idPrefix="a" agentTransferScope onChange={vi.fn()} />);
    expect(screen.queryByText(/vence “O que transferir”/)).toBeNull();
    rerender(<DestinationOwnershipField value={{ ...dest, ownership: "conversation_only" }} idPrefix="a" onChange={vi.fn()} />);
    expect(screen.queryByText(/vence “O que transferir”/)).toBeNull();
  });

  it("na nova interface o padrão diz o que faz, conforme o destino, e não grava nada", () => {
    const onChange = vi.fn();
    const at = (value: DestinationValue) => (
      <AgentFormContext.Provider value={true}>
        <DestinationOwnershipField value={value} idPrefix="a" onChange={onChange} />
      </AgentFormContext.Provider>
    );
    const { rerender } = render(at(dest));
    const chosen = () => (screen.getByRole("combobox") as HTMLSelectElement).selectedOptions[0];
    expect(chosen().textContent).toBe("Usar a regra do agente (padrão)");
    expect(screen.getByText(/Vale o que está em “O que transferir”/)).toBeTruthy();
    rerender(at({ type: "user", id: "u1" }));
    expect(chosen().textContent).toBe("Só a conversa (padrão)");
    expect(chosen().value).toBe("__default__");
    expect(screen.queryByText(/Como hoje|o que já valia/)).toBeNull();
    expect(onChange).not.toHaveBeenCalled();
  });
});
