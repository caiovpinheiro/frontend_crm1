/** @vitest-environment jsdom */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ d4: true, mutate: vi.fn() }));
vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => h.d4 }));
vi.mock("@/features/pipeline-v2/hooks/use-deal-mutations", () => ({ useTeamUsers: () => ({ data: [] }) }));
vi.mock("@/features/conversations-settings/hooks/use-departments", () => ({ useDepartments: () => ({ data: [] }) }));
vi.mock("@/features/directory-v2/hooks", () => ({
  useCompanies: () => ({}),
  useContacts: () => ({}),
  useContact: () => ({}),
  useCreateActivity: () => ({ mutate: h.mutate }),
}));

import { TaskDialog } from "@/features/inbox-v2/extras/task-dialog";

function open(d4: boolean) {
  h.d4 = d4;
  render(<TaskDialog open onClose={() => {}} contactId="c1" contactName="Ana" deals={[]} presetKind="reuniao" />);
}
const field = (id: string) => document.getElementById(id) as HTMLInputElement;

beforeEach(() => {
  h.mutate.mockReset();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 11, 29, 10, 0));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("Nova tarefa (D4)", () => {
  it("Duração e Local ficam à vista, desligados, com o selo e o motivo", () => {
    open(true);
    expect(field("ac-dur").disabled).toBe(true);
    expect(field("ac-loc").disabled).toBe(true);
    expect(screen.getAllByText("Dado pendente")).toHaveLength(2);
    expect(document.querySelectorAll('[title^="Dado pendente: o local"]').length).toBeGreaterThan(0);
  });

  it("o rótulo do título é o do protótipo, sem asterisco, e o campo segue obrigatório", () => {
    open(true);
    expect(document.querySelector('label[for="ac-title"]')!.textContent).toBe("O que precisa ser feito?");
    expect(field("ac-title").getAttribute("aria-required")).toBe("true");
    fireEvent.click(screen.getByText("Criar tarefa"));
    expect(h.mutate).not.toHaveBeenCalled();
    expect(screen.getByText("Descreva a tarefa para salvar.")).toBeTruthy();
  });

  it("ordem do protótipo: o quê, horário, contato, negócio e só depois o resto", () => {
    open(true);
    const ids = ["ac-title", "ac-time", "ac-deal", "ac-dur", "ac-loc", "ac-notes"].map(field);
    for (let i = 1; i < ids.length; i++) {
      expect(ids[i - 1].compareDocumentPosition(ids[i]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    }
  });

  it("o corpo enviado é o mesmo da clássica, sem duração nem local", () => {
    const bodies = [true, false].map((d4) => {
      open(d4);
      fireEvent.change(field("ac-title"), { target: { value: "Reunião com Ana" } });
      if (!d4) {
        expect(field("ac-loc").disabled).toBe(false);
        fireEvent.change(field("ac-loc"), { target: { value: "Sala 2" } });
      }
      fireEvent.click(screen.getByText(d4 ? "Criar tarefa" : "Salvar"));
      const body = h.mutate.mock.calls.at(-1)![0];
      cleanup();
      return body;
    });
    expect(h.mutate).toHaveBeenCalledTimes(2);
    expect(bodies[0]).toEqual(bodies[1]);
    expect(Object.keys(bodies[0])).not.toContain("location");
    expect(Object.keys(bodies[0])).not.toContain("durationMin");
  });
});
