"use client";

import * as React from "react";
import * as RadixTooltip from "@radix-ui/react-tooltip";

import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";

/**
 * Dica D4 de botão de ícone (protótipo `data-tip`): troca o `title=` nativo.
 * Visual em d4-pieces.css (`[data-d4-tip]`): sem seta e sem atraso. Na
 * interface atual devolve o `title` de sempre, sem mudar nada.
 * O nome acessível continua no `aria-label` do botão.
 */
export function D4Tip({
  label,
  side = "top",
  children,
}: {
  label: string;
  side?: "top" | "right" | "bottom" | "left";
  children: React.ReactElement<{ title?: string }>;
}) {
  const d4 = useUiD4Active();
  if (!d4) return React.cloneElement(children, { title: label });
  return (
    <RadixTooltip.Provider delayDuration={0} skipDelayDuration={0}>
      <Tooltip>
        <TooltipTrigger>{children}</TooltipTrigger>
        <TooltipContent side={side} sideOffset={8} arrow={false}>
          {label}
        </TooltipContent>
      </Tooltip>
    </RadixTooltip.Provider>
  );
}
