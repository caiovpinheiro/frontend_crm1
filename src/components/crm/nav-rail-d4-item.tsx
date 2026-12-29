"use client";

import Link from "next/link";
import * as React from "react";
import * as DropdownPrimitive from "@radix-ui/react-dropdown-menu";
import { ChevronRight } from "lucide-react";

import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { RailGroup, RailLink } from "@/lib/nav-rail-structure";

/**
 * Peças da barra lateral na nova interface (D4): destino (com rótulo, só ícone
 * ou linha) e grupo com submenu flutuante. O nome acessível é sempre o rótulo;
 * o contador vai em texto para leitor de tela.
 */
export type RailItemLayout = "label" | "icon" | "row";

type RailIcon = React.ComponentType<{ size?: number; strokeWidth?: number; "aria-hidden"?: boolean }>;

export interface RailAlert {
  count: number;
  pulse: boolean;
  /** O que o contador conta, no singular e no plural. */
  noun: readonly [string, string];
}

const countText = ({ count, noun }: RailAlert) => `${count} ${noun[count === 1 ? 0 : 1]}`;

function Mark({ alert }: { alert: RailAlert }) {
  if (alert.count > 0) {
    return (
      <span className="d4-count" aria-hidden="true">
        {alert.count > 99 ? "99+" : alert.count}
      </span>
    );
  }
  return alert.pulse ? <span className="d4-rail-dot" aria-hidden="true" /> : null;
}

function Face({ icon: Icon, title, alert }: { icon: RailIcon; title: string; alert: RailAlert }) {
  return (
    <>
      <span className="d4-rail-ic">
        <Icon size={22} strokeWidth={1.75} aria-hidden />
        <Mark alert={alert} />
      </span>
      <span className="d4-rail-label">
        {title}
        {alert.count > 0 ? <span className="d4-sr">, {countText(alert)}</span> : null}
      </span>
    </>
  );
}

/** Dica ao lado da barra, para o que está sem rótulo à vista. */
function RailTip({ label, children }: { label: string; children: React.ReactElement }) {
  return (
    <Tooltip>
      <TooltipTrigger>{children}</TooltipTrigger>
      <TooltipContent side="right" sideOffset={10} arrow={false}>
        {label}
      </TooltipContent>
    </Tooltip>
  );
}

const tipText = (title: string, alert: RailAlert) => (alert.count > 0 ? `${title} · ${countText(alert)}` : title);

export function NavRailD4Item({
  href,
  title,
  icon,
  active,
  alert,
  layout = "label",
  ...rest
}: {
  href: string;
  title: string;
  icon: RailIcon;
  active: boolean;
  alert: RailAlert;
  layout?: RailItemLayout;
} & Omit<React.HTMLAttributes<HTMLAnchorElement>, "title">) {
  const link = (
    <Link
      {...rest}
      href={href}
      prefetch={false}
      aria-current={active ? "page" : undefined}
      data-active={active ? "" : undefined}
      className="d4-rail-item"
      data-layout={layout}
    >
      <Face icon={icon} title={title} alert={alert} />
    </Link>
  );
  return layout === "icon" ? <RailTip label={tipText(title, alert)}>{link}</RailTip> : link;
}

/** Botão da barra que não navega (status do agente, sino). */
export function NavRailD4Button({
  title,
  icon,
  iconColor,
  layout,
  alert = { count: 0, pulse: false, noun: ["", ""] },
  ...rest
}: {
  title: string;
  icon: RailIcon;
  iconColor?: string;
  layout: "icon" | "row";
  alert?: RailAlert;
} & Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "title">) {
  const button = (
    <button
      {...rest}
      type="button"
      className="d4-rail-item"
      data-layout={layout}
      style={iconColor ? ({ "--d4-rail-ic": iconColor } as React.CSSProperties) : undefined}
    >
      <Face icon={icon} title={title} alert={alert} />
    </button>
  );
  return layout === "icon" ? <RailTip label={tipText(title, alert)}>{button}</RailTip> : button;
}

