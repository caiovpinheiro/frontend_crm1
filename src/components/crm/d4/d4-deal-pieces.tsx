import type * as React from "react";
import {
  IconAlertTriangle,
  IconChevronDown,
  IconCircleX,
  IconDots,
  IconHourglass,
  IconPlus,
  IconTrophy,
  IconUser,
} from "@tabler/icons-react";

import { D4Tip } from "@/components/crm/d4/d4-tip";
import { cn } from "@/lib/utils";

import { D4Avatar } from "./d4-avatar";
import {
  closedLabelD4,
  firstNameD4,
  formatBrlD4,
  readableOnD4,
  splitTagsD4,
  staleLabelD4,
} from "./format";

export type D4Tone = "neutral" | "info" | "success" | "warning" | "danger" | "ai";

/** Selo de status: sempre texto, com ícone ou bolinha (status nunca só por cor). */
export function D4Badge({
  tone = "neutral",
  icon,
  children,
  className,
}: {
  tone?: D4Tone;
  icon?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span className={cn("d4-badge", className)} data-d4-tone={tone === "neutral" ? undefined : tone}>
      {icon}
      {children}
    </span>
  );
}

export interface D4DealStatus {
  /** Negócio aberto e parado (K08). Com `staleDays`, mostra os dias. */
  stale?: boolean;
  /** Dias parado na etapa (K08). */
  staleDays?: number | null;
  /** Próxima ação vencida (K08). */
  overdue?: boolean;
  /** Ganho (K12). Com `wonAt`, mostra a data. */
  won?: boolean;
  /** Data do ganho (K12). */
  wonAt?: Date | string | null;
  /** Perdido: `null` sem motivo, texto com motivo (K12). `undefined` = não perdido. */
  lostReason?: string | null;
}

/**
 * K08 + K12 — os mesmos selos em card, linha, fila e cabeçalho de negócio:
 * "Parado há 12 d" (aviso), "Ação vencida" (erro), "Ganho · 08/12", "Perdido · Preço".
 * Negócio fechado não mostra alertas.
 */
export function D4DealBadges({
  status,
  now,
  className,
}: {
  status: D4DealStatus;
  now?: Date;
  className?: string;
}) {
  const won = !!status.won || status.wonAt != null;
  const lost = !won && status.lostReason !== undefined;
  const open = !won && !lost;
  const items: React.ReactNode[] = [];
  const stale = !!status.stale || (status.staleDays != null && status.staleDays > 0);
  if (open && stale) {
    items.push(
      <D4Badge key="stale" tone="warning" icon={<IconHourglass aria-hidden="true" />}>
        {staleLabelD4(status.staleDays)}
      </D4Badge>,
    );
  }
  if (open && status.overdue) {
    items.push(
      <D4Badge key="overdue" tone="danger" icon={<IconAlertTriangle aria-hidden="true" />}>
        Ação vencida
      </D4Badge>,
    );
  }
  if (won) {
    items.push(
      <D4Badge key="won" tone="success" icon={<IconTrophy aria-hidden="true" />}>
        {closedLabelD4({ won: status.wonAt ?? null }, now)}
      </D4Badge>,
    );
  } else if (lost) {
    items.push(
      <D4Badge key="lost" icon={<IconCircleX aria-hidden="true" />}>
        {closedLabelD4({ lostReason: status.lostReason ?? null }, now)}
      </D4Badge>,
    );
  }
  if (!items.length) return null;
  return <div className={cn("d4-badges", className)}>{items}</div>;
}

/** Posição da cor da etapa: 1–4 dos tokens da D4 (repete após a 4ª), ganho ou perdido. */
export type D4StageTone = number | "won" | "lost";

function stageTone(tone: D4StageTone): string {
  if (tone === "won" || tone === "lost") return tone;
  return String(((Math.max(1, tone) - 1) % 4) + 1);
}

/**
 * K06 — a mesma pílula de etapa em todas as telas. Com `onMove`, ganha a seta e
 * abre o menu "Mover de etapa" (o menu é da tela).
 */
