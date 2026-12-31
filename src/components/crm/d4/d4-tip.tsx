"use client";

import * as React from "react";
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
      <Tooltip onOpenChange={setOpen}>
        <TooltipTrigger>
          {hold ? (
            <span className={cn("d4-tip-hold", holdClassName)} tabIndex={0}>
              {child}
            </span>
          ) : (
            child
          )}
        </TooltipTrigger>
        {label ? (
          <TooltipContent side={side} sideOffset={8} arrow={false}>
            {label}
          </TooltipContent>
        ) : null}
      </Tooltip>
    </RadixTooltip.Provider>
  );
}
