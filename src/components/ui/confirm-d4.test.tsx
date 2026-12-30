/** @vitest-environment jsdom */
/**
 * Confirmação na D4 (useConfirm local, ConfirmProvider/useConfirm de hooks e AlertDialog direto).
 * A interface atual está fixada em confirm-dialog-classic / use-confirm-classic / alert-dialog-classic.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import * as React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => true }));

import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogTitle } from "./alert-dialog";
import { useConfirm, type ConfirmOptions } from "./confirm-dialog";
import { ConfirmProvider, useConfirm as useConfirmCtx } from "@/hooks/use-confirm";
import { IconLogout } from "@tabler/icons-react";
import { ConfirmDialogD4 } from "./confirm-d4";
import { DialogDiscardPrompt } from "./dialog-discard";

beforeEach(() => {
  document.body.innerHTML = "";
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
});
afterEach(() => cleanup());

const flush = () => act(async () => { await new Promise((r) => setTimeout(r, 40)); });
const dlg = () => document.querySelector("dialog") as HTMLDialogElement | null;
const btn = (t: string) => screen.getByText(t).closest("button") as HTMLButtonElement;
const esc = () => act(() => { fireEvent.keyDown(dlg()!, { key: "Escape" }); });

let api: ReturnType<typeof useConfirm>;
function Harness() {
  const v = useConfirm();
  React.useEffect(() => { api = v; });
  return <div>{v.dialog}</div>;
}
async function ask(opts: ConfirmOptions) {
  render(<Harness />);
  const settled = vi.fn();
  let p!: Promise<boolean>;
  act(() => { p = api.confirm(opts); });
  void p.then(settled);
  await flush();
  return { p, settled };
}

describe("useConfirm (D4)", () => {
  it("modelo 1 simples: sem alertdialog, sem ícone, com X, Cancelar sem fundo, Confirmar primário", async () => {
    const { settled } = await ask({ title: "Arquivar?", description: "Dá para desfazer." });
    const d = dlg()!;
    expect(d.getAttribute("role")).toBeNull();
    expect(d.getAttribute("aria-labelledby")).toBeTruthy();
    expect(btn("Cancelar").dataset.d4Role).toBe("cancel");
    expect(btn("Confirmar").dataset.d4Variant).toBe("primary");
    expect(d.querySelector('[data-d4-part="dlg-close"]')?.getAttribute("aria-label")).toBe("Fechar");
    expect(d.querySelector('[data-d4-part="confirm-ic"]')).toBeNull();
    fireEvent.click(btn("Confirmar"));
    await flush();
    expect(settled).toHaveBeenCalledWith(true);
    expect(dlg()).toBeNull();
  });

  it("modelo 1 destrutivo (sem lista): ícone à esquerda, com X que fecha como Cancelar, botão vermelho, fora não fecha", async () => {
    const { settled } = await ask({ title: "Excluir agente?", description: "Não dá para desfazer.", destructive: true, confirmLabel: "Excluir" });
    const d = dlg()!;
    expect(d.getAttribute("role")).toBe("alertdialog");
    expect(d.dataset.d4Confirm).toBe("simple");
    expect(d.querySelector('[data-d4-part="confirm-ic"] .tabler-icon-trash')).not.toBeNull();
    expect(d.querySelector('[data-d4-part="confirm-list"]')).toBeNull();
    expect(d.querySelector(".tabler-icon-alert-triangle")).toBeNull();
    expect(btn("Cancelar").hasAttribute("data-autofocus")).toBe(true);
    expect(btn("Cancelar").dataset.d4Role).toBeUndefined();
    expect(btn("Excluir").dataset.d4Variant).toBe("danger");
    act(() => { fireEvent.pointerDown(d); fireEvent.click(d); });
    await flush();
    expect(settled).not.toHaveBeenCalled();
    const x = d.querySelector('[data-d4-part="dlg-close"]') as HTMLButtonElement;
    expect(x.getAttribute("aria-label")).toBe("Fechar");
    fireEvent.click(x);
    await flush();
    expect(settled).toHaveBeenCalledWith(false);
    expect(dlg()).toBeNull();
  });

  it.each(["Descartar", "Descartar e sair", "Descartar e atualizar"])("%s: botão vermelho, quadrado laranja com triângulo e foco em Continuar editando", async (confirmLabel) => {
    await ask({ title: "Sair sem salvar?", destructive: true, confirmLabel, cancelLabel: "Continuar editando" });
    expect(btn(confirmLabel).dataset.d4Variant).toBe("danger");
    expect(btn("Continuar editando").hasAttribute("data-autofocus")).toBe(true);
    const ic = dlg()!.querySelector<HTMLElement>('[data-d4-part="confirm-ic"]')!;
    expect(ic.dataset.d4Tone).toBe("warning");
    expect(ic.querySelector(".tabler-icon-alert-triangle")).not.toBeNull();
  });

  it("DialogDiscardPrompt (janelas com alteração não salva) usa a mesma peça", async () => {
    render(<DialogDiscardPrompt onAnswer={vi.fn()} />);
    await flush();
    expect(btn("Descartar").dataset.d4Variant).toBe("danger");
    expect(dlg()!.querySelector<HTMLElement>('[data-d4-part="confirm-ic"]')!.dataset.d4Tone).toBe("warning");
  });

  it("o vermelho vem da peça comum: a Distribuição não pinta o botão de perigo", () => {
    const css = (f: string) => readFileSync(join(process.cwd(), "src/styles", f), "utf8");
    expect(css("d4-overlays.css")).toContain('.ui-d4 [data-d4-part="dlg-panel"] [data-d4-variant="danger"] { background: var(--status-danger-solid);');
    const dist = css("d4-distribution.css").split("\n").filter((l) => l.includes('[data-d4-part="dlg-foot"] > button'));
    expect(dist.filter((l) => /button(:hover)? \{/.test(l))).toEqual([]);
    expect(dist.filter((l) => l.includes('> button[data-d4-variant="danger"]'))).toEqual([]);
  });

  it("modelo 1: o X fica travado enquanto a ação roda", async () => {
    let done!: () => void;
    const action = vi.fn(() => new Promise<void>((r) => { done = r; }));
    const { settled } = await ask({ title: "Excluir?", destructive: true, confirmLabel: "Excluir", pendingLabel: "Excluindo…", action });
    fireEvent.click(btn("Excluir"));
    await flush();
    const x = dlg()!.querySelector('[data-d4-part="dlg-close"]') as HTMLButtonElement;
    expect(x.getAttribute("aria-disabled")).toBe("true");
    fireEvent.click(x);
    await flush();
    expect(dlg()).not.toBeNull();
    expect(settled).not.toHaveBeenCalled();
    await act(async () => { done(); });
    expect(settled).toHaveBeenCalledWith(true);
  });

  it("modelo 2 (com lista): alertdialog, lixeira, sem X, lista, foco marcado em Cancelar, fora não fecha, Esc cancela", async () => {
    const { settled } = await ask({
      title: "Excluir agente?", description: "Tem certeza.", destructive: true, confirmLabel: "Excluir",
      consequences: ["Apaga as conversas.", "Não dá para desfazer."],
    });
    const d = dlg()!;
    expect(d.getAttribute("role")).toBe("alertdialog");
    expect(d.dataset.d4Confirm).toBe("list");
    expect(d.querySelectorAll('[data-d4-part="confirm-list"] li')).toHaveLength(2);
    const ic = d.querySelector('[data-d4-part="confirm-ic"]')!;
    expect(ic.querySelector(".tabler-icon-trash")).not.toBeNull();
    // Nenhum triângulo no cabeçalho (só nos itens da lista, como no protótipo).
    expect(d.querySelector('[data-d4-part="dlg-head"] .tabler-icon-alert-triangle')).toBeNull();
    expect(d.querySelector('[data-d4-part="dlg-close"]')).toBeNull();
    expect(btn("Cancelar").hasAttribute("data-autofocus")).toBe(true);
    expect(btn("Cancelar").dataset.d4Role).toBeUndefined();
    expect(btn("Excluir").dataset.d4Variant).toBe("danger");
    act(() => { fireEvent.pointerDown(d); fireEvent.click(d); });
    await flush();
    expect(settled).not.toHaveBeenCalled();
    esc();
    await flush();
    expect(settled).toHaveBeenCalledWith(false);
  });

  it("typeToConfirm: modelo 2; só libera ao digitar o texto, e Enter confirma", async () => {
    const { settled } = await ask({ title: "Excluir 12?", destructive: true, typeToConfirm: "12", confirmLabel: "Excluir" });
    expect(dlg()!.querySelector('[data-d4-part="confirm-ic"] .tabler-icon-trash')).not.toBeNull();
    expect(dlg()!.querySelector('[data-d4-part="dlg-close"]')).toBeNull();
    expect(btn("Excluir").getAttribute("aria-disabled")).toBe("true");
    fireEvent.click(btn("Excluir"));
    await flush();
    expect(settled).not.toHaveBeenCalled();
    const input = screen.getByRole("textbox");
    fireEvent.change(input, { target: { value: "1" } });
    expect(btn("Excluir").getAttribute("aria-disabled")).toBe("true");
    fireEvent.change(input, { target: { value: " 12 " } });
    expect(btn("Excluir").hasAttribute("aria-disabled")).toBe(false);
    fireEvent.keyDown(input, { key: "Enter" });
    await flush();
    expect(settled).toHaveBeenCalledWith(true);
  });

  it("action: pendente trava tudo; erro aparece em texto dentro da janela e dá para tentar de novo", async () => {
    const action = vi.fn().mockRejectedValueOnce(new Error("Sem permissão para excluir.")).mockResolvedValueOnce(undefined);
    const { settled } = await ask({ title: "Excluir?", destructive: true, confirmLabel: "Excluir", pendingLabel: "Excluindo…", action });
    fireEvent.click(btn("Excluir"));
    await flush();
    expect(screen.getByRole("alert").textContent).toContain("Sem permissão para excluir.");
    expect(dlg()).not.toBeNull();
    expect(settled).not.toHaveBeenCalled();
    fireEvent.click(btn("Excluir"));
    await flush();
    expect(action).toHaveBeenCalledTimes(2);
    expect(settled).toHaveBeenCalledWith(true);
    expect(dlg()).toBeNull();
  });

  it("erro sem mensagem usa texto padrão em português", async () => {
    await ask({ title: "T", action: () => Promise.reject("x") });
    fireEvent.click(btn("Confirmar"));
    await flush();
    expect(screen.getByRole("alert").textContent).toContain("Não foi possível concluir");
  });

  it("pendente: Cancelar e Esc não fecham e a action não repete", async () => {
    let done!: () => void;
    const action = vi.fn(() => new Promise<void>((r) => { done = r; }));
    const { settled } = await ask({ title: "T", pendingLabel: "Aguarde…", action });
    fireEvent.click(btn("Confirmar"));
    await flush();
    expect(btn("Aguarde…").getAttribute("aria-disabled")).toBe("true");
    fireEvent.click(btn("Aguarde…"));
    fireEvent.click(btn("Cancelar"));
    esc();
    await flush();
    expect(action).toHaveBeenCalledTimes(1);
    expect(settled).not.toHaveBeenCalled();
    await act(async () => { done(); });
    expect(settled).toHaveBeenCalledWith(true);
  });

  it("segundo confirm() com o primeiro aberto resolve o primeiro com false e mostra o novo", async () => {
    const { settled } = await ask({ title: "Primeiro" });
    const second = vi.fn();
    act(() => { void api.confirm({ title: "Segundo" }).then(second); });
    await flush();
    expect(settled).toHaveBeenCalledWith(false);
    expect(screen.getByText("Segundo")).toBeTruthy();
    fireEvent.click(btn("Confirmar"));
    await flush();
    expect(second).toHaveBeenCalledWith(true);
  });

  it("segundo confirm() durante a action: a action velha não fecha o novo", async () => {
    let done!: () => void;
    const { settled } = await ask({ title: "Primeiro", action: () => new Promise<void>((r) => { done = r; }) });
    fireEvent.click(btn("Confirmar"));
    await flush();
    const second = vi.fn();
    act(() => { void api.confirm({ title: "Segundo" }).then(second); });
    await flush();
    await act(async () => { done(); });
    await flush();
    expect(settled).toHaveBeenCalledWith(false);
    expect(screen.getByText("Segundo")).toBeTruthy();
    expect(second).not.toHaveBeenCalled();
  });
});

describe("ConfirmProvider (D4)", () => {
  let ask2!: ReturnType<typeof useConfirmCtx>;
  function Grab() { const v = useConfirmCtx(); React.useEffect(() => { ask2 = v; }); return null; }

  it("destrutivo por variant ou destructive; typeToConfirm; segundo confirm() resolve o primeiro com false", async () => {
    render(<ConfirmProvider><Grab /></ConfirmProvider>);
    const first = vi.fn();
    act(() => { void ask2({ description: "Apagar tudo?", variant: "destructive", consequences: ["Some."] }).then(first); });
    await flush();
    expect(dlg()!.getAttribute("role")).toBe("alertdialog");
    expect(screen.getByText("Confirmação")).toBeTruthy();
    const second = vi.fn();
    act(() => { void ask2({ title: "Outro", description: "x", destructive: true, typeToConfirm: "ok", confirmLabel: "Apagar" }).then(second); });
    await flush();
    expect(first).toHaveBeenCalledWith(false);
    expect(btn("Apagar").getAttribute("aria-disabled")).toBe("true");
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "ok" } });
    fireEvent.click(btn("Apagar"));
    await flush();
    expect(second).toHaveBeenCalledWith(true);
  });
});

describe("ConfirmDialogD4 direto", () => {
  it("modelo 2 aceita outro ícone de contexto no lugar da lixeira", async () => {
    render(
      <ConfirmDialogD4
        open
        title="Sair de todas as outras sessões?"
        destructive
        consequences={["Celular · São Paulo"]}
        icon={<IconLogout size={24} stroke={2} />}
        confirmLabel="Sair"
        onCancel={() => {}}
        onConfirm={() => {}}
      />,
    );
    await flush();
    const ic = dlg()!.querySelector('[data-d4-part="confirm-ic"]')!;
    expect(ic.querySelector(".tabler-icon-logout")).not.toBeNull();
    expect(ic.querySelector(".tabler-icon-trash")).toBeNull();
  });
});

describe("AlertDialog direto (D4)", () => {
  it("ganha alertdialog, foco no Cancelar, pele de botão e fora não fecha", async () => {
    const onOpenChange = vi.fn();
    render(
      <AlertDialog open onOpenChange={onOpenChange}>
        <AlertDialogContent>
          <AlertDialogTitle>Mover?</AlertDialogTitle>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <AlertDialogAction variant="destructive">Mover</AlertDialogAction>
        </AlertDialogContent>
      </AlertDialog>,
    );
    await flush();
    const d = dlg()!;
    expect(d.getAttribute("role")).toBe("alertdialog");
    expect(btn("Cancelar").hasAttribute("data-autofocus")).toBe(true);
    expect(btn("Cancelar").dataset.d4Variant).toBe("glass");
    expect(btn("Mover").dataset.d4Variant).toBe("danger");
    act(() => { fireEvent.pointerDown(d); fireEvent.click(d); });
    expect(onOpenChange).not.toHaveBeenCalled();
  });
});
