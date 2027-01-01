"use client";

import * as React from "react";
import { flushSync } from "react-dom";
import * as RadixTooltip from "@radix-ui/react-tooltip";

import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";
import { cn } from "@/lib/utils";

/**
 * Dica D4 de botão de ícone (protótipo `data-tip`): troca o `title=` nativo.
 * Visual em d4-pieces.css (`[data-d4-tip]`): sem seta e sem atraso. Na
 * interface atual devolve o `title` de sempre, sem mudar nada.
 * O nome acessível continua no `aria-label` do botão; sem ele, é o texto da dica.
 * Sem `label`, a dica é o `title` do próprio filho: `<D4Tip><button title="Editar">…`
 * segue igual na interface atual e perde só o `title` nativo na nova.
 */
/** Último gesto na página: dedo ou mouse que apertou, ou tecla. Uma escuta só para todas as dicas. */
let lastInput: "pointer" | "key" | null = null;
if (typeof document !== "undefined") {
  document.addEventListener("pointerdown", () => { lastInput = "pointer"; }, true);
  document.addEventListener("keydown", () => { lastInput = "key"; }, true);
}

const LAYER = '[role="menu"], [role="listbox"], [role="dialog"], dialog, .d4-layer, .d4-menu-layer';

/**
 * O foco que chega ao botão não é de quem anda pelo teclado: veio de um toque ou clique, ou é a volta ao
 * gatilho quando o menu ou a janela fecha. A dica abriria sozinha e, no celular, ficaria presa.
 */
function quietFocus(e: React.FocusEvent<HTMLElement>): boolean {
  if (lastInput === "pointer") return true;
  const from = e.relatedTarget instanceof Element ? e.relatedTarget.closest(LAYER) : null;
  return Boolean(from && !from.contains(e.currentTarget));
}

/** Há texto escrito dentro (visível ou só para leitor de tela)? */
function hasText(node: React.ReactNode): boolean {
  if (typeof node === "string" || typeof node === "number") return String(node).trim() !== "";
  if (Array.isArray(node)) return node.some(hasText);
  return React.isValidElement(node) && hasText((node.props as { children?: React.ReactNode }).children);
}

type TipChild = { children?: React.ReactNode; title?: string; disabled?: boolean; "aria-label"?: string; "aria-labelledby"?: string };

export function D4Tip({
  label: given,
  side = "top",
  hold = false,
  holdClassName,
  children,
}: {
  label?: string;
  side?: "top" | "right" | "bottom" | "left";
  /**
   * Controle desligado (`disabled` não recebe ponteiro nem foco): a dica fica
   * num `span` em volta, focável pelo teclado (padrão do Radix). Sem tirar o
   * `disabled` do botão.
   */
  hold?: boolean;
  holdClassName?: string;
  children: React.ReactElement<TipChild>;
}) {
  const d4 = useUiD4Active();
  const [open, setOpen] = React.useState(false);
  const label = given ?? children.props.title;
  // Esc: a dica sai antes de o Radix ver a tecla. Senão ele a consome e a janela por baixo só fecha no segundo Esc.
  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") flushSync(() => setOpen(false));
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [open]);
  if (!d4 && (given === undefined || !label)) return children;
  if (!d4) {
    return hold ? (
      <span className={holdClassName} title={label}>
        {children}
      </span>
    ) : (
      React.cloneElement(children, { title: label })
    );
  }
  const { title, disabled } = children.props;
  // Há navegador que abre a dica também no botão desligado: com ela aberta, o `title` sai (nunca duas dicas).
  // Só o `title` dava o nome (botão só com ícone): ao tirá-lo, o nome vira `aria-label`.
  const named = !title || children.props["aria-label"] || children.props["aria-labelledby"] || hasText(children.props.children);
  // Desligado não recebe o ponteiro: sem `hold`, o motivo continua no `title` do navegador.
  // A árvore é sempre a mesma, para ligar e desligar não recriar o botão (e perder o foco).
  const native = disabled && !hold && !open ? label : undefined;
  const child =
    title !== native || !named
      ? React.cloneElement(children, { title: native, ...(named || !label ? null : { "aria-label": label }) })
      : children;
  return (
    <RadixTooltip.Provider delayDuration={0} skipDelayDuration={0}>
      {/* Sem texto não abre: aberta e vazia, ela não fecharia ao sair e surgiria longe do mouse quando o texto chegasse. */}
      <Tooltip open={open} onOpenChange={(next) => setOpen(next && Boolean(label))}>
        <TooltipTrigger
          // `preventDefault` aqui só impede o Radix de abrir a dica; o foco e o ponteiro seguem normais.
          onFocus={(e) => {
            if (quietFocus(e)) e.preventDefault();
          }}
          onPointerMove={(e) => {
            // Com o menu do botão aberto não há dica.
            if (e.currentTarget.getAttribute("aria-expanded") === "true") e.preventDefault();
          }}
        >
          {hold ? (
            <span className={cn("d4-tip-hold", holdClassName)} tabIndex={0}>
              {child}
            </span>
          ) : (
            child
          )}
        </TooltipTrigger>
        {label && open ? (
          <TooltipContent side={side} sideOffset={8} arrow={false}>
            {label}
          </TooltipContent>
        ) : null}
      </Tooltip>
    </RadixTooltip.Provider>
  );
}
