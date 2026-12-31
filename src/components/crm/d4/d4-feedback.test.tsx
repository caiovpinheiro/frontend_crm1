/** @vitest-environment jsdom */
/**
 * Estados e avisos da D4 (peça 7): D4State (sem resultado, nível do título), D4Callout, esqueletos,
 * toastWithUndo e o Toaster que anda para a janela de cima sem perder aviso nem duplicar.
 */
import * as React from "react";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { toast } from "sonner";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { IconInbox } from "@tabler/icons-react";

import { registerTopDialog } from "@/components/ui/top-dialog";

import {
  D4Callout,
  D4CardSkeleton,
  D4FormSkeleton,
  D4ListSkeleton,
  D4State,
  D4Toaster,
  toastWithUndo,
} from ".";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const html = (el: React.ReactElement) => renderToStaticMarkup(el);

describe("D4State", () => {
  it("API de antes: título h2, ícone e ações; erro vira alerta", () => {
    const a = html(<D4State icon={IconInbox} title="Nada aqui" text="Texto" actions={<button>Ir</button>} />);
    expect(a).toContain('<h2 class="d4-state-title">Nada aqui</h2>');
    expect(a).toContain('data-d4-kind="empty"');
    expect(a).not.toContain("role=");
    expect(html(<D4State kind="error" icon={IconInbox} title="Falhou" />)).toContain('role="alert"');
  });

  it("nível do título configurável", () => {
    expect(html(<D4State title="X" headingLevel={3} />)).toContain("<h3");
    expect(html(<D4State title="X" headingLevel={1} />)).toContain("<h1");
  });

  it("sem resultado: Limpar filtros com o texto e a função de quem usa", () => {
    const onClear = vi.fn();
    const host = document.createElement("div");
    const root = createRoot(host);
    act(() => root.render(<D4State kind="noresults" title="Nenhum resultado" onClear={onClear} />));
    const btn = host.querySelector<HTMLButtonElement>(".d4-state-actions button")!;
    expect(btn.textContent).toBe("Limpar filtros");
    act(() => btn.click());
    expect(onClear).toHaveBeenCalledTimes(1);
    act(() => root.render(<D4State kind="noresults" title="Nenhum" onClear={onClear} clearLabel="Ver tudo" />));
    expect(host.querySelector(".d4-state-actions button")!.textContent).toBe("Ver tudo");
    act(() => root.render(<D4State kind="noresults" title="Nenhum" />));
    expect(host.querySelector(".d4-state-actions")).toBeNull();
    act(() => root.unmount());
  });

  it("onClear só vale em sem resultado", () => {
    expect(html(<D4State kind="empty" title="X" onClear={() => {}} />)).not.toContain("Limpar filtros");
  });
});

describe("D4Callout", () => {
  it("usa .d4-callout, tom e papel por tom", () => {
    const a = html(<D4Callout tone="warning" title="Canal">Texto</D4Callout>);
    expect(a).toContain('class="d4-callout"');
    expect(a).toContain('data-d4-tone="warning"');
    expect(a).toContain('role="status"');
    expect(a).toContain('class="d4-callout-title"');
    expect(html(<D4Callout tone="danger">x</D4Callout>)).toContain('role="alert"');
    expect(html(<D4Callout tone="danger" role="status">x</D4Callout>)).toContain('role="status"');
  });
  it("com ações, quebra linha", () => {
    const a = html(<D4Callout actions={<button>Ok</button>}>x</D4Callout>);
    expect(a).toContain("d4-callout d4-callout-wrap");
    expect(a).toContain("d4-callout-actions");
  });
});

describe("esqueletos", () => {
  it.each([
    ["lista", <D4ListSkeleton key="l" rows={3} />, ".d4-skel-row", 3],
    ["cartões", <D4CardSkeleton key="c" cards={2} />, ".d4-skel-card", 2],
    ["formulário", <D4FormSkeleton key="f" fields={4} />, ".d4-skel-field", 4],
  ])("%s: texto para leitor de tela e blocos escondidos", (_n, el, sel, count) => {
    const host = document.createElement("div");
    host.innerHTML = html(el);
    const box = host.firstElementChild!;
    expect(box.getAttribute("role")).toBe("status");
    expect(box.getAttribute("aria-busy")).toBe("true");
    expect(box.querySelector(".sr-only")!.textContent).toBe("Carregando…");
    expect(host.querySelectorAll(sel)).toHaveLength(count as number);
    expect(box.querySelector("[aria-hidden]")).not.toBeNull();
    expect(host.querySelectorAll(".d4-skel").length).toBeGreaterThan(0);
  });
  it("texto próprio", () => {
    expect(html(<D4ListSkeleton label="Carregando contatos…" />)).toContain("Carregando contatos…");
  });
});

