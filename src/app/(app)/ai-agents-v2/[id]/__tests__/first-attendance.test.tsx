/** @vitest-environment jsdom */
/**
 * Primeiro atendimento: ausente não grava nada; "Só atender" grava
 * `conversation_only`; voltar ao padrão remove a chave; o comparativo mostra.
 */
import * as React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AgentFormContext } from "../form-context";
import { FirstAttendanceField, nextFirstAttendance } from "../first-attendance";
import { setPath } from "../client-page";
import { buildPublishDiff } from "../publish-diff";

afterEach(cleanup);

function Harness({ initial, onPath }: { initial: Record<string, unknown>; onPath: (c: Record<string, unknown>) => void }) {
  const [cfg, setCfg] = React.useState(initial);
  const entry = cfg.entry as Record<string, unknown>;
  return (
    <FirstAttendanceField
      value={entry.firstAttendanceOwnership}
      onChange={(v) => {
        const next = setPath(cfg, "entry.firstAttendanceOwnership", v);
        setCfg(next);
        onPath(next);
      }}
    />
  );
}

const choose = (label: string) => {
  const select = screen.getByRole("combobox", { name: /Quem fica como dono/ });
  const opt = screen.getAllByRole("option").find((o) => o.textContent === label) as HTMLOptionElement;
  fireEvent.change(select, { target: { value: opt.value } });
};

describe("primeiro atendimento", () => {
  it("ausente: mostra 'Como hoje (padrão)' e não grava nada", () => {
    const onPath = vi.fn();
    render(<Harness initial={{ entry: { openingEnabled: true } }} onPath={onPath} />);
    expect((screen.getByRole("combobox") as HTMLSelectElement).selectedOptions[0].textContent).toBe("Como hoje (padrão)");
    expect(onPath).not.toHaveBeenCalled();
  });

  it("'Só atender' grava conversation_only; voltar ao padrão remove a chave", () => {
    const onPath = vi.fn();
    render(<Harness initial={{ entry: { openingEnabled: true } }} onPath={onPath} />);
    choose("Só atender");
    expect(onPath).toHaveBeenLastCalledWith({ entry: { openingEnabled: true, firstAttendanceOwnership: "conversation_only" } });
    choose("Como hoje (padrão)");
    const last = onPath.mock.calls.at(-1)![0] as { entry: Record<string, unknown> };
    expect(last).toEqual({ entry: { openingEnabled: true } });
    expect("firstAttendanceOwnership" in last.entry).toBe(false);
  });

  it("na nova interface o padrão diz o que faz, sem 'Como hoje' nem 'Como sempre'", () => {
    render(
      <AgentFormContext.Provider value={true}>
        <FirstAttendanceField value={undefined} onChange={vi.fn()} />
      </AgentFormContext.Provider>,
    );
    expect((screen.getByRole("combobox") as HTMLSelectElement).selectedOptions[0].textContent).toBe("Assumir só se não houver dono humano (padrão)");
    expect(screen.queryByText(/Como hoje|Como sempre/)).toBeNull();
  });

  it("take_unowned existente aparece como padrão e voltar ao padrão remove", () => {
    expect(nextFirstAttendance("__default__")).toBeUndefined();
    expect(nextFirstAttendance("conversation_only")).toBe("conversation_only");
    render(<FirstAttendanceField value="take_unowned" onChange={vi.fn()} />);
    expect((screen.getByRole("combobox") as HTMLSelectElement).value).toBe("__default__");
  });

  it("setPath com undefined remove a chave sem tocar nos vizinhos", () => {
    const out = setPath({ entry: { a: 1, firstAttendanceOwnership: "conversation_only" } }, "entry.firstAttendanceOwnership", undefined);
    expect(out).toEqual({ entry: { a: 1 } });
    expect("firstAttendanceOwnership" in (out.entry as object)).toBe(false);
  });

  it("comparativo mostra a mudança com o rótulo da tela", () => {
    const out = buildPublishDiff({ entry: { openingEnabled: true } }, { entry: { openingEnabled: true, firstAttendanceOwnership: "conversation_only" } }, {});
    expect(out[0].lines).toContainEqual({ label: "Primeiro atendimento", from: "(não definido)", to: "Só atender" });
    const back = buildPublishDiff({ entry: { firstAttendanceOwnership: "conversation_only" } }, { entry: {} }, {});
    expect(back[0].lines).toContainEqual({ label: "Primeiro atendimento", from: "Só atender", to: "(não definido)" });
    expect(buildPublishDiff({ entry: { a: 1 } }, { entry: { a: 1 } }, {})).toEqual([]);
  });
});
