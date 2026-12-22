"use client";

import { useSyncExternalStore } from "react";

import { d4Scale } from "@/lib/ui-variant";

function subscribe(onChange: () => void) {
  window.addEventListener("resize", onChange);
  return () => window.removeEventListener("resize", onChange);
}

/** Desktop típico: o SSR/hidratação aposta em desktop (ver `useIsDesktop`). */
const getServerSnapshot = () => 1280;

const getLayoutSnapshot = () => Math.round(window.innerWidth / d4Scale());

/** Largura da janela em px de layout (dentro da escala da D4), reativa ao
 *  resize; na interface atual é a própria largura da janela. */
export function useLayoutViewportWidth(): number {
  return useSyncExternalStore(subscribe, getLayoutSnapshot, getServerSnapshot);
}

/** Escala da D4 (`--d-scale`) reativa ao resize; 1 no servidor e na interface atual. */
export function useD4Scale(): number {
  return useSyncExternalStore(subscribe, d4Scale, () => 1);
}

/** NavRail recolhida / expandida (`--nav-rail-w`, publicado pelo `NavRailV2`). */
export const NAV_RAIL_COLLAPSED_PX = 72;
export const NAV_RAIL_EXPANDED_PX = 220;
/** Nova interface (D4), por modo (`html.ui-d4[data-nav-mode]` em globals-v2.css). */
const NAV_RAIL_D4_PX: Record<string, number> = { hybrid: 84, compact: 64, expanded: 232 };

function subscribeNavRail(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-nav-expanded", "data-nav-mode"],
  });
  return () => observer.disconnect();
}

const getNavRailSnapshot = () =>
  NAV_RAIL_D4_PX[document.documentElement.dataset.navMode ?? ""] ??
  (document.documentElement.dataset.navExpanded === "true"
    ? NAV_RAIL_EXPANDED_PX
    : NAV_RAIL_COLLAPSED_PX);

/** Largura atual da NavRail em px (a preferência do usuário muda a área útil). */
export function useNavRailWidth(): number {
  return useSyncExternalStore(
    subscribeNavRail,
    getNavRailSnapshot,
    () => NAV_RAIL_COLLAPSED_PX,
  );
}
