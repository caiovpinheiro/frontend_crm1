"use client";

import * as React from "react";
import Link from "next/link";
import { IconArrowLeft, IconRefresh } from "@tabler/icons-react";

import { D4AutoTip } from "@/components/crm/d4/d4-auto-tip";
import { D4Cmdk } from "@/components/crm/d4/d4-cmdk";
import { D4_HEADER_LAYOUT, d4HeaderFitsTight, d4HeaderLines, d4HeaderNeed, fitD4Header } from "@/components/crm/d4/d4-page-header-layout";
import { D4Tip } from "@/components/crm/d4/d4-tip";
import { D4ActiveFiltersSlot } from "@/components/crm/d4-active-filters";
import { usePublishStickyChromeHeight, PAGE_HEADER_STICKY_ATTR } from "@/components/crm/page-header";
import { cn } from "@/lib/utils";

/**
 * Cabeçalho padrão: as posições são fixas, a tela só entrega o conteúdo de cada uma.
 * Esquerda: título · `selector` · `summary` · `search` · `filters` · `shortcuts`.
 * Direita: `views` · busca geral (a peça desenha) · `refresh` · `secondary` · `primary` · `menu`.
 * Embaixo, na largura toda: `tabs`.
 */
export interface D4HeaderStandard {
  /** Ex.: funil. */
  selector?: React.ReactNode;
  /** Resumo em pílula: um item por número. `leadOnly`: numa linha só, mostra só o primeiro (os outros ficam na dica). */
  summary?: { items: React.ReactNode[]; filtered?: boolean; leadOnly?: boolean };
  /** Linha embaixo do título no celular; no computador quem fala é a pílula. */
  phoneSubtitle?: React.ReactNode;
  /** Busca da tela, com o botão de filtros junto (`SearchFilterBar`). */
  search?: React.ReactNode;
  /** Outros filtros: período, filtros salvos. */
  filters?: React.ReactNode;
  /** Atalhos (pílulas). No celular não aparecem aqui: a tela põe os dela embaixo. */
  shortcuts?: React.ReactNode;
  /** Troca de visualização. */
  views?: React.ReactNode;
  /** Só onde a tela já sabe se atualizar. */
  refresh?: {
    label: string;
    onRefresh: () => void;
    refreshing: boolean;
    status: string;
    /** Texto da dica quando diz mais que o nome (ex.: a hora da última atualização). */
    tip?: string;
    disabled?: boolean;
  };
  /** Ações secundárias (botões com ícone e nome; marque com `data-d4-sec`). */
  secondary?: React.ReactNode;
  primary?: React.ReactNode;
  /** Menu ⋯, sempre o último. */
  menu?: React.ReactNode;
  /** Só no celular: respiro (px) embaixo da linha do título, o mesmo que a tela tinha antes do cabeçalho padrão. */
  phoneGap?: 8 | 16;
  /**
   * Janela com menos de 1360: busca e filtros numa segunda linha quando não cabem folgados, em vez de recolher. Só para
   * tela cujo protótipo tem essa faixa.
   */
  narrowSplit?: boolean;
  /** Abas de seção (`D4SectionTabs`): faixa própria embaixo do cabeçalho. */
  tabs?: React.ReactNode;
}

