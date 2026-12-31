"use client";

/**
 * Peças da ficha lateral da nova interface (D4), usadas pela ficha do contato
 * (Inbox) e pelo painel do negócio (Pipeline). Protótipo: `.aside`, `.b-dhero`,
 * `.blk` e `.kv`. São só desenho: não buscam, não gravam e não guardam estado
 * (aberto/fechado, aba e visão vêm de quem usa). CSS: `d4-ficha.css`; o miolo do
 * cartão azul segue nas regras `.d4-hero*` de `d4-pieces.css`.
 */
import * as React from "react";
import {
  IconAlertTriangle,
  IconArrowLeft,
  IconChevronDown,
  IconChevronUp,
  IconCircleX,
  IconGripVertical,
  IconLayoutList,
  IconSparkles,
  IconX,
} from "@tabler/icons-react";

import { D4Tip } from "@/components/crm/d4/d4-tip";
import { cn } from "@/lib/utils";

import { D4DealBadges } from "./d4-deal-pieces";
import { formatBrlD4, type D4FunnelStage } from "./format";

/* ───────── Botões da ficha ───────── */

/** Botão só com ícone (fechar, recolher, editar, configurar). 32 px; 44 px no toque. */
export function D4FichaButton({
  label,
  title,
  className,
  children,
  ...props
}: Omit<React.ComponentPropsWithRef<"button">, "aria-label"> & { label: string }) {
  return (
    <D4Tip>
      <button
        type="button"
        aria-label={label}
        title={title ?? label}
        className={cn("d4-btn d4-ficha-btn", className)}
        data-variant="icon"
        {...props}
      >
        {children}
      </button>
    </D4Tip>
  );
}

/* ───────── Cartão azul do negócio ───────── */

/** Cor da etapa no cartão: 1 a 4 na ordem do funil, ou `won`/`lost`. */
export function d4DealTone(status: string | null | undefined, stageIndex: number): string {
  const s = (status ?? "OPEN").toUpperCase();
  if (s === "WON") return "won";
  if (s === "LOST") return "lost";
  return String((Math.max(0, stageIndex) % 4) + 1);
}

export interface D4DealHeroProps {
  /** `d4DealTone(status, indice)`. */
  tone: string;
  /** Sem título, o cartão não tem cabeçalho (página do negócio: título na página). */
  title?: string;
  titleId?: string;
  /** "#101 · Vendas B2B · Etapa 2 de 3", numa linha própria abaixo do título. */
  caption?: React.ReactNode;
  /** Mostra "Voltar" à esquerda do título, na mesma linha. */
  onBack?: () => void;
  /** Botões do negócio (mais ações, fixar…), antes de Recolher e Fechar. */
  actions?: React.ReactNode;
  /** Mostra Recolher/Expandir; recolhido, o cartão fica só com título e legenda. */
  onToggleCollapsed?: () => void;
  collapsed?: boolean;
  /** Nome do botão de recolher, nos dois estados. */
  collapseLabel?: string;
  expandLabel?: string;
  /** Mostra Fechar, sempre o último botão. */
  onClose?: () => void;
  closeLabel?: string;
  className?: string;
  children?: React.ReactNode;
}

/**
 * Cartão azul do negócio (protótipo `.b-dhero`): no topo, a linha de botões (Voltar à
 * esquerda; ⋯, fixar, recolher e Fechar à direita); embaixo, o título em até 2 linhas
 * (inteiro no `title`) e a legenda.
 */
