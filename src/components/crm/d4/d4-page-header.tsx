"use client";

import * as React from "react";
import Link from "next/link";
import { IconArrowLeft, IconChevronLeft } from "@tabler/icons-react";

import { D4ActiveFiltersSlot } from "@/components/crm/d4-active-filters";
import { usePublishStickyChromeHeight, PAGE_HEADER_STICKY_ATTR } from "@/components/crm/page-header";
import { cn } from "@/lib/utils";

export interface D4PageHeaderProps {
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
 * API: title, subtitle, hint (frase → dica), back{href,label}, accessory (seletor, ex.: funil), accessoryEnd, accessoryFills,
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
export function D4PageHeader({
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
            {back?.text ? (
              <Link href={back.href} className={cn("d4-btn d4-ph-back", back.className)} data-variant="ghost" data-text="" aria-label={`Voltar para ${back.label}`}>
                <IconArrowLeft aria-hidden />
                <span>{back.label}</span>
              </Link>
            ) : back ? (
              <Link href={back.href} className={cn("d4-btn d4-ph-back", back.className)} data-variant="icon" aria-label={`Voltar para ${back.label}`}>
                <IconChevronLeft aria-hidden />
              </Link>
            ) : null}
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
