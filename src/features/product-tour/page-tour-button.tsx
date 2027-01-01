"use client";

import { useState } from "react";
import { CircleHelp, Play } from "lucide-react";

import { D4Tip } from "@/components/crm/d4/d4-tip";
import {
  pageActionsMenuItemClass,
  pageActionsMenuPanelClass,
} from "@/components/crm/page-toolbar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";
import { cn } from "@/lib/utils";

import { hasTour } from "./tour-registry";
import { startPageTour } from "./start-tour";

/**
 * Gatilho discreto de ajuda no header. Não inicia o tour sozinho:
 * o Driver.js só roda depois de "Fazer tour desta página".
 */
export function PageTourButton({
  tourId,
  size = "md",
}: {
  tourId: string;
  size?: "sm" | "md";
}) {
  const [open, setOpen] = useState(false);
  const d4 = useUiD4Active();

  if (!hasTour(tourId)) return null;

  const label = tourId.startsWith("bwipo-keeps")
    ? "Fazer tour do Keeps"
    : "Fazer tour desta página";

  const trigger = (
    <DropdownMenuTrigger
      aria-label="Ajuda desta página"
      data-variant={d4 ? "icon" : undefined}
      className={d4 ? "d4-btn" : cn(
        "flex shrink-0 items-center justify-center rounded-full border transition-colors",
        size === "sm" ? "size-8" : "size-10",
        open
          ? "border-primary bg-primary text-primary-foreground"
          : "border-border bg-card text-muted-foreground hover:text-foreground",
      )}
    >
      <CircleHelp className="size-4" aria-hidden="true" />
    </DropdownMenuTrigger>
  );

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      {d4 ? <D4Tip label="Ajuda desta página">{trigger}</D4Tip> : trigger}
      <DropdownMenuContent
        align="end"
        className={cn(pageActionsMenuPanelClass, "w-max min-w-[12.5rem] p-0 py-1.5")}
      >
        <DropdownMenuLabel className="px-3 pb-0.5 pt-1 font-display text-[11px] font-semibold text-muted-foreground">
          Ajuda
        </DropdownMenuLabel>
        <DropdownMenuItem
          className={pageActionsMenuItemClass()}
          onClick={() => {
            // Fecha o menu antes do overlay do Driver.js.
            setOpen(false);
            window.setTimeout(() => startPageTour(tourId), 60);
          }}
        >
          <Play className="size-3.5 fill-current" aria-hidden="true" />
          {label}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