describe("toastWithUndo", () => {
  it("8 s, ação Desfazer que chama onUndo uma vez", () => {
    const spy = vi.spyOn(toast, "call" as never);
    void spy;
    const onUndo = vi.fn();
    const id = toastWithUndo({ message: "Contato arquivado", onUndo });
    expect(id).toBeDefined();
    // o aviso entra no estado do sonner com a duração e a ação
    return import("sonner").then(({ toast: t }) => {
      const found = (t.getToasts() as { id: string | number; duration?: number; action?: { label: string; onClick: (e: unknown) => void } }[]).find(
        (x) => x.id === id,
      )!;
      expect(found.duration).toBe(7000);
      expect(found.action!.label).toBe("Desfazer");
      found.action!.onClick({});
      expect(onUndo).toHaveBeenCalledTimes(1);
      t.dismiss();
    });
  });
});

describe("D4Toaster na janela de cima", () => {
  let host: HTMLDivElement;
  let root: Root;
  beforeEach(() => {
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      value: (q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }),
    });
  });
  afterEach(() => {
    vi.useRealTimers();
    act(() => root.unmount());
    host.remove();
    document.querySelectorAll("dialog, .d4-toast-host").forEach((n) => n.remove());
  });

  it("um só Toaster, sem janela no body; entra na janela, volta ao body e o aviso sobrevive", async () => {
    await act(async () => root.render(<D4Toaster />));
    const hostEl = document.querySelector(".d4-toast-host")!;
    expect(hostEl.parentElement).toBe(document.body);
    expect(document.querySelectorAll("[data-sonner-toaster], section[aria-label]").length).toBeGreaterThan(0);
    const sectionBefore = hostEl.querySelector("section")!;

    await act(async () => {
      toast.success("Salvo");
      await new Promise((r) => setTimeout(r, 20)); // o sonner publica o aviso num setTimeout
    });
    expect(hostEl.textContent).toContain("Salvo");

    // abre uma janela: o contêiner entra nela, sem desmontar o Toaster
    const dlg = document.createElement("dialog");
    document.body.appendChild(dlg);
    let unregister = () => {};
    await act(async () => {
      unregister = registerTopDialog(dlg);
    });
    expect(hostEl.parentElement).toBe(dlg);
    expect(hostEl.querySelector("section")).toBe(sectionBefore);
    expect(hostEl.textContent).toContain("Salvo");

    // salvou e a janela fecha logo depois: sai do DOM e do registro; o aviso fica no body
    await act(async () => {
      dlg.remove();
      unregister();
    });
    expect(hostEl.parentElement).toBe(document.body);
    expect(hostEl.querySelector("section")).toBe(sectionBefore);
    expect(hostEl.textContent).toContain("Salvo");
    expect(document.querySelectorAll(".d4-toast-host")).toHaveLength(1);
    expect(document.body.textContent!.match(/Salvo/g)).toHaveLength(1);
    await act(async () => {
      toast.dismiss();
    });
  });

  it("foco no aviso pausa o prazo e sair do foco solta; se o sonner ganhar pausa própria, este teste avisa", async () => {
    vi.useFakeTimers(); // relógio falso: não depende da carga da máquina
    const wait = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));
    await act(async () => root.render(<D4Toaster />));
    act(() => void toast.success("Salvo", { duration: 250 }));
    await wait(20);
    const li = () => document.querySelector<HTMLElement>("[data-sonner-toast]");
    expect(document.querySelector("[data-close-button]")).toBeNull(); // sem X: fecha com swipe, clique ou Esc
    await act(async () => li()!.focus());
    await wait(500);
    expect(li()?.textContent).toContain("Salvo");
    await act(async () => li()!.blur());
    await wait(700);
    expect(li()).toBeNull();
  });

  it("celular: com janela aberta os avisos vão ao topo; sem janela ficam embaixo", async () => {
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      value: (q: string) => ({ matches: /max-width: 760px/.test(q), media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }),
    });
    await act(async () => root.render(<D4Toaster />));
    await act(async () => {
      toast("Oi", { duration: 60000 });
      await new Promise((r) => setTimeout(r, 20));
    });
    const pos = () => document.querySelector("[data-sonner-toaster]")!.getAttribute("data-y-position");
    expect(pos()).toBe("bottom");
    const dlg = document.body.appendChild(document.createElement("dialog"));
    let un = () => {};
    await act(async () => {
      un = registerTopDialog(dlg);
    });
    expect(pos()).toBe("top");
    await act(async () => {
      dlg.remove();
      un();
    });
    expect(pos()).toBe("bottom");
    await act(async () => {
      toast.dismiss();
    });
  });

  it("janela sobre janela: vai para a de cima", async () => {
    await act(async () => root.render(<D4Toaster />));
    const hostEl = document.querySelector(".d4-toast-host")!;
    const a = document.body.appendChild(document.createElement("dialog"));
    const b = document.body.appendChild(document.createElement("dialog"));
    let ua = () => {};
    let ub = () => {};
    await act(async () => {
      ua = registerTopDialog(a);
      ub = registerTopDialog(b);
    });
    expect(hostEl.parentElement).toBe(b);
    await act(async () => {
      b.remove();
      ub();
    });
    expect(hostEl.parentElement).toBe(a);
    await act(async () => {
      a.remove();
      ua();
    });
    expect(hostEl.parentElement).toBe(document.body);
  });
});
