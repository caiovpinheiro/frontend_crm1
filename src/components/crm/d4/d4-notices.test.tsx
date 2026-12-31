/** @vitest-environment jsdom */
/**
 * Os avisos da D4 no mesmo Toaster: `D4Notice`, o fechar por clique/Esc, a altura acima das barras presas
 * embaixo, e o desfazer da troca de etapa / tempo real pausado nas duas interfaces.
 */
import * as React from "react";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { waitFor } from "@testing-library/react";
import { toast } from "sonner";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const ui = vi.hoisted(() => ({ d4: true }));
vi.mock("@/hooks/use-ui-d4-active", () => ({ useUiD4Active: () => ui.d4 }));
const sse = vi.hoisted(() => ({ resume: vi.fn() }));
vi.mock("@/hooks/use-sse", () => ({ useSSEPaused: () => true, resumeSSE: sse.resume }));
vi.mock("@tanstack/react-query", async (orig) => ({ ...(await orig<object>()), useQueryClient: () => ({ refetchQueries: vi.fn() }) }));

import { RealtimePausedNotice } from "@/components/layout/realtime-paused-notice";
import { StageUndoToast } from "@/components/pipeline/stage-undo-toast";
import { registerTopDialog } from "@/components/ui/top-dialog";

import { D4Notice, D4Toaster } from ".";
import { toastClearanceRef } from "./d4-toast-clearance";

vi.setConfig({ testTimeout: 30_000 });
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;
const wait = (ms = 30) => act(async () => void (await new Promise((r) => setTimeout(r, ms))));
const toasts = () => [...document.querySelectorAll<HTMLElement>("[data-sonner-toast]")].filter((t) => t.dataset.removed !== "true");
const button = (name: string) =>
  [...document.querySelectorAll<HTMLButtonElement>("button")].find((b) => (b.getAttribute("aria-label") ?? b.textContent) === name)!;
const show = async (el: React.ReactNode) => {
  await act(async () => root.render(<><D4Toaster />{el}</>));
};
/** Espera a condição, não um tempo fixo: o aviso é publicado num setTimeout e a máquina pode estar carregada. */
const until = (check: () => void) => waitFor(check, { timeout: 15_000, interval: 10 });
const untilCount = (n: number) => until(() => expect(toasts()).toHaveLength(n));
const esc = (el: HTMLElement) => act(async () => void el.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })));

beforeEach(() => {
  ui.d4 = true;
  sse.resume.mockClear();
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: (q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }),
  });
  host = document.body.appendChild(document.createElement("div"));
  root = createRoot(host);
});
afterEach(async () => {
  vi.useRealTimers();
  await act(async () => void toast.dismiss());
  act(() => root.unmount());
  document.body.innerHTML = "";
});

describe("D4Notice", () => {
  it("entra no Toaster da D4, atualiza no lugar e sai quando o componente sai", async () => {
    const onClick = vi.fn();
    await show(<D4Notice tone="info" title="Aviso" action={{ label: "Ver", onClick }} />);
    await untilCount(1);
    expect(toasts()[0].closest(".d4-toaster")).not.toBeNull();
    act(() => button("Ver").click());
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(toasts()).toHaveLength(1); // a ação não fecha sozinha: quem decide é o dono
    await show(<D4Notice tone="info" title="Aviso novo" />);
    await until(() => expect(toasts().map((t) => t.textContent)).toEqual(["Aviso novo"]));
    await show(null);
    await untilCount(0);
  });

  it("abre pelo aviso inteiro, fecha pelo X ou Esc, e clicar no corpo não fecha", async () => {
    const onOpen = vi.fn();
    const onClose = vi.fn();
    await show(<D4Notice tone="info" title="Ana" openLabel="Ana: abrir a conversa" onOpen={onOpen} onClose={onClose} />);
    await untilCount(1);
    act(() => button("Ana: abrir a conversa").click());
    expect(onOpen).toHaveBeenCalledTimes(1);
    act(() => button("Fechar aviso").click());
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onOpen).toHaveBeenCalledTimes(1);
    await esc(toasts()[0]);
    expect(onClose).toHaveBeenCalledTimes(2);
    act(() => toasts()[0].click());
    expect(onClose).toHaveBeenCalledTimes(2);
    expect(toasts()).toHaveLength(1);
  });

  it("com uma janela aberta espera ela fechar", async () => {
    await show(<D4Notice tone="info" title="Aviso" />);
    await untilCount(1);
    const dlg = document.body.appendChild(document.createElement("dialog"));
    let off = () => {};
    await act(async () => void (off = registerTopDialog(dlg)));
    await untilCount(0);
    await act(async () => {
      dlg.remove();
      off();
    });
    await untilCount(1);
  });
});

