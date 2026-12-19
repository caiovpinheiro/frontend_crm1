/** @vitest-environment jsdom */
/** Registro da janela de cima: reage ao abrir, empilhar e fechar. Só a D4 registra. */
import { act, cleanup, render, screen } from "@testing-library/react";
import * as React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ d4: true }));
vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => h.d4 }));

import { Dialog, DialogContent, DialogTitle } from "./dialog";
import { getTopDialogNode, registerTopDialog, subscribeTopDialog, useTopDialogNode } from "./top-dialog";

beforeEach(() => {
  h.d4 = true;
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
});
afterEach(() => cleanup());

const tick = () => act(async () => { await new Promise((r) => setTimeout(r, 40)); });

function Probe() {
  const top = useTopDialogNode();
  return <output data-testid="top">{top ? top.getAttribute("data-name") : "nenhuma"}</output>;
}
const Win = ({ name, open = true }: { name: string; open?: boolean }) => (
  <Dialog open={open}><DialogContent data-name={name}><DialogTitle>{name}</DialogTitle></DialogContent></Dialog>
);

describe("registro da janela de cima", () => {
  it("módulo: empilha, avisa quem assina e volta para a anterior", () => {
    const a = document.createElement("dialog");
    const b = document.createElement("dialog");
    const seen: Array<HTMLDialogElement | null> = [];
    const off = subscribeTopDialog(() => seen.push(getTopDialogNode()));
    const ua = registerTopDialog(a);
    const ub = registerTopDialog(b);
    expect(getTopDialogNode()).toBe(b);
    ua(); // fechar a de baixo não muda a de cima
    expect(getTopDialogNode()).toBe(b);
    ub();
    expect(getTopDialogNode()).toBeNull();
    off();
    expect(seen).toEqual([a, b, null]);
  });

  it("hook: acompanha abrir, empilhar e fechar janelas da D4", async () => {
    const App = ({ one, two }: { one: boolean; two: boolean }) => (
      <><Probe />{one ? <Win name="um" /> : null}{two ? <Win name="dois" /> : null}</>
    );
    const { rerender } = render(<App one={false} two={false} />);
    expect(screen.getByTestId("top").textContent).toBe("nenhuma");
    rerender(<App one two={false} />);
    await tick();
    expect(screen.getByTestId("top").textContent).toBe("um");
    rerender(<App one two />);
    await tick();
    expect(screen.getByTestId("top").textContent).toBe("dois");
    rerender(<App one two={false} />);
    await tick();
    expect(screen.getByTestId("top").textContent).toBe("um");
    rerender(<App one={false} two={false} />);
    await tick();
    expect(screen.getByTestId("top").textContent).toBe("nenhuma");
  });

  it("clássica: a janela não entra no registro", async () => {
    h.d4 = false;
    render(<><Probe /><Win name="um" /></>);
    await tick();
    expect(screen.getByTestId("top").textContent).toBe("nenhuma");
  });
});
