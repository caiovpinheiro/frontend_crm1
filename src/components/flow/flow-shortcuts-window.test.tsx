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
beforeEach(() => {
  vi.clearAllMocks();
  document.documentElement.classList.add("ui-d4");
});
afterEach(() => {
  cleanup();
  document.documentElement.classList.remove("ui-d4");
});

describe("teclas do fluxo com janela aberta (nova interface)", () => {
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
    render(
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

/** O ouvinte de Ctrl+C e Ctrl+V que a produção tinha dentro do editor (231fa5f99), palavra por palavra. */
const producao = (copiar: () => void, colar: () => boolean) => (e: KeyboardEvent) => {
  const t = e.target as HTMLElement | null;
  if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
  const mod = e.ctrlKey || e.metaKey;
  if (mod && e.key.toLowerCase() === "c") copiar();
  else if (mod && e.key.toLowerCase() === "v") {
    if (colar()) e.preventDefault();
  }
};

describe("teclas do fluxo na clássica: iguais às da produção", () => {
  beforeEach(() => document.documentElement.classList.remove("ui-d4"));

  it("editor atual: em cada alvo e tecla, age e segura a tecla como o ouvinte antigo", () => {
    for (const temCopia of [true, false]) {
      const novo = { onCopy: vi.fn(), onPaste: vi.fn(() => temCopia) };
      const velho = { onCopy: vi.fn(), onPaste: vi.fn(() => temCopia) };
      const Tela = () => {
        useFlowKeys(novo);
        return (
          <>
            <div data-alvo tabIndex={0} />
            <input data-alvo />
            <textarea data-alvo />
            <select data-alvo />
            <div className="nokey"><button data-alvo type="button" /></div>
            <div role="menu"><button data-alvo type="button" /></div>
            <div role="listbox"><button data-alvo type="button" /></div>
            <div role="dialog" aria-modal="true"><button data-alvo type="button" /></div>
          </>
        );
      };
      const { unmount } = render(<Tela />);
      const ouvinteAntigo = producao(velho.onCopy, velho.onPaste);
      const alvos = [document.body, ...document.querySelectorAll("[data-alvo]")];
      expect(alvos).toHaveLength(9);
      for (const alvo of alvos)
        for (const key of ["c", "C", "v", "V", "d", "Backspace", "Delete"])
          for (const mod of [{}, { ctrlKey: true }, { metaKey: true }, { ctrlKey: true, shiftKey: true }]) {
            const evento = () => new KeyboardEvent("keydown", { key, ...mod, bubbles: true, cancelable: true });
            const e = evento();
            alvo.dispatchEvent(e);
            const antes = evento();
            Object.defineProperty(antes, "target", { value: alvo });
            ouvinteAntigo(antes);
            expect(e.defaultPrevented).toBe(antes.defaultPrevented);
            expect(novo.onCopy).toHaveBeenCalledTimes(velho.onCopy.mock.calls.length);
            expect(novo.onPaste).toHaveBeenCalledTimes(velho.onPaste.mock.calls.length);
          }
      expect(velho.onCopy).toHaveBeenCalled();
      unmount();
    }
  });

  it("canvas antigo: o foco em painel .nokey, menu, lista ou janela não muda as teclas", () => {
    render(
      <Fluxo>
        <div className="nokey"><button type="button">painel</button></div>
        <div role="menu"><button type="button">menu</button></div>
        <div role="listbox"><button type="button">lista</button></div>
        <div role="dialog" aria-modal="true"><button type="button">janela</button></div>
      </Fluxo>,
    );
    for (const nome of ["painel", "menu", "lista", "janela"]) {
      vi.clearAllMocks();
      teclas(screen.getByText(nome));
      expect(antigo.onStepsChange).toHaveBeenCalledTimes(2);
      expect(antigo.removeSteps).toHaveBeenCalledTimes(2);
    }
  });
});