describe("D4Toaster", () => {
  it("clique ou Esc num aviso de andamento não apaga aviso nenhum", async () => {
    await show(null);
    await act(async () => {
      toast.success("Salvo", { duration: 60000 });
      toast.loading(<span>Encerrando 1 de 3</span>, { duration: Infinity });
    });
    await untilCount(2);
    const loading = toasts().find((t) => t.dataset.type === "loading")!;
    act(() => loading.click());
    await esc(loading);
    await wait(300); // prova de ausência: dá tempo de sumir, se fosse sumir
    expect(toasts()).toHaveLength(2);
    act(() => toasts().find((t) => t.dataset.type === "success")!.click());
    await until(() => expect(toasts().map((t) => t.dataset.type)).toEqual(["loading"]));
  });

  it("vários avisos ficam em coluna, não empilhados", async () => {
    await show(
      <>
        <D4Notice tone="info" title="Um" />
        <D4Notice tone="info" title="Dois" />
        <D4Notice tone="info" title="Três" />
      </>,
    );
    await untilCount(3);
    await until(() => expect(toasts().every((t) => t.dataset.expanded === "true" && t.dataset.visible === "true")).toBe(true));
  });

  it("sobe para cima da barra presa embaixo e volta quando ela sai", async () => {
    await show(<D4Notice tone="info" title="Aviso" />);
    await untilCount(1);
    const bottom = () => document.querySelector<HTMLElement>("[data-sonner-toaster]")!.style.getPropertyValue("--offset-bottom");
    await until(() => expect(bottom()).toBe("max(24px, 0px)"));
    const bar = document.body.appendChild(document.createElement("div"));
    const { innerWidth: w, innerHeight: h } = window;
    bar.getBoundingClientRect = () => new DOMRect(w / 2 - 200, h - 90, 400, 66);
    let off: (() => void) | undefined;
    act(() => void (off = toastClearanceRef(bar)));
    await until(() => expect(bottom()).toBe("max(24px, 102px)"));
    act(() => off?.());
    await until(() => expect(bottom()).toBe("max(24px, 0px)"));
  });
});

describe("desfazer a troca de etapa", () => {
  const props = { title: "Licenças", stageName: "Proposta" };
  const pointer = (type: string) => {
    const e = new MouseEvent(type, { bubbles: type === "pointerover" || type === "pointerout" });
    Object.defineProperty(e, "pointerType", { value: "mouse" });
    return e;
  };

  it("D4: sai no Toaster, com Desfazer; 5 s; o mouse em cima pausa e, ao sair, os 5 s recomeçam", async () => {
    vi.useFakeTimers();
    const onUndo = vi.fn();
    const onDismiss = vi.fn();
    await act(async () => root.render(<><D4Toaster /><StageUndoToast {...props} onUndo={onUndo} onDismiss={onDismiss} /></>));
    const go = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));
    await go(50);
    expect(toasts()).toHaveLength(1);
    expect(toasts()[0].textContent).toContain("Fila alteradaLicenças foi para Proposta");
    expect(host.innerHTML).toBe(""); // nada desenhado fora do Toaster
    act(() => button("Desfazer").click());
    expect(onUndo).toHaveBeenCalledTimes(1);
    await go(3000);
    act(() => void toasts()[0].dispatchEvent(pointer("pointerenter")));
    await go(20000);
    expect(onDismiss).not.toHaveBeenCalled();
    act(() => void toasts()[0].dispatchEvent(pointer("pointerleave")));
    await go(4900);
    expect(onDismiss).not.toHaveBeenCalled();
    await go(200);
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it("clássica: o cartão de sempre, no canto, sem Toaster da D4", async () => {
    ui.d4 = false;
    await act(async () => root.render(<StageUndoToast {...props} onUndo={vi.fn()} onDismiss={vi.fn()} />));
    expect(host.firstElementChild!.className).toBe(
      "pointer-events-auto fixed right-4 top-4 z-[80] w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-border bg-card shadow-lg",
    );
    expect(toasts()).toHaveLength(0);
  });
});

describe("tempo real pausado", () => {
  it("D4: no Toaster, com Reconectar; clássica: a pílula de sempre", async () => {
    await show(<RealtimePausedNotice />);
    await untilCount(1);
    expect(toasts()[0].textContent).toContain("Tempo real pausado nesta aba");
    expect(host.innerHTML).toBe("");
    act(() => button("Reconectar").click());
    expect(sse.resume).toHaveBeenCalledWith("/api/sse/messages");
    ui.d4 = false;
    await act(async () => root.render(<RealtimePausedNotice />));
    expect(host.querySelector('[role="status"]')!.className).toContain("fixed bottom-4 left-1/2 z-50");
  });
});
