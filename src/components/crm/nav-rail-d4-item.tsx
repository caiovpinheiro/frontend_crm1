"use client";

import Link from "next/link";
import type { ComponentType, HTMLAttributes } from "react";

/**
 * Item da barra lateral recolhida na nova interface (D4): ícone numa pílula,
 * contador no canto da pílula e rótulo embaixo (protótipo d4.html .rail-item,
 * variação "a"). O nome acessível é o rótulo; o contador vai em texto para
 * leitor de tela, como no protótipo.
 */
export function NavRailD4Item({
  href,
  title,
  icon: Icon,
  active,
  count,
  countNoun = ["não lida", "não lidas"],
  pulse,
  intentProps,
}: {
  href: string;
  title: string;
  icon: ComponentType<{ size?: number; "aria-hidden"?: boolean }>;
  active: boolean;
  count: number;
  /** O que o contador conta, no singular e no plural (leitor de tela). */
  countNoun?: readonly [string, string];
  pulse: boolean;
  intentProps?: HTMLAttributes<HTMLAnchorElement>;
}) {
  return (
    <Link
      href={href}
      prefetch={false}
      aria-current={active ? "page" : undefined}
      {...intentProps}
      className="d4-rail-item"
    >
      <span className="d4-rail-pill">
        <Icon size={20} aria-hidden />
        {count > 0 ? (
          <span className="d4-count" aria-hidden="true">
            {count > 99 ? "99+" : count}
          </span>
        ) : pulse ? (
          <span className="d4-rail-dot" aria-hidden="true" />
        ) : null}
      </span>
      <span className="d4-rail-label">
        {title}
        {count > 0 ? (
          <span className="d4-sr">
            , {count} {countNoun[count === 1 ? 0 : 1]}
          </span>
        ) : null}
      </span>
    </Link>
  );
}