/**
 * Grupo recolhido num ícone. Abre por clique, Enter, Espaço, ↓ ou →; fecha ao
 * escolher, com Esc, ← ou clique fora. Um por vez (o Radix fecha o anterior).
 */
export function NavRailD4Group({
  group,
  activeKey,
  alertOf,
}: {
  group: RailGroup;
  activeKey: string | null;
  alertOf: (link: RailLink) => RailAlert;
}) {
  const [open, setOpen] = React.useState(false);
  const [tip, setTip] = React.useState(false);
  /** Escolher com o mouse não devolve o foco ao ícone (a dica reapareceria). */
  const byPointer = React.useRef(false);

  const alerts = group.links.map(alertOf);
  const alert: RailAlert = {
    count: alerts.reduce((n, a) => n + a.count, 0),
    pulse: alerts.some((a) => a.pulse),
    noun: alerts.find((a) => a.count > 0)?.noun ?? ["não lida", "não lidas"],
  };
  const active = group.links.some((l) => l.key === activeKey);
  /** Com o submenu aberto não há dica, nem guardada para depois de fechar. */
  const toggle = (next: boolean) => {
    setOpen(next);
    setTip(false);
  };

  return (
    <DropdownPrimitive.Root open={open} onOpenChange={toggle} modal={false}>
      <Tooltip open={tip && !open} onOpenChange={(next) => setTip(next && !open)}>
        <TooltipTrigger>
          <DropdownPrimitive.Trigger asChild>
            <button
              type="button"
              className="d4-rail-item"
              data-layout="icon"
              data-active={active ? "" : undefined}
              onKeyDown={(e) => {
                if (e.key !== "ArrowRight") return;
                e.preventDefault();
                toggle(true);
              }}
            >
              <Face icon={group.icon} title={group.title} alert={alert} />
              <ChevronRight className="d4-rail-more" size={10} strokeWidth={2.5} aria-hidden />
              {active ? <span className="d4-sr">, contém a página atual</span> : null}
            </button>
          </DropdownPrimitive.Trigger>
        </TooltipTrigger>
        <TooltipContent side="right" sideOffset={10} arrow={false}>
          {tipText(group.title, alert)}
        </TooltipContent>
      </Tooltip>
      <DropdownPrimitive.Portal>
        <DropdownPrimitive.Content
          side="right"
          align="start"
          sideOffset={12}
          collisionPadding={12}
          loop
          className="d4-menu d4-rail-menu"
          onPointerDownCapture={() => {
            byPointer.current = true;
          }}
          onKeyDown={(e) => {
            byPointer.current = false;
            if (e.key !== "ArrowLeft") return;
            e.preventDefault();
            toggle(false);
          }}
          onCloseAutoFocus={(e) => {
            if (byPointer.current) e.preventDefault();
            byPointer.current = false;
          }}
        >
          <DropdownPrimitive.Label className="d4-rail-menu-h">{group.title}</DropdownPrimitive.Label>
          {group.links.map((link, i) => (
            <DropdownPrimitive.Item key={link.key} asChild>
              <Link
                href={link.href}
                prefetch={false}
                className="d4-menu-item"
                aria-current={link.key === activeKey ? "page" : undefined}
              >
                <link.icon size={20} strokeWidth={1.75} aria-hidden />
                <span className="d4-menu-t">
                  <span>{link.title}</span>
                  <span className="d4-menu-d">{link.description}</span>
                </span>
                {alerts[i].count > 0 ? (
                  <>
                    <Mark alert={alerts[i]} />
                    <span className="d4-sr">, {countText(alerts[i])}</span>
                  </>
                ) : (
                  <Mark alert={alerts[i]} />
                )}
              </Link>
            </DropdownPrimitive.Item>
          ))}
        </DropdownPrimitive.Content>
      </DropdownPrimitive.Portal>
    </DropdownPrimitive.Root>
  );
}