export function D4DealHero({
  tone,
  title,
  titleId,
  caption,
  onBack,
  actions,
  onToggleCollapsed,
  collapsed = false,
  collapseLabel = "Recolher cabeçalho",
  expandLabel = "Expandir cabeçalho",
  onClose,
  closeLabel = "Fechar painel do negócio",
  className,
  children,
}: D4DealHeroProps) {
  const toggleLabel = collapsed ? expandLabel : collapseLabel;
  const tools = !!(onBack || actions || onToggleCollapsed || onClose);
  return (
    <header className={cn("d4-hero", className)} data-si={tone} data-d4-in-page={title ? undefined : ""}>
      {tools ? (
        <div className="d4-hero-tools">
          {onBack ? (
            <D4FichaButton label="Voltar" className="d4-hero-back" onClick={onBack}>
              <IconArrowLeft aria-hidden />
            </D4FichaButton>
          ) : null}
          {actions || onToggleCollapsed || onClose ? (
            <div className="d4-hero-acts">
              {actions}
              {onToggleCollapsed ? (
                <D4FichaButton label={toggleLabel} aria-expanded={!collapsed} onClick={onToggleCollapsed}>
                  {collapsed ? <IconChevronDown aria-hidden /> : <IconChevronUp aria-hidden />}
                </D4FichaButton>
              ) : null}
              {onClose ? (
                <D4FichaButton label={closeLabel} title="Fechar" onClick={onClose}>
                  <IconX aria-hidden />
                </D4FichaButton>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}
      {title ? (
        <div className="d4-hero-top">
          <h2 id={titleId} className="d4-hero-title" title={title}>
            {title}
          </h2>
          {caption ? <p className="d4-hero-cap">{caption}</p> : null}
        </div>
      ) : null}
      {collapsed ? null : children}
    </header>
  );
}

export interface D4DealHeroFact {
  label: string;
  value: React.ReactNode;
  /** Linha inteira. */
  wide?: boolean;
  title?: string;
  /** As etiquetas ficam numa linha só. */
  tags?: boolean;
}

/** Miolo do cartão: etapa e responsável, valor, faixa do funil e dados. */
export function D4DealHeroBody({
  stage,
  stageLabel,
  owner,
  value,
  segments = [],
  stageIndex,
  status,
  pipelineName,
  probability,
  tags,
  facts = [],
}: {
  /** Botão que troca a etapa; sem ele aparece só o nome (`stageLabel`). */
  stage?: React.ReactNode;
  stageLabel: string;
  owner?: React.ReactNode;
  value?: number | null;
  /** Etapas na ordem do funil. */
  segments?: readonly D4FunnelStage[];
  stageIndex: number;
  status?: string | null;
  pipelineName?: string | null;
  /** "% de probabilidade" ao lado do valor. Só quando a API devolver; sem ela, só o valor. */
  probability?: number | null;
  /** Faixa de etiquetas do negócio (chips e "+"), no fim do cartão. */
  tags?: React.ReactNode;
  facts?: readonly D4DealHeroFact[];
}) {
  const lost = (status ?? "").toUpperCase() === "LOST";
  return (
    <>
      <div className="d4-hero-line">
        <div className="d4-hero-stage">
          {stage ?? (
            <span className="d4-hero-stage-static">
              <span className="d4-sdot" aria-hidden="true" />
              <span>{stageLabel}</span>
            </span>
          )}
        </div>
        {owner ? <div className="d4-hero-own">{owner}</div> : null}
      </div>
      <p className="d4-hero-val">
        <strong>{value && value > 0 ? formatBrlD4(value) : "Sem valor definido"}</strong>
        {probability != null ? <span className="d4-hero-prob">{probability}% de probabilidade</span> : null}
      </p>
      {segments.length > 0 ? (
        <ol className="d4-hero-progress" aria-label={`Progresso no funil ${pipelineName ?? ""}`.trim()}>
          {segments.map((seg, i) => {
            // Protótipo: "Perdido" não é passo do caminho; só entra se o negócio está lá.
            if (seg.isLost && i !== stageIndex) return null;
            const state = i === stageIndex ? "current" : !lost && i < stageIndex ? "done" : "todo";
            return (
              <li key={seg.id} data-state={state} aria-current={state === "current" ? "step" : undefined} title={seg.name}>
                <span className="d4-sr">
                  {seg.name}
                  {state === "done" ? " (concluída)" : ""}
                </span>
              </li>
            );
          })}
        </ol>
      ) : null}
      {facts.length > 0 ? (
        <dl className="d4-hero-kv">
          {facts.map((f) => (
            <div key={f.label} data-wide={f.wide ? "" : undefined}>
              <dt>{f.label}</dt>
              <dd className={f.tags ? "d4-hero-tags" : undefined} title={f.title}>
                {f.value}
              </dd>
            </div>
          ))}
        </dl>
      ) : null}
      {tags ? <div className="d4-hero-tagrow">{tags}</div> : null}
    </>
  );
}

/** Aviso "Motivo da perda", logo abaixo do cartão. Sem motivo, não aparece. */
export function D4DealLostNote({ reason }: { reason?: string | null }) {
  const text = reason?.trim();
  if (!text) return null;
  return (
    <div className="d4-callout" data-d4-tone="danger" role="note">
      <IconCircleX aria-hidden />
      <div>
        <p className="d4-callout-title">Motivo da perda</p>
        <p className="d4-callout-text">{text}</p>
      </div>
    </div>
  );
}

/* ───────── Cartão do negócio: a mesma peça na Inbox, na página do negócio e no Flow ───────── */

export interface D4DealCardProps {
  /** OPEN, WON ou LOST: cor da etapa, selos e aviso da perda. */
  status?: string | null;
  /** Posição da etapa atual em `segments` (-1 sem funil carregado). */
  stageIndex: number;
  /** Sem título, o cartão mostra só o miolo (página do negócio: título no cabeçalho da página). */
  title?: string;
  titleId?: string;
  caption?: React.ReactNode;
  onBack?: () => void;
  /** ⋯ e fixar, antes do Fechar. */
  actions?: React.ReactNode;
  /** Mostra só botões, título e legenda; quem recolhe e abre é o ⋯. */
  collapsed?: boolean;
  onClose?: () => void;
  closeLabel?: string;
  /** Selos de ganho/perda dentro do cartão. Na página do negócio eles ficam no cabeçalho da página. */
  badges?: boolean;
  /** Botão que troca a etapa; sem ele aparece só o nome. */
  stage?: React.ReactNode;
  stageLabel: string;
  owner?: React.ReactNode;
  value?: number | null;
  /** Só quando a API devolver a probabilidade da etapa. */
  probability?: number | null;
  segments?: readonly D4FunnelStage[];
  pipelineName?: string | null;
  /** Etiquetas do negócio (chips e "+"). */
  tags?: React.ReactNode;
  /** Motivo da perda: aviso logo abaixo do cartão. */
  lostReason?: string | null;
}

/**
 * Cartão azul do negócio (protótipo `heroBody`): botões no topo, título e legenda, etapa
 * com o responsável, valor, faixa do funil e etiquetas. Só desenho: etapa, responsável e
 * etiquetas chegam prontos de quem usa, com as mesmas chamadas e permissões de antes.
 */
export function D4DealCard({
  status,
  stageIndex,
  title,
  titleId,
  caption,
  onBack,
  actions,
  collapsed,
  onClose,
  closeLabel,
  badges = true,
  stage,
  stageLabel,
  owner,
  value,
  probability,
  segments = [],
  pipelineName,
  tags,
  lostReason,
}: D4DealCardProps) {
  const st = (status ?? "OPEN").toUpperCase();
  return (
    <>
      <D4DealHero
        tone={d4DealTone(st, stageIndex)}
        title={title}
        titleId={titleId}
        caption={caption}
        onBack={onBack}
        actions={actions}
        collapsed={collapsed}
        onClose={onClose}
        closeLabel={closeLabel}
      >
        {/* O motivo da perda fica no aviso logo abaixo do cartão. */}
        {badges ? <D4DealBadges status={{ won: st === "WON", lostReason: st === "LOST" ? null : undefined }} /> : null}
        <D4DealHeroBody
          stage={stage}
          stageLabel={stageLabel}
          owner={owner}
          value={value}
          probability={probability}
          segments={segments}
          stageIndex={stageIndex}
          status={st}
          pipelineName={pipelineName}
          tags={tags}
        />
      </D4DealHero>
      <D4DealLostNote reason={st === "LOST" ? lostReason : null} />
    </>
  );
}

/* ───────── Campos do negócio (protótipo `.f1-rows`) ───────── */

/** Lista de campos: uma linha por campo, rótulo em cima e valor embaixo, com o lápis à direita. `compact`: rótulo ao lado do valor. */
export function D4FichaFields({ id, label, view, children }: { id?: string; label?: string; view?: D4FichaView; children: React.ReactNode }) {
  return (
    <dl id={id} className="d4-ficha-flds" data-view={view === "compact" ? view : undefined} aria-label={label}>
      {children}
    </dl>
  );
}

export function D4FichaField({
  label,
  required = false,
  empty = false,
  icon,
  children,
}: {
  label: string;
  /** Ícone do tipo antes do rótulo (só a página do negócio, protótipo `.f1-sec-side .f1-k`). */
  icon?: React.ReactNode;
  /** Asterisco no rótulo. Só quando a API disser que o campo é obrigatório. */
  required?: boolean;
  empty?: boolean;
  children: React.ReactNode;
}) {
  // Obrigatório sem valor: a linha fica com o fundo de aviso (protótipo `.f1-row[data-missing]`).
  return (
    <div className="d4-ficha-fld" data-empty={empty ? "" : undefined} data-missing={required && empty ? "" : undefined}>
      <dt>
        {icon ? (
          <span className="d4-ficha-fld-ic" aria-hidden>
            {icon}
          </span>
        ) : null}
        <span>{label}</span>
        {required ? (
          <>
            <span className="d4-ficha-req" aria-hidden="true">
              *
            </span>
            <span className="d4-sr"> (obrigatório)</span>
          </>
        ) : null}
      </dt>
      <dd>{children}</dd>
    </div>
  );
}

/** Aviso acima das linhas (protótipo `.f1-alert`). Painel compacto (`ix`): "Falta preencher: X" ou "Faltam 2: X, Y";
 *  página do negócio (`side`): "1 campo obrigatório sem valor: X" ou "2 campos obrigatórios sem valor: X, Y". Sem pendência, não aparece. */
export function D4FichaMissingAlert({ labels, variant = "ix" }: { labels: readonly string[]; variant?: "ix" | "side" }) {
  if (labels.length === 0) return null;
  const lead =
    variant === "side"
      ? labels.length === 1
        ? "1 campo obrigatório sem valor: "
        : `${labels.length} campos obrigatórios sem valor: `
      : labels.length === 1
        ? "Falta preencher: "
        : `Faltam ${labels.length}: `;
  return (
    <p className="d4-ficha-alert" role="status">
      <IconAlertTriangle aria-hidden />
      <span>
        {lead}
        {labels.join(", ")}
      </span>
    </p>
  );
}

/** "Mais N campos" / "Mostrar menos": abre e fecha os campos que ficam fora do painel. */
export function D4FichaMore({
  hidden,
  open,
  onToggle,
  controls,
}: {
  hidden: number;
  open: boolean;
  onToggle: () => void;
  controls?: string;
}) {
  return (
    <button
      type="button"
      className="d4-ficha-morebtn"
      aria-expanded={open}
      aria-controls={open ? controls : undefined}
      onClick={onToggle}
    >
      {open ? <IconChevronUp aria-hidden /> : <IconChevronDown aria-hidden />}
      <span>{open ? "Mostrar menos" : hidden === 1 ? "Mais 1 campo" : `Mais ${hidden} campos`}</span>
    </button>
  );
}

/* ───────── Cabeçalho de pessoa (`.aside-head`) ───────── */

/** Avatar, nome e linha de apoio, com os botões na mesma linha. */
export function D4FichaHead({
  avatar,
  title,
  titleId,
  meta,
  actions,
  onClose,
  closeLabel = "Fechar painel do contato",
}: {
  avatar?: React.ReactNode;
  title: string;
  titleId?: string;
  meta?: React.ReactNode;
  actions?: React.ReactNode;
  onClose?: () => void;
  closeLabel?: string;
}) {
  return (
    <header className="d4-ficha-head">
      {avatar}
      <div className="d4-ficha-id">
        <h2 id={titleId} title={title}>
          {title}
        </h2>
        {meta ? <p>{meta}</p> : null}
      </div>
      {actions || onClose ? (
        <div className="d4-ficha-acts">
          {actions}
          {onClose ? (
            <D4FichaButton label={closeLabel} title="Fechar" onClick={onClose}>
              <IconX aria-hidden />
            </D4FichaButton>
          ) : null}
        </div>
      ) : null}
    </header>
  );
}

/* ───────── Perfil/Produto e visão foco/compacta ───────── */

export type D4FichaView = "focus" | "compact";

/** Barra da ficha: abas em segmentado e, à direita, a troca de visão. */
export function D4FichaTabs<T extends string>({
  items,
  value,
  onChange,
  label,
  view,
  onViewChange,
}: {
  items: readonly { value: T; label: string; icon?: React.ReactNode }[];
  value: T;
  onChange: (value: T) => void;
  label: string;
  view?: D4FichaView;
  onViewChange?: (view: D4FichaView) => void;
}) {
  return (
    <nav className="d4-ficha-bar" aria-label={label}>
      <div className="d4-ficha-seg" data-grow="">
        {items.map((item) => (
          <button
            key={item.value}
            type="button"
            data-d4-part="side-tab"
            aria-pressed={item.value === value}
            onClick={() => onChange(item.value)}
          >
            {item.icon}
            <span>{item.label}</span>
          </button>
        ))}
      </div>
      {view && onViewChange ? (
        <div className="d4-ficha-seg" role="group" aria-label="Visão dos campos">
          <D4Tip>
            <button type="button" aria-label="Visão foco" title="Visão foco" aria-pressed={view === "focus"} onClick={() => onViewChange("focus")}>
              <IconSparkles aria-hidden />
            </button>
          </D4Tip>
          <D4Tip>
            <button type="button" aria-label="Visão compacta" title="Visão compacta" aria-pressed={view === "compact"} onClick={() => onViewChange("compact")}>
              <IconLayoutList aria-hidden />
            </button>
          </D4Tip>
        </div>
      ) : null}
    </nav>
  );
}

/* ───────── Bloco (`.blk`) ───────── */

export interface D4FichaBlockProps {
  title: string;
  icon?: React.ReactNode;
  /** Ao lado do título (ex.: "#12"); pode ter botões. */
  meta?: React.ReactNode;
  /** Botões à direita. */
  actions?: React.ReactNode;
  /** Linha de resumo abaixo do título (ex.: "3 de 8 preenchidos"). */
  summary?: React.ReactNode;
  /** Com `onToggle`, o título recolhe e abre o bloco. */
  open?: boolean;
  onToggle?: () => void;
  /** Alça de arrastar: `provided.dragHandleProps`. */
  dragHandleProps?: React.HTMLAttributes<HTMLElement> | null;
  className?: string;
  children?: React.ReactNode;
}

/** Bloco da ficha: título com ícone, recolher, ações e o conteúdo. */
export function D4FichaBlock({
  title,
  icon,
  meta,
  actions,
  summary,
  open = true,
  onToggle,
  dragHandleProps,
  className,
  children,
}: D4FichaBlockProps) {
  const id = React.useId();
  const text = (
    <>
      {icon ? (
        <span className="d4-ficha-ic" aria-hidden>
          {icon}
        </span>
      ) : null}
      <span id={`${id}-t`}>{title}</span>
    </>
  );
  return (
    <section className={cn("d4-ficha-blk", className)} aria-labelledby={`${id}-t`}>
      <div className="d4-ficha-blk-head">
        {dragHandleProps ? (
          <span {...dragHandleProps} className="d4-ficha-grip" aria-label={`Arrastar seção ${title}`} title="Arrastar para mudar a ordem">
            <IconGripVertical aria-hidden />
          </span>
        ) : null}
        <h2>
          {onToggle ? (
            <button type="button" onClick={onToggle} aria-expanded={open} aria-controls={open ? `${id}-c` : undefined}>
              {text}
              <IconChevronDown className="d4-ficha-chev" data-open={open || undefined} aria-hidden />
            </button>
          ) : (
            text
          )}
        </h2>
        {meta ? <div className="d4-ficha-meta">{meta}</div> : null}
        {actions ? <div className="d4-ficha-acts">{actions}</div> : null}
      </div>
      {summary ? <p className="d4-ficha-sum">{summary}</p> : null}
      {open ? (
        <div id={`${id}-c`} className="d4-ficha-c">
          {children}
        </div>
      ) : null}
    </section>
  );
}

/** "3 de 8 preenchidos" (protótipo `.f1-count`). */
export function d4FilledSummary(filled: number, total: number): string {
  return `${filled} de ${total} ${filled === 1 ? "preenchido" : "preenchidos"}`;
}

/* ───────── Linhas rótulo/valor (`.kv`) ───────── */

/** Lista de linhas. `focus`: duas colunas, rótulo em cima; `compact`: uma linha por campo. */
export function D4FichaList({
  view = "focus",
  className,
  children,
}: {
  view?: D4FichaView;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <dl className={cn("d4-ficha-kv", className)} data-view={view}>
      {children}
    </dl>
  );
}

export function D4FichaRow({
  label,
  badge,
  wide = false,
  empty = false,
  children,
}: {
  label: string;
  /** Selo ao lado do rótulo (`D4PendingBadge`); o valor fica "—". */
  badge?: React.ReactNode;
  /** Na visão foco, ocupa a linha inteira. */
  wide?: boolean;
  /** Valor ausente: texto apagado. */
  empty?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div data-wide={wide ? "" : undefined}>
      <dt data-badge={badge ? "" : undefined}>
        {label}
        {badge ? <> {badge}</> : null}
      </dt>
      <dd data-empty={empty ? "" : undefined}>{children}</dd>
    </div>
  );
}

/** Valor longo (mais de 18 letras, ou e-mail) pede a linha inteira. */
export function d4FichaWide(value: string | null | undefined): boolean {
  return !!value && (value.length > 18 || value.includes("@"));
}

/** Selo de destaque condicional; as cores vêm da regra do campo. */
export function D4FichaHighlight({ label, bg, fg, border }: { label: string; bg: string; fg: string; border: string }) {
  return (
    <span className="d4-ficha-hl" style={{ backgroundColor: bg, color: fg, boxShadow: `inset 0 0 0 1px ${border}` }}>
      {label}
    </span>
  );
}
