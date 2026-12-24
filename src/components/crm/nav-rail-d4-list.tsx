"use client";

import * as React from "react";
import {
  IconApps,
  IconBolt,
  IconLayoutGrid,
  IconLayoutKanban,
  IconListCheck,
  IconMessageCircle,
  IconMessages,
  IconUsers,
} from "@tabler/icons-react";

import { NavRailD4Item, type RailAlert } from "@/components/crm/nav-rail-d4-item";
import { D4NavPop } from "@/components/crm/d4/d4-nav-pop";
import { NavMoreTiles } from "@/components/crm/nav-d4-panels";
import type { NavRailMode } from "@/hooks/use-nav-rail-mode";
import { inboxPrefetchIntentProps } from "@/lib/inbox-prefetch-intent";
import { activeRailKey, allRailLinks, type RailLink, type RailStructure } from "@/lib/nav-rail-structure";

/** Ícones do protótipo (kit/icons.js) para os sete destinos; o resto usa o do catálogo. */
const PROTO_ICON: Record<string, RailLink["icon"] | typeof IconApps> = {
  dashboard: IconLayoutGrid,
  pipeline: IconLayoutKanban,
  inbox: IconMessageCircle,
  contacts: IconUsers,
  activities: IconListCheck,
  "team-chat": IconMessages,
  automations: IconBolt,
};

/**
 * Miolo da barra lateral na nova interface (D4), protótipo variação A: os sete
 * destinos do dia a dia e "Mais", que abre os demais em blocos (#dlg-mais).
 * Recolhida, ícone sobre rótulo (compacta: só ícone); expandida, em linha.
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
  const more = groups.flatMap((g) => g.links);
  const activeKey = activeRailKey(pathname, allRailLinks(structure));
  const [moreOpen, setMoreOpen] = React.useState(false);
  const layout = mode === "expanded" ? "row" : mode === "compact" ? "icon" : "label";
  // "Mais" acende fora dos sete destinos (protótipo markNav) e avisa se algum bloco tem pendência.
  const moreActive = !primary.some((l) => l.key === activeKey);
  const morePending = more.some((l) => {
    const a = alertOf(l);
    return a.count > 0 || a.pulse;
  });

  return (
    <>
      <div className="d4-rail-zone">
        {primary.map((link) => (
          <NavRailD4Item
            key={link.key}
            href={link.href}
            title={link.title}
            icon={PROTO_ICON[link.key] ?? link.icon}
            active={link.key === activeKey}
            alert={alertOf(link)}
            layout={layout}
            {...inboxPrefetchIntentProps(link.href)}
          />
        ))}
        <button
          type="button"
          className="d4-rail-item"
          data-layout={layout}
          data-active={moreActive ? "" : undefined}
          aria-current={moreActive ? "true" : undefined}
          aria-haspopup="dialog"
          aria-expanded={moreOpen}
          onClick={() => setMoreOpen((v) => !v)}
        >
          <span className="d4-rail-ic">
            <IconApps size={20} strokeWidth={2} aria-hidden />
            {morePending ? <span className="d4-rail-dot" aria-hidden="true" /> : null}
          </span>
          <span className="d4-rail-label">
            Mais
            {morePending ? <span className="d4-sr">, há pendências</span> : null}
          </span>
        </button>
      </div>
      {moreOpen ? (
        <D4NavPop kind="more" title="Mais" onClose={() => setMoreOpen(false)}>
          <NavMoreTiles
            pathname={pathname}
            onNavigate={() => setMoreOpen(false)}
            tiles={more.map((l) => ({ key: l.key, title: l.title, href: l.href, icon: l.icon, count: alertOf(l).count }))}
          />
        </D4NavPop>
      ) : null}
    </>
  );
}
