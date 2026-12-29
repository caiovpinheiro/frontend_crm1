"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";

import { D4Skeleton } from "./d4-skeleton";
import "@/styles/d4-carregamento.css";

/** Desenho do esqueleto que ocupa o lugar do "B" girando na nova interface. */
export type D4LoadingKind = "list" | "cards" | "form" | "bento" | "board" | "split";

/**
 * Rota → desenho. Vale a primeira linha que casar (a mais específica vem antes);
 * rota fora da tabela usa a lista.
 */
const ROUTE_KINDS: ReadonlyArray<readonly [RegExp, D4LoadingKind]> = [
  [/^\/dashboard$/, "bento"],
  [/^\/campaigns\/(?!new$)[^/]+$/, "bento"],
  [/^\/pipeline\/list$/, "list"],
  [/^\/pipeline\/flow$/, "split"],
  [/^\/pipeline(\/|$)/, "board"],
  [/^\/demands(\/|$)/, "board"],
  [/^\/(inbox|team-chat|bwipo-chat|grupos-whatsapp)(\/|$)/, "split"],
  [/^\/(analytics|ai-agents-v2|automations|bwipo-keeps|campaigns|widgets)(\/|$)/, "cards"],
  [/^\/settings\/(tags|team|custom-fields|email-accounts|tabulations)(\/|$)/, "list"],
  [/^\/settings(\/|$)/, "form"],
];

/** Telas que ainda não têm cabeçalho enquanto carregam: o esqueleto desenha o lugar dele. */
const HEADLESS_ROUTES = /^\/(analytics(\/inbox)?|campaigns\/(?!new$)[^/]+)$/;