export function D4StagePill({
  name,
  tone,
  onMove,
  expanded,
  trigger = false,
  className,
}: {
  name: string;
  tone: D4StageTone;
  onMove?: (event: React.MouseEvent<HTMLButtonElement>) => void;
  expanded?: boolean;
  /**
   * Só o visual (com a seta), para ir DENTRO do botão de um menu que já
   * existe (o botão de fora tem o clique e o aria). Evita botão em botão.
   */
  trigger?: boolean;
  className?: string;
}) {
  const content = (
    <>
      <span className="d4-sdot" aria-hidden="true" />
      <span>{name}</span>
    </>
  );
  if (trigger) {
    return (
      <span className={cn("d4-btn d4-stage", className)} data-si={stageTone(tone)} title="Mover de etapa">
        <span className="d4-sr">Etapa: </span>
        {content}
        <span className="d4-sr">. Mover de etapa</span>
        <IconChevronDown aria-hidden="true" />
      </span>
    );
  }
  if (!onMove) {
    return (
      <span className={cn("d4-btn d4-stage", className)} data-variant="ghost" data-si={stageTone(tone)}>
        <span className="d4-sr">Etapa: </span>
        {content}
      </span>
    );
  }
  return (
    <button
      type="button"
      className={cn("d4-btn d4-stage", className)}
      data-si={stageTone(tone)}
      onClick={onMove}
      aria-haspopup="menu"
      aria-expanded={expanded ?? false}
      title="Mover de etapa"
    >
      <span className="d4-sr">Etapa: </span>
      {content}
      <span className="d4-sr">. Mover de etapa</span>
      <IconChevronDown aria-hidden="true" />
    </button>
  );
}

/**
 * K07 — responsável: avatar de 24 px e primeiro nome, editável em card, linha,
 * fila e cabeçalho. O nome completo fica na dica e no menu de troca.
 */
export function D4OwnerPill({
  name,
  imageUrl,
  onChange,
  expanded,
  trigger = false,
  className,
  bot = false,
}: {
  name: string;
  imageUrl?: string | null;
  onChange?: (event: React.MouseEvent<HTMLButtonElement>) => void;
  expanded?: boolean;
  /** Só o visual (com a seta), para ir dentro do botão de um popover existente (é o botão que tem a dica com o nome). */
  trigger?: boolean;
  className?: string;
  /** Responsável é agente de IA: o avatar de IA (o mesmo do cabeçalho da conversa). */
  bot?: boolean;
}) {
  const first = firstNameD4(name) || name;
  if (trigger) {
    return (
      <span className={cn("d4-btn d4-owner", className)}>
        <D4Avatar size="xs" name={name} imageUrl={imageUrl} bot={bot} srLabel={false} />
        <span className="d4-sr">Responsável: </span>
        <span>{first}</span>
        {first !== name ? <span className="d4-sr"> ({name})</span> : null}
        <span className="d4-sr">. Trocar</span>
        <IconChevronDown aria-hidden="true" />
      </span>
    );
  }
  return (
    <button
      type="button"
      className={cn("d4-btn d4-owner", className)}
      onClick={onChange}
      disabled={!onChange}
      aria-haspopup={onChange ? "menu" : undefined}
      aria-expanded={onChange ? (expanded ?? false) : undefined}
      title={name}
    >
      <D4Avatar size="xs" name={name} imageUrl={imageUrl} bot={bot} srLabel={false} />
      <span className="d4-sr">Responsável: </span>
      <span>{first}</span>
      {first !== name ? <span className="d4-sr"> ({name})</span> : null}
      {onChange ? (
        <>
          <span className="d4-sr">. Trocar</span>
          <IconChevronDown aria-hidden="true" />
        </>
      ) : null}
    </button>
  );
}

/**
 * K07 sem responsável: a mesma pílula, com o avatar vazio (círculo cinza com o ícone
 * de pessoa) que o protótipo usa para "Sem responsável" (d4-q1.js, `avatar(null)`) no
 * lugar do avatar. O card do Kanban do protótipo não tem estado vazio (todo negócio
 * tem dono); o X de antes lia como "remover". Só o visual, para ir dentro do botão do
 * popover de responsável (a ação e a permissão são as dele).
 */
export function D4OwnerEmptyPill({ className }: { className?: string }) {
  return (
    <span className={cn("d4-btn d4-owner", className)} data-empty="" title="Sem responsável">
      <span className="d4-owner-none" aria-hidden="true">
        <IconUser />
      </span>
      <span>Sem responsável</span>
      <span className="d4-sr">. Escolher</span>
      <IconChevronDown aria-hidden="true" />
    </span>
  );
}

/** Cor de tag da paleta D4 (`--tag-*`). */
export type D4TagColor =
  | "azul"
  | "rosa"
  | "verde"
  | "vermelho"
  | "ceu"
  | "magenta"
  | "cinza"
  | "ambar";

export interface D4TagItem {
  id: string;
  name: string;
  /** Cor da paleta D4 ou a cor cadastrada da tag (`#rrggbb`). */
  color?: D4TagColor | string | null;
}

const D4_TAG_COLORS = new Set<string>([
  "azul", "rosa", "verde", "vermelho", "ceu", "magenta", "cinza", "ambar",
]);

