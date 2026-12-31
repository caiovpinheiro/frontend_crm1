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
type TipChild = { title?: string; disabled?: boolean; "aria-label"?: string; "aria-labelledby"?: string };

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
  const label = given ?? children.props.title;
  if (!label || (!d4 && given === undefined)) return children;
  if (!d4) {
    return hold ? (
      <span className={holdClassName} title={label}>
        {children}
      </span>
    ) : (
      React.cloneElement(children, { title: label })
    );
  }
  // Desligado não recebe o ponteiro: sem `hold`, o motivo continua no `title` do navegador.
  if (!hold && children.props.disabled) return children.props.title ? children : React.cloneElement(children, { title: label });
  const named = children.props["aria-label"] || children.props["aria-labelledby"];
  const child =
    children.props.title || (!hold && !named)
      ? React.cloneElement(children, { title: undefined, ...(hold || named ? null : { "aria-label": label }) })
      : children;
  return (
    <RadixTooltip.Provider delayDuration={0} skipDelayDuration={0}>
      <Tooltip>
        <TooltipTrigger>
          {hold ? (
            <span className={cn("d4-tip-hold", holdClassName)} tabIndex={0}>
              {child}
            </span>
          ) : (
            child
          )}
        </TooltipTrigger>
        <TooltipContent side={side} sideOffset={8} arrow={false}>
          {label}
        </TooltipContent>
      </Tooltip>
    </RadixTooltip.Provider>
  );
}
