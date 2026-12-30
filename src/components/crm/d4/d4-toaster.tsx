"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { toast, Toaster } from "sonner";
import {
  IconAlertCircle,
  IconAlertTriangle,
  IconCircleCheck,
  IconInfoCircle,
  IconLoader2,
  IconX,
} from "@tabler/icons-react";

import { useAnySheetOpen } from "@/components/crm/d4/d4-sheet-open";
import { useMediaQuery } from "@/hooks/use-media-query";
import { useTopDialogNode } from "@/components/ui/top-dialog";

/**
 * Onde os avisos da D4 moram. Um `<dialog>` modal deixa inerte tudo o que está fora
 * dele, então o aviso precisa ficar DENTRO da janela de cima (ou do `body`, sem janela).
 *
 * Em vez de trocar o `<Toaster>` de lugar (o que o desmontaria e apagaria os avisos
 * visíveis), o Toaster fica sempre montado num portal para um contêiner fixo, e
 * é o CONTÊINER que muda de pai. Assim o estado do sonner não se perde, e há um
 * só Toaster (nada duplica). Se a janela some (salvou e fechou), o contêiner
 * volta para o `body` e o aviso continua na tela.
 */
let hostEl: HTMLDivElement | null = null;
function getHost(): HTMLDivElement {
  if (!hostEl) {
    hostEl = document.createElement("div");
    hostEl.className = "d4-toast-host";
    hostEl.setAttribute("data-d4-part", "toast-host");
  }
  return hostEl;
}
const noopSubscribe = () => () => {};

const ICONS = {
  success: <IconCircleCheck aria-hidden="true" />,
  error: <IconAlertCircle aria-hidden="true" />,
  warning: <IconAlertTriangle aria-hidden="true" />,
  info: <IconInfoCircle aria-hidden="true" />,
  loading: <IconLoader2 aria-hidden="true" className="animate-spin motion-reduce:animate-none" />,
  close: <IconX aria-hidden="true" />,
};

/**
 * Pausa o aviso enquanto há foco nele (teclado, leitor de tela).
 *
 * Gambiarra isolada e conferida: o sonner instalado (2.0.7) NÃO tem opção própria. Ele só pausa o
 * tempo com o mouse em cima (`onMouseEnter`/`onMouseLeave` da lista) e o foco apenas devolve o foco
 * ao sair; sem isto o aviso sumiria sob o foco de quem navega por teclado. Por isso o foco dentro
 * da lista dispara os mesmos `mouseover`/`mouseout` sintéticos (React traduz para onMouseEnter/Leave).
 * Se uma versão futura do sonner pausar por foco, apague esta função (o teste de foco avisa).
 */
function usePauseOnFocus(host: HTMLElement | null) {
  React.useEffect(() => {
    if (!host) return;
    const lista = (n: EventTarget | null) =>
      n instanceof Element ? n.closest<HTMLElement>("[data-sonner-toaster]") : null;
    const sinal = (el: HTMLElement, tipo: "mouseover" | "mouseout") =>
      el.dispatchEvent(new MouseEvent(tipo, { bubbles: true, relatedTarget: null }));
    const entra = (e: FocusEvent) => {
      const ol = lista(e.target);
      if (ol && !lista(e.relatedTarget)) sinal(ol, "mouseover");
    };
    const sai = (e: FocusEvent) => {
      const ol = lista(e.target);
      if (ol && !lista(e.relatedTarget)) sinal(ol, "mouseout");
    };
    host.addEventListener("focusin", entra);
    host.addEventListener("focusout", sai);
    return () => {
      host.removeEventListener("focusin", entra);
      host.removeEventListener("focusout", sai);
    };
  }, [host]);
}

/**
 * Sem X (decisão do coordenador, 24/12): o aviso fecha com o dedo (swipe, do sonner), com clique
 * nele ou com Esc quando o foco está nele. O botão de ação continua fazendo só a ação dele.
 */
function useDismissByClickOrEsc(host: HTMLElement | null) {
  React.useEffect(() => {
    if (!host) return;
    const dismiss = (li: HTMLElement) => {
      const title = li.querySelector("[data-title]")?.textContent ?? "";
      const hit = toast.getToasts().find((t) => "title" in t && typeof t.title === "string" && t.title === title);
      toast.dismiss(hit?.id);
    };
    const onClick = (e: MouseEvent) => {
      const t = e.target as Element | null;
      if (!t || t.closest("[data-button], [data-cancel], a, button")) return;
      const li = t.closest<HTMLElement>("[data-sonner-toast]");
      if (li) dismiss(li);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      const li = (e.target as Element | null)?.closest?.<HTMLElement>("[data-sonner-toast]");
      if (!li) return;
      e.stopPropagation();
      dismiss(li);
    };
    host.addEventListener("click", onClick);
    host.addEventListener("keydown", onKey);
    return () => {
      host.removeEventListener("click", onClick);
      host.removeEventListener("keydown", onKey);
    };
  }, [host]);
}

export function D4Toaster() {
  const host = React.useSyncExternalStore(noopSubscribe, getHost, () => null);
  const top = useTopDialogNode();
  const sheetOpen = useAnySheetOpen();
  const phone = useMediaQuery("(max-width: 760px)");
  // Celular com janela, painel ou folha aberta: embaixo ficam os botões deles; os avisos vão ao topo (área segura).
  const atTop = phone && (Boolean(top) || sheetOpen);

  // Layout effect: o contêiner muda de pai antes da pintura (sem piscar).
  React.useLayoutEffect(() => {
    if (!host) return;
    const parent: HTMLElement = top && top.isConnected ? top : document.body;
    if (host.parentNode !== parent) parent.appendChild(host);
  }, [host, top]);
  React.useLayoutEffect(() => {
    if (!host) return;
    return () => host.remove();
  }, [host]);

  usePauseOnFocus(host);
  useDismissByClickOrEsc(host);

  if (!host) return null;
  return createPortal(
    <Toaster
      className="d4-toaster"
      position={atTop ? "top-center" : "bottom-center"}
      theme="light"
      richColors={false}
      closeButton={false}
      offset={24}
      mobileOffset={atTop ? { top: "calc(env(safe-area-inset-top, 0px) + 12px)", left: 12, right: 12 } : { bottom: "calc(88px * var(--d-scale, 1))", left: 12, right: 12 }}
      icons={ICONS}
    />,
    host,
  );
}