export interface D4PageHeaderProps {
  /** Cabeçalho padrão. Com ele, os lugares antigos abaixo (de `subtitle` a `secondaryAction`) não valem. */
  standard?: D4HeaderStandard;
  title: React.ReactNode;
  /** Resumo ou contagem ao lado do título ("12 contatos"). */
  subtitle?: React.ReactNode;
  /** Frase que explica a tela: vira dica do título e texto para o leitor de tela (não ocupa lugar). */
  hint?: string;
  /**
   * Voltar à página pai. `text`: seta + nome da página escrito (protótipo `.m2-back`, "← Campanhas");
   * sem `text`, só a seta. `className`: classe extra do link.
   */
  back?: { href: string; label: string; text?: boolean; className?: string };
  /** Ao lado do título (ex.: seletor de funil). */
  accessory?: React.ReactNode;
  /** Acessório encostado no fim da área do título. */
  accessoryEnd?: boolean;
  /** No celular o acessório ocupa o resto da linha e pode rolar. */
  accessoryFills?: boolean;
  /** Busca (com Filtrar). Cresce até o máximo do protótipo. */
  center?: React.ReactNode;
  /** Busca global da tela (reservada: só aparece se vier conteúdo). */
  globalSearch?: React.ReactNode;
  /** Seletor de período. */
  period?: React.ReactNode;
  /** Outros botões, antes dos modos e do ⋯ (viram ícone em largura média). */
  tools?: React.ReactNode;
  /** Modos de visão (segmentado, ex.: Kanban · Flow · Lista). */
  modes?: React.ReactNode;
  /** Extras livres, depois dos modos. */
  extras?: React.ReactNode;
  /**
   * Abas da tela (a tela traz o próprio `role="tablist"`): na linha do título em telas
   * largas (>= 1280); abaixo disso, numa linha própria que rola. Só existe com conteúdo.
   */
  tabs?: React.ReactNode;
  /** Menu ⋯. */
  menu?: React.ReactNode;
  /** Ação primária (sempre a última). */
  primary?: React.ReactNode;
  /** Ação extra reservada (ex.: "Nova conversa"): só aparece se vier conteúdo. */
  secondaryAction?: React.ReactNode;
  /** Etiquetas de filtros ativos aparecem sozinhas numa linha embaixo; sem etiqueta, a linha não existe. */
  as?: "header" | "div";
  className?: string;
  /** Marca o cabeçalho como o fixo da página (padrão: sim). */
  sticky?: boolean;
  /**
   * Cabeçalho de detalhe (protótipo `.m1-a-head`: editor de fluxo, editor do agente): título em cima e
   * `subtitle` (selos, gatilho, números) numa linha própria embaixo; botões na ordem
   * ferramentas · ação primária · ⋯ (ex.: Simular · Salvar · ⋯).
   */
  detail?: boolean;
}

function has(node: React.ReactNode): boolean {
  return node !== null && node !== undefined && node !== false && node !== "";
}

/**
 * Cabeçalho padrão (posições fixas): `standard` (ver `D4HeaderStandard`). É o que toda tela nova deve usar.
 *
 * Lugares antigos: title, subtitle, hint (frase → dica), back{href,label}, accessory (seletor, ex.: funil), accessoryEnd, accessoryFills,
 * center (busca + Filtrar), globalSearch, period, tools, modes, extras, tabs, menu, primary,
 * secondaryAction, as, className, sticky, detail (título em cima, resumo embaixo). Lugar sem conteúdo não existe.
 *
 * Cabeçalho de página da nova interface (protótipo `.page-head`): numa linha só no
 * computador — [voltar] título + resumo + acessório, abas, e à direita busca, período,
 * botões, ⋯ e a ação primária por último. Lugar sem conteúdo não existe (sem
 * altura nem largura reservada). No celular: título e ⋯/ação na mesma linha, busca
 * e período na seguinte. As etiquetas de filtros ativos vão numa linha embaixo,
 * só quando houver (`D4ActiveFiltersSlot`).
 */
export function D4PageHeader(props: D4PageHeaderProps) {
  return props.standard ? <StandardHeader {...props} standard={props.standard} /> : <SlotsHeader {...props} />;
}

/** Voltar: seta com o nome da página ou só a seta. */
function BackLink({ back }: { back: NonNullable<D4PageHeaderProps["back"]> }) {
  const link = (
    <Link
      href={back.href}
      className={cn("d4-btn d4-ph-back", back.className)}
      data-variant={back.text ? "ghost" : "icon"}
      data-text={back.text ? "" : undefined}
      aria-label={`Voltar para ${back.label}`}
    >
      <IconArrowLeft aria-hidden />
      {back.text ? <span>{back.label}</span> : null}
    </Link>
  );
  return back.text ? link : <D4Tip label={`Voltar para ${back.label}`}>{link}</D4Tip>;
}