const cleanPath = (href: string | null | undefined) => (href ?? "").split(/[?#]/)[0].replace(/(.)\/+$/, "$1");

/** Aceita caminho com query (`/pipeline/list?q=…`). */
export function d4LoadingKind(href: string | null | undefined): D4LoadingKind {
  const path = cleanPath(href);
  return ROUTE_KINDS.find(([route]) => route.test(path))?.[1] ?? "list";
}

const times = (n: number, render: (i: number) => ReactNode) => Array.from({ length: n }, (_, i) => render(i));

/** Lugar do cabeçalho da página: título e busca. */
function PageHead() {
  return (
    <div className="d4-apl-top">
      <D4Skeleton width={180} height={24} />
      <D4Skeleton className="d4-apl-top-find" width={320} height={40} radius={999} />
    </div>
  );
}

/** Topo do cartão das Configurações: ícone, título e texto de apoio. */
function CardHead() {
  return (
    <div className="d4-apl-head">
      <D4Skeleton width={36} height={36} />
      <div className="d4-apl-lines">
        <D4Skeleton width={180} height={16} />
        <D4Skeleton width={260} height={12} />
      </div>
    </div>
  );
}

/** Lista: seis linhas (protótipo `d4-b.js` `listSkeleton`); em Configurações, cartão com as linhas dentro (`d4-s2.js` `skelBody`). */
function ListSkeleton({ inSettings }: { inSettings: boolean }) {
  if (!inSettings) {
    return <div className="d4-apl-list">{times(6, (i) => <D4Skeleton key={i} height={64} />)}</div>;
  }
  return (
    <div className="d4-apl-card">
      <CardHead />
      <div className="d4-apl-rows">
        {times(4, (i) => (
          <div className="d4-apl-row" key={i}>
            <D4Skeleton width={44} height={44} />
            <div className="d4-apl-lines">
              <D4Skeleton width="42%" height={14} />
              <D4Skeleton width="68%" height={12} />
            </div>
            <D4Skeleton width={88} height={32} />
          </div>
        ))}
      </div>
    </div>
  );
}

/** Cartões: protótipo `d4-c2.js` `kBody` (Keeps). */
function CardsSkeleton() {
  return (
    <div className="d4-apl-cards">
      {times(6, (i) => (
        <div className="d4-apl-card" data-size="note" key={i}>
          <D4Skeleton width="62%" height={18} />
          <D4Skeleton height={12} />
          <D4Skeleton width="92%" height={12} />
          <D4Skeleton width={i % 2 ? "40%" : "74%"} height={12} />
          <D4Skeleton width={120} height={24} radius={999} />
        </div>
      ))}
    </div>
  );
}

/** Formulário: protótipo `d4-s1.js` `skeleton` (dois cartões, com três e dois campos). */
function FormSkeleton() {
  return (
    <div className="d4-apl-form">
      {[3, 2].map((fields) => (
        <div className="d4-apl-card" key={fields}>
          <CardHead />
          <div className="d4-apl-rows">
            {times(fields, (i) => <D4Skeleton key={i} width={i % 2 ? "72%" : "100%"} height={40} />)}
          </div>
        </div>
      ))}
    </div>
  );
}

/** Dashboard: protótipo `d4.html` `skBody("bento")`. */
function BentoSkeleton() {
  return (
    <div className="d4-apl-bento">
      <div className="d4-apl-card" data-span="8">
        <D4Skeleton width="42%" height={28} radius={10} />
        <D4Skeleton width="72%" height={14} />
        <D4Skeleton width="50%" height={14} />
        <D4Skeleton width={180} height={40} radius={20} />
      </div>
      <div className="d4-apl-card" data-span="4">
        <D4Skeleton width="50%" height={20} />
        {times(3, (i) => <D4Skeleton key={i} height={40} radius={12} />)}
      </div>
      {times(6, (i) => (
        <div className="d4-apl-card" data-span="4" key={i}>
          <D4Skeleton width="55%" height={14} />
          <D4Skeleton width="70%" height={34} radius={10} />
          <D4Skeleton width="62%" height={12} />
        </div>
      ))}
      <div className="d4-apl-card" data-span="8">
        <D4Skeleton width="30%" height={20} />
        <D4Skeleton height={220} radius={16} />
      </div>
      <div className="d4-apl-card" data-span="4">
        <D4Skeleton width="50%" height={20} />
        <D4Skeleton height={220} radius={16} />
      </div>
    </div>
  );
}

/** Quadro: protótipo `d4-b.js` `boardSkeleton`. Usa as classes do quadro de verdade, para nascer na mesma medida. */
function BoardSkeleton() {
  return (
    <div className="d4-board d4-apl-board gap-3.5">
      {times(4, (i) => (
        <div className="d4-col" key={i}>
          <D4Skeleton height={92} />
          <D4Skeleton height={168} />
          <D4Skeleton height={168} />
          <D4Skeleton height={132} />
        </div>
      ))}
    </div>
  );
}

/** Lista + conversa: protótipo `d4.html` `skBody("split")`. Em espaço estreito (a coluna da lista, celular) fica só a lista. */
function SplitSkeleton() {
  return (
    <div className="d4-apl-split">
      <div className="d4-apl-side">
        <D4Skeleton className="d4-apl-find" height={40} radius={20} />
        {times(5, (i) => (
          <div className="d4-apl-card" data-size="sm" key={i}>
            <D4Skeleton width="60%" height={16} />
            <D4Skeleton width="90%" height={12} />
            <D4Skeleton width="40%" height={12} />
          </div>
        ))}
      </div>
      <div className="d4-apl-conv">
        <div className="d4-apl-card">
          <D4Skeleton width="40%" height={20} />
        </div>
        <div className="d4-apl-thread">
          <D4Skeleton width="46%" height={44} radius={18} />
          <D4Skeleton width="38%" height={44} radius={18} />
          <D4Skeleton className="d4-apl-mine" width="52%" height={44} radius={18} />
        </div>
        <D4Skeleton height={96} radius={24} />
      </div>
    </div>
  );
}

const DRAWINGS: Record<D4LoadingKind, (path: string | null) => ReactNode> = {
  list: (path) => <ListSkeleton inSettings={path?.startsWith("/settings") ?? false} />,
  cards: () => <CardsSkeleton />,
  form: () => <FormSkeleton />,
  bento: () => <BentoSkeleton />,
  board: () => <BoardSkeleton />,
  split: () => <SplitSkeleton />,
};

/**
 * O desenho puro da tela (cabeçalho opcional + corpo), igual no servidor e no
 * cliente: só depende do que recebe. É o que qualquer capa de carregamento da
 * nova interface deve usar, para uma não saltar para a outra.
 */
export function D4LoadingDrawing({ kind, path, head }: { kind: D4LoadingKind; path: string | null; head?: boolean }) {
  return (
    <>
      {head ? <PageHead /> : null}
      {DRAWINGS[kind](path)}
    </>
  );
}

/**
 * Esqueleto que o `AppLoading` põe no lugar do "B"; quem anuncia "Carregando" é ele.
 * Nasce escondido (`hidden`) e só a classe `ui-d4` do `<html>` o mostra
 * (d4-carregamento.css), então já vale na primeira pintura da recarga.
 */
export function D4LoadingSkeleton({ kind, head }: { kind?: D4LoadingKind; head?: boolean }) {
  const pathname = usePathname();
  const resolved = kind ?? d4LoadingKind(pathname);
  return (
    <div className="d4-apl-sk hidden" data-d4-loading={resolved} aria-hidden>
      <D4LoadingDrawing kind={resolved} path={pathname} head={head ?? HEADLESS_ROUTES.test(cleanPath(pathname))} />
    </div>
  );
}
