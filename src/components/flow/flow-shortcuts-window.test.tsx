/** @vitest-environment jsdom */
/** Com uma janela aberta por cima do fluxo, as teclas são da janela: nenhum passo é apagado, colado ou duplicado atrás dela. */
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { useState, type ReactNode } from "react";
import { ReactFlow, ReactFlowProvider, useEdgesState, useNodesState } from "@xyflow/react";

import { StepPickerModal } from "@/components/automations/step-picker-modal";
import { TemplateStepPickerD4 } from "@/components/automations/template-step-d4";
import { useFlowClipboard } from "@/components/automations/use-flow-clipboard";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import type { AutomationStep } from "@/lib/automation-workflow";

import { useDeleteSelected, useFlowKeys } from "./use-flow-keys";

const antigo = { onStepsChange: vi.fn(), removeSteps: vi.fn() };
const atual = { onCopy: vi.fn(), onPaste: vi.fn(() => true), onDelete: vi.fn() };
const STEPS = [{ id: "s1", type: "delay", config: {} }] as unknown as AutomationStep[];

/** Os dois tratadores de teclas do app, com um passo selecionado. */
function Fluxo({ children }: { children?: ReactNode }) {
  useFlowClipboard({ getSelectedStepIds: () => ["s1"], getSteps: () => STEPS, ...antigo });
  useFlowKeys(atual);
  return (
    <>
      <div tabIndex={0} data-testid="passo" />
      {children}
    </>
  );
}

const teclas = (alvo: Element) => {
  fireEvent.keyDown(alvo, { key: "c", ctrlKey: true });
  fireEvent.keyDown(alvo, { key: "v", ctrlKey: true });
  fireEvent.keyDown(alvo, { key: "d", ctrlKey: true });
  fireEvent.keyDown(alvo, { key: "Backspace" });
  fireEvent.keyDown(alvo, { key: "Delete" });
};
const nadaAgiu = () => {
  for (const f of [...Object.values(antigo), ...Object.values(atual)]) expect(f).not.toHaveBeenCalled();
};

beforeAll(() => {
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
    this.removeAttribute("open");
  };
});
beforeEach(() => vi.clearAllMocks());
afterEach(() => {
  cleanup();
  document.documentElement.classList.remove("ui-d4");
});

describe("teclas do fluxo com janela aberta", () => {
  it("sem janela, tudo segue funcionando no desenho", () => {
    render(<Fluxo />);
    teclas(screen.getByTestId("passo"));
    expect(antigo.onStepsChange).toHaveBeenCalledTimes(2);
    expect(antigo.removeSteps).toHaveBeenCalledTimes(2);
    expect(antigo.removeSteps).toHaveBeenCalledWith(["s1"]);
    // O tratador antigo segura a tecla que usou; o atual é provado sozinho abaixo.
  });

  it("editor atual: copia, cola e apaga; com Ctrl ou Shift não apaga; num campo não age", () => {
    const So = () => {
      useFlowKeys(atual);
      return (
        <>
          <div tabIndex={0} data-testid="passo" />
          <select aria-label="campo" />
        </>
      );
    };
    render(<So />);
    teclas(screen.getByLabelText("campo"));
    nadaAgiu();
    const passo = screen.getByTestId("passo");
    fireEvent.keyDown(passo, { key: "Backspace", ctrlKey: true });
    fireEvent.keyDown(passo, { key: "Delete", shiftKey: true });
    expect(atual.onDelete).not.toHaveBeenCalled();
    teclas(passo);
    expect(atual.onCopy).toHaveBeenCalledTimes(1);
    expect(atual.onPaste).toHaveBeenCalledTimes(1);
    expect(atual.onDelete).toHaveBeenCalledTimes(2);
  });

  it("Escolher template: foco na linha", () => {
    document.documentElement.classList.add("ui-d4");
    render(
      <Fluxo>
        <TemplateStepPickerD4
          value=""
          language="pt_BR"
          loading={false}
          options={[{ value: "boas_vindas", label: "boas_vindas" }]}
          detailsMap={new Map()}
          onChange={vi.fn()}
        />
      </Fluxo>,
    );
    fireEvent.click(screen.getByText("Selecione um template…"));
    teclas(screen.getByText("boas_vindas").closest("button, label, [role=option], [role=radio]")!);
    nadaAgiu();
  });

  it("Adicionar passo: foco no botão da lista e foco perdido na página", async () => {
    for (const d4 of [true, false]) {
      document.documentElement.classList.toggle("ui-d4", d4);
      const { unmount } = render(
        <Fluxo>
          <StepPickerModal open onClose={vi.fn()} onSelect={vi.fn()} />
        </Fluxo>,
      );
      // Na junção a janela passou a ser a peça comum (<dialog> aberto por showModal).
      const janela = () => document.querySelector<HTMLElement>('dialog[open], [role="dialog"]');
      await waitFor(() => expect(janela()).toBeTruthy());
      teclas(janela()!.querySelector("button")!);
      teclas(document.body);
      nadaAgiu();
      unmount();
    }
  });

  it("janela comum (registros, prévia, inspeção) e painel de simulação", async () => {
    render(
      <Fluxo>
        <Dialog open onOpenChange={vi.fn()}>
          <DialogContent>
            <DialogTitle>Registros</DialogTitle>
            <button type="button">Linha</button>
          </DialogContent>
        </Dialog>
      </Fluxo>,
    );
    teclas(screen.getByText("Linha"));
    await waitFor(() => expect(document.querySelector("dialog[open]")).toBeTruthy());
    teclas(document.body);
    nadaAgiu();
    cleanup();
    render(
      <Fluxo>
        <section role="dialog" aria-modal={false}>
          <button type="button">Responder</button>
        </section>
      </Fluxo>,
    );
    teclas(screen.getByText("Responder"));
    nadaAgiu();
    // Painel ao lado, sem travar a tela: no desenho as teclas continuam valendo.
    fireEvent.keyDown(screen.getByTestId("passo"), { key: "Delete" });
    expect(antigo.removeSteps).toHaveBeenCalledTimes(1);
  });

  it("no desenho de verdade: Delete apaga só o selecionado; com a janela aberta, nada", async () => {
    vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
    const Desenho = () => {
      const [nodes, , onNodesChange] = useNodesState([
        { id: "a", position: { x: 0, y: 0 }, data: {}, selected: true },
        { id: "b", position: { x: 0, y: 90 }, data: {} },
      ]);
      const [edges, , onEdgesChange] = useEdgesState([{ id: "a-b", source: "a", target: "b" }]);
      const [open, setOpen] = useState(true);
      useFlowKeys({ onCopy: vi.fn(), onPaste: () => false, onDelete: useDeleteSelected() });
      return (
        <>
          <output>{[...nodes, ...edges].map((x) => x.id).join(" ")}</output>
          <button type="button" onClick={() => setOpen(false)}>fechar</button>
          <ReactFlow nodes={nodes} edges={edges} onNodesChange={onNodesChange} onEdgesChange={onEdgesChange} deleteKeyCode={null} />
          {open ? <div role="dialog" aria-modal="true" /> : null}
        </>
      );
    };
    render(<ReactFlowProvider><Desenho /></ReactFlowProvider>);
    const ids = () => document.querySelector("output")!.textContent;
    fireEvent.keyDown(document.body, { key: "Delete" });
    await new Promise((r) => setTimeout(r, 30));
    expect(ids()).toBe("a b a-b");
    fireEvent.click(screen.getByText("fechar"));
    fireEvent.keyDown(document.body, { key: "Delete" });
    await waitFor(() => expect(ids()).toBe("b"));
    vi.unstubAllGlobals();
  });
});