/** Mede e aperta o cabeçalho padrão (d4-page-header-layout.ts). No celular não age: lá quem arruma é o CSS. */
function useHeaderFit(ref: React.RefObject<HTMLElement | null>, leadOnly: boolean, narrowSplit: boolean) {
  const observer = React.useRef<ResizeObserver | null>(null);
  const seen = React.useRef(new WeakSet<Element>());
  const lead = React.useRef(leadOnly);
  const split = React.useRef(narrowSplit);
  const lines = React.useRef<1 | 2 | undefined>(undefined);
  // a cada desenho: o conteúdo (número, nome do funil, contagem de filtros) pode ter mudado de largura
  React.useLayoutEffect(() => {
    const root = ref.current;
    if (!root || typeof ResizeObserver === "undefined") return;
    lead.current = leadOnly;
    split.current = narrowSplit;
    const fit = () => {
      if (!root.clientWidth || window.innerWidth <= 760) return;
      lines.current = d4HeaderLines(window.innerWidth, root.clientWidth, {
        need: () => d4HeaderNeed(root),
        fitsTight: (spare) => d4HeaderFitsTight(root, spare),
        narrowSplit: split.current,
        was: lines.current,
      });
      fitD4Header(root, { lines: lines.current, leadOnly: lead.current });
    };
    fit();
    observer.current ??= new ResizeObserver(fit);
    for (const el of [root, ...root.querySelectorAll(".d4-ph-id > *, .d4-ph-find > *, .d4-sfb > *, .d4-ph-modes > *, .d4-ph-do > *")]) {
      if (seen.current.has(el)) continue;
      seen.current.add(el);
      observer.current.observe(el);
    }
  });
  React.useEffect(
    () => () => {
      observer.current?.disconnect();
      observer.current = null;
      seen.current = new WeakSet();
    },
    [],
  );
}

function StandardHeader({ title, hint, back, standard, as: Tag = "div", className, sticky = true }: D4PageHeaderProps & { standard: D4HeaderStandard }) {
  const { selector, summary, phoneSubtitle, search, filters, shortcuts, views, refresh, secondary, primary, menu, tabs, phoneGap, narrowSplit } = standard;
  const ref = React.useRef<HTMLDivElement>(null);
  usePublishStickyChromeHeight(ref);
  useHeaderFit(ref, Boolean(summary?.leadOnly), Boolean(narrowSplit));
  const [row, setRow] = React.useState<HTMLElement | null>(null);
  const stickyAttr = sticky ? { [PAGE_HEADER_STICKY_ATTR]: "" } : {};
  const items = summary?.items.filter(has) ?? [];

  return (
    <D4ActiveFiltersSlot.Provider value={row}>
      <Tag
        ref={ref as React.Ref<never>}
        {...stickyAttr}
        className={cn("d4-ph d4-std", className)}
        data-d4-layout={D4_HEADER_LAYOUT}
        data-d4-phgap={phoneGap}
        data-d4-lines={D4_HEADER_LAYOUT === "duas" ? "2" : "1"}
      >
        <div className="d4-ph-main">
          <div className="d4-ph-id">
            {back ? <BackLink back={back} /> : null}
            <h1 className="d4-page-title d4-ph-title" title={hint}>
              {title}
            </h1>
            {hint ? <p className="d4-sr">{hint}</p> : null}
            {has(phoneSubtitle) ? <p className="d4-ph-sub">{phoneSubtitle}</p> : null}
            {has(selector) ? <div className="d4-ph-acc">{selector}</div> : null}
            {items.length ? (
              <p className="d4-psum" data-f={summary?.filtered ? "" : undefined} aria-live="polite">
                {items.map((item, i) => (
                  <span key={i} className="d4-psum-i">
                    {i ? <span className="d4-sr">, </span> : null}
                    {item}
                  </span>
                ))}
              </p>
            ) : null}
          </div>
          <div className="d4-ph-bar">
            {has(search) || has(filters) || has(shortcuts) ? (
              <div className="d4-ph-find">
                {has(search) ? <div className="d4-ph-search">{search}</div> : null}
                {filters}
                {has(shortcuts) ? <div className="d4-ph-chips">{shortcuts}</div> : null}
              </div>
            ) : null}
            {has(views) ? <div className="d4-ph-modes">{views}</div> : null}
            <div className="d4-ph-do">
              <D4Cmdk variant={D4_HEADER_LAYOUT === "duas" ? "box" : "icon"} />
              {refresh ? (
                <>
                  <D4Tip label={refresh.tip ?? refresh.label}>
                    <button
                      type="button"
                      className="d4-btn"
                      data-variant="icon"
                      aria-label={refresh.label}
                      onClick={refresh.onRefresh}
                      disabled={refresh.refreshing || refresh.disabled}
                    >
                      <IconRefresh aria-hidden className={refresh.refreshing ? "animate-spin" : undefined} />
                    </button>
                  </D4Tip>
                  <span className="d4-sr" role="status">{refresh.refreshing ? refresh.status : ""}</span>
                </>
              ) : null}
              {secondary}
              {primary}
              {menu}
            </div>
          </div>
          {has(tabs) ? <div className="d4-ph-tabs">{tabs}</div> : null}
        </div>
        <div ref={setRow} className="d4-factive-row" />
        <D4AutoTip root={ref} />
      </Tag>
    </D4ActiveFiltersSlot.Provider>
  );
}

