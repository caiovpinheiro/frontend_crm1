/** @vitest-environment jsdom */
import * as React from "react";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import { AgentFormContext } from "../form-context";
import { addSlots, WeekHoursD4, type WeekSlot } from "../week-hours-d4";

afterEach(cleanup);

let last: WeekSlot[] = [];
function Harness({ initial }: { initial: WeekSlot[] }) {
  const [slots, setSlots] = React.useState(initial);
  return (
    <AgentFormContext.Provider value={true}>
      <WeekHoursD4
        slots={slots}
        onChange={(next) => {
          last = next;
          setSlots(next);
        }}
      />
    </AgentFormContext.Provider>
  );
}

describe("WeekHoursD4", () => {
  it("ligar um dia cria o expediente na posição dele", () => {
    render(<Harness initial={[{ day: 1, start: "08:00", end: "18:00" }, { day: 3, start: "09:00", end: "12:00" }]} />);
    fireEvent.click(screen.getByRole("switch", { name: "Atende terça" }));
    expect(last).toEqual([
      { day: 1, start: "08:00", end: "18:00" },
      { day: 2, start: "08:00", end: "18:00" },
      { day: 3, start: "09:00", end: "12:00" },
    ]);
  });

  it("desligar e ligar devolve os horários do dia", () => {
    const monday = [{ day: 1, start: "07:30", end: "12:00" }, { day: 1, start: "13:00", end: "17:00" }];
    render(<Harness initial={monday} />);
    fireEvent.click(screen.getByRole("switch", { name: "Atende segunda" }));
    expect(last).toEqual([]);
    fireEvent.click(screen.getByRole("switch", { name: "Atende segunda" }));
    expect(last).toEqual(monday);
  });

  it("adiciona e remove um intervalo sem mexer nos outros dias", () => {
    render(<Harness initial={[{ day: 1, start: "08:00", end: "12:00" }, { day: 2, start: "08:00", end: "18:00" }]} />);
    fireEvent.click(screen.getByRole("button", { name: "Adicionar intervalo em segunda" }));
    expect(last).toEqual([
      { day: 1, start: "08:00", end: "12:00" },
      { day: 1, start: "13:00", end: "18:00" },
      { day: 2, start: "08:00", end: "18:00" },
    ]);
    fireEvent.change(screen.getByLabelText("Seg, intervalo 2: até"), { target: { value: "19:00" } });
    expect(last[1]).toEqual({ day: 1, start: "13:00", end: "19:00" });
    fireEvent.click(screen.getByRole("button", { name: "Remover o intervalo 2 de segunda" }));
    expect(last).toHaveLength(2);
  });

  it("addSlots respeita listas fora de ordem", () => {
    expect(addSlots([{ day: 5 }], 0, [{ day: 0 }])).toEqual([{ day: 0 }, { day: 5 }]);
  });
});