/** `title`: dica do chip (padrão: o nome da tag). */
export function D4Tag({ tag, title }: { tag: D4TagItem; title?: string }) {
  const color = tag.color ?? "azul";
  if (D4_TAG_COLORS.has(color)) {
    return (
      <span className="d4-tag" data-d4-tc={color} title={title ?? tag.name}>
        {tag.name}
      </span>
    );
  }
  // Cor cadastrada na tag: fundo sólido, texto escuro ou claro pelo contraste.
  const fg = readableOnD4(color);
  return (
    <span
      className="d4-tag"
      data-d4-tc=""
      data-d4-fg={fg ?? undefined}
      title={title ?? tag.name}
      style={fg ? ({ "--d4-tc": color } as React.CSSProperties) : undefined}
    >
      {tag.name}
    </span>
  );
}

/**
 * K11 — até 2 tags e "+N" em card, linha e fila (todas na lateral: `all`).
 * Botão "+" em todo lugar onde as tags aparecem.
 */
export function D4DealTags({
  tags,
  all = false,
  onManage,
  className,
}: {
  tags: readonly D4TagItem[];
  all?: boolean;
  onManage?: (event: React.MouseEvent<HTMLButtonElement>) => void;
  className?: string;
}) {
  const { visible, hidden } = all ? { visible: [...tags], hidden: 0 } : splitTagsD4(tags);
  const label = tags.length ? "Gerenciar tags" : "Adicionar tag";
  return (
    <div className={cn("d4-tags", className)}>
      {!tags.length && all ? <span className="d4-meta">Sem tags</span> : null}
      {visible.map((t) => (
        <D4Tag key={t.id} tag={t} />
      ))}
      {hidden ? (
        <span className="d4-meta">
          +{hidden}
          <span className="d4-sr"> tags</span>
        </span>
      ) : null}
      {onManage ? (
        <D4Tip>
          <button
            type="button"
            className="d4-btn"
            data-variant="icon"
            onClick={onManage}
            aria-haspopup="menu"
            aria-label={label}
            title={label}
          >
            <IconPlus aria-hidden="true" />
          </button>
        </D4Tip>
      ) : null}
    </div>
  );
}

/** K13 — a linha "produto · valor" em card, linha (coluna Negócio) e fila. */
export function D4ProductValue({
  product,
  value,
  className,
}: {
  product?: string | null;
  value?: number | null;
  className?: string;
}) {
  return (
    <div className={cn("d4-deal-row", className)}>
      <span className="d4-deal-prod">{product || <span className="d4-meta">Sem produto</span>}</span>
      {value ? (
        <strong className="d4-deal-value">{formatBrlD4(value)}</strong>
      ) : (
        <span className="d4-meta">Sem valor</span>
      )}
    </div>
  );
}

/** K09 — o mesmo contador azul junto da prévia, em todas as listas. */
export function D4UnreadCount({ count, className }: { count: number; className?: string }) {
  if (count <= 0) return null;
  return (
    <span className={cn("d4-count", className)}>
      {count > 99 ? "99+" : count}
      <span className="d4-sr"> {count === 1 ? "mensagem não lida" : "mensagens não lidas"}</span>
    </span>
  );
}

/**
 * K15 — todo botão "⋯" se chama "Mais ações", com o alvo no nome acessível
 * ("Mais ações de Implantação CRM"). Itens de ganho, perda e reabrir na mesma
 * ordem em todos os menus (ver `D4_DEAL_MENU_ORDER`).
 */
export function D4MoreActionsButton({
  target,
  onClick,
  expanded,
  className,
}: {
  target?: string;
  onClick?: (event: React.MouseEvent<HTMLButtonElement>) => void;
  expanded?: boolean;
  className?: string;
}) {
  const label = target ? `Mais ações de ${target}` : "Mais ações";
  return (
    <D4Tip>
      <button
        type="button"
        className={cn("d4-btn", className)}
        data-variant="icon"
        onClick={onClick}
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={expanded ?? false}
        title="Mais ações"
      >
        <IconDots aria-hidden="true" />
      </button>
    </D4Tip>
  );
}

/**
 * Matriz de ações (d4-canonicos.html, "Onde fica cada ação"): o mesmo menu
 * "⋯ Mais ações" do negócio nos cinco lugares, nesta ordem; excluir sempre por
 * último. Etapa, responsável e tags ficam à vista, fora do menu.
 */
export const D4_DEAL_MENU_ORDER = [
  "Abrir negócio",
  "Marcar como ganho",
  "Marcar como perdido",
  "Reabrir negócio",
  "Duplicar",
  "Excluir",
] as const;