/** Lugares antigos: telas que ainda não passaram para o cabeçalho padrão, detalhes, configurações e administração. */
function SlotsHeader({
  title,
  subtitle,
  hint,
  back,
  accessory,
  accessoryEnd = false,
  accessoryFills = false,
  center,
  globalSearch,
  period,
  tools,
  modes,
  extras,
  tabs,
  menu,
  primary,
  secondaryAction,
  as: Tag = "div",
  className,
  sticky = true,
  detail = false,
}: D4PageHeaderProps) {
  const ref = React.useRef<HTMLDivElement>(null);
  usePublishStickyChromeHeight(ref);
  const [row, setRow] = React.useState<HTMLElement | null>(null);
  const hasFind = has(globalSearch) || has(center) || has(period);
  const hasModes = has(modes);
  const hasDo = has(tools) || has(extras) || has(secondaryAction) || has(menu) || has(primary);
  const stickyAttr = sticky ? { [PAGE_HEADER_STICKY_ATTR]: "" } : {};

  return (
    <D4ActiveFiltersSlot.Provider value={row}>
      <Tag ref={ref as React.Ref<never>} {...stickyAttr} className={cn("d4-ph", className)} data-d4-detail={detail ? "" : undefined}>
        <div className="d4-ph-main">
          <div className="d4-ph-id" data-fills={accessoryFills ? "" : undefined}>
            {back ? <BackLink back={back} /> : null}
            {detail ? (
              <div className="d4-ph-hm">
                <h1 className="d4-page-title d4-ph-title" title={hint}>
                  {title}
                </h1>
                {hint ? <p className="d4-sr">{hint}</p> : null}
                {has(subtitle) ? <div className="d4-ph-sub">{subtitle}</div> : null}
              </div>
            ) : (
              <>
                <h1 className="d4-page-title d4-ph-title" title={hint}>
                  {title}
                </h1>
                {hint ? <p className="d4-sr">{hint}</p> : null}
                {has(subtitle) ? <p className="d4-ph-sub">{subtitle}</p> : null}
              </>
            )}
            {has(accessory) ? (
              <div className="d4-ph-acc" data-end={accessoryEnd ? "" : undefined} data-fills={accessoryFills ? "" : undefined}>
                {accessory}
              </div>
            ) : null}
          </div>
          {has(tabs) ? <div className="d4-ph-tabs">{tabs}</div> : null}
          {hasFind || hasDo || hasModes ? (
            <div className="d4-ph-bar">
              {hasFind ? (
                <div className="d4-ph-find">
                  {has(globalSearch) ? <div className="d4-ph-global">{globalSearch}</div> : null}
                  {has(center) ? <div className="d4-ph-search">{center}</div> : null}
                  {period}
                </div>
              ) : null}
              {hasModes ? <div className="d4-ph-modes">{modes}</div> : null}
              {hasDo ? (
                <div className="d4-ph-do">
                  {tools}
                  {extras}
                  {secondaryAction}
                  {detail ? primary : menu}
                  {detail ? menu : primary}
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
        <div ref={setRow} className="d4-factive-row" />
      </Tag>
    </D4ActiveFiltersSlot.Provider>
  );
}
