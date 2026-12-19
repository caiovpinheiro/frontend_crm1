"use client";

import * as React from "react";

import { NavRailD4Group, NavRailD4Item, type RailAlert } from "@/components/crm/nav-rail-d4-item";
import type { NavRailMode } from "@/hooks/use-nav-rail-mode";
import { inboxPrefetchIntentProps } from "@/lib/inbox-prefetch-intent";
import { activeRailKey, type RailLink, type RailStructure } from "@/lib/nav-rail-structure";

/**
 * Miolo da barra lateral na nova interface (D4): operação diária em cima e, após
 * o fio, os grupos. Recolhida, cada grupo é um ícone com submenu (ou o próprio
 * destino, quando só há um); expandida, tudo aparece por extenso.
 */
export function NavRailD4List({
  structure,
  mode,
  pathname,
  alertOf,
}: {
  structure: RailStructure;
  mode: NavRailMode;
  pathname: string;
  alertOf: (link: RailLink) => RailAlert;
}) {
  const { primary, groups } = structure;
  const activeKey = activeRailKey(pathname, [...primary, ...groups.flatMap((g) => g.links)]);

  const item = (link: RailLink, layout: "label" | "icon" | "row") => (
    <NavRailD4Item
      key={link.key}
      href={link.href}
      title={link.title}
      icon={link.icon}
      active={link.key === activeKey}
      alert={alertOf(link)}
      layout={layout}
      {...inboxPrefetchIntentProps(link.href)}
    />
  );

  if (mode === "expanded") {
    return (
      <>
        <div className="d4-rail-zone">{primary.map((l) => item(l, "row"))}</div>
        {groups.map((g) => (
          <div key={g.id} className="d4-rail-zone" role="group" aria-label={g.title}>
            <p className="d4-rail-h" aria-hidden="true">
              {g.title}
            </p>
            {g.links.map((l) => item(l, "row"))}
          </div>
        ))}
      </>
    );
  }
  return (
    <>
      <div className="d4-rail-zone">{primary.map((l) => item(l, mode === "compact" ? "icon" : "label"))}</div>
      {groups.length > 0 ? (
        <div className="d4-rail-zone">
          {groups.map((g) =>
            g.links.length === 1 ? (
              item(g.links[0], "icon")
            ) : (
              <NavRailD4Group key={g.id} group={g} activeKey={activeKey} alertOf={alertOf} />
            ),
          )}
        </div>
      ) : null}
    </>
  );
}
