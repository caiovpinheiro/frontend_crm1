"use client";

/**
 * Bwipo Keeps na nova interface (D4) — protótipo d4-c2.js (`keepsPage`, `kCard`) / d4-c2.css (.c2-k*).
 * Só apresentação: notas, pastas, categorias, arrastar, importar e o editor continuam na página
 * (`client-page.tsx`) com as mesmas chamadas da clássica.
 *
 * O CRM não tem notas da equipe, vínculo com negócio/contato nem link de nota: "Compartilhadas",
 * "Copiar link" e "Compartilhar com a equipe" ficam no lugar do protótipo, desligados (dado pendente).
 * O que o CRM tem e o protótipo não desenha fica perto: Lixeira (chip), Favoritar (no ⋯),
 * filtro de cor, Keeps/Categorias (no cabeçalho; no celular, no ⋯) e Importar (no ⋯ do cabeçalho).
 */
import type { PointerEvent as ReactPointerEvent, ReactNode } from "react";
import {
  IconArchive,
  IconArrowBackUp,
  IconCopy,
  IconDots,
  IconFolders,
  IconLayoutGrid,
  IconLink,
  IconLock,
  IconPalette,
  IconPaperclip,
  IconPencil,
  IconPin,
  IconPinFilled,
  IconPlus,
  IconSearch,
  IconStar,
  IconTrash,
  IconUsers,
} from "@tabler/icons-react";

import { D4Tip } from "@/components/crm/d4/d4-tip";
import { D4Avatar, D4Badge, D4Menu, type D4MenuItem } from "@/components/crm/d4";
import { checklistFromDoc, checklistToDoc } from "@/features/keeps/keep-checklist";
import { KEEP_COLOR_LABELS, KEEP_NOTE_COLORS, isKeepCategoryColor } from "@/features/keeps/colors";
import { keepPreviewText } from "@/features/keeps/preview";
import type { KeepDoc, KeepNote } from "@/features/keeps/types";

/** Chips do protótipo + a Lixeira do CRM. */
export type KeepsChipD4 = "all" | "pinned" | "lists" | "archive" | "trash";

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** "agora", "há 5 min", "há 2 h", "há 3 dias", depois a data. */
export function keepWhen(iso: string, now = Date.now()): string {
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return "";
  const min = Math.round((now - t) / 60000);
  if (min < 1) return "agora";
  if (min < 60) return `há ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `há ${h} h`;
  const d = Math.round(h / 24);
  if (d < 7) return `há ${plural(d, "dia", "dias")}`;
  return new Date(t).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" });
}

export function keepIsList(note: KeepNote): boolean {
  return (checklistFromDoc(note.content)?.length ?? 0) > 0;
}

/** Filtra a pasta "Notas" pelos chips Fixadas e Listas (o servidor já filtra busca e cor). */
export function keepChipFilter(items: KeepNote[], chip: KeepsChipD4): KeepNote[] {
  if (chip === "pinned") return items.filter((n) => n.pinned);
  if (chip === "lists") return items.filter(keepIsList);
  return items;
}

export function KeepsSubtitleD4({ items }: { items: KeepNote[] }) {
  const pinned = items.filter((n) => n.pinned).length;
  return (
    <>
      {plural(items.length, "nota", "notas")} · {plural(pinned, "fixada", "fixadas")}
    </>
  );
}

export function KeepsNewButtonD4({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" className="d4-btn d4-btn-primary d4-kp-new" onClick={onClick}>
      <IconPlus aria-hidden />
      <span>Nova nota</span>
    </button>
  );
}

/** Motivo do "Compartilhadas" desligado (chip no celular, item do ⋯ no computador). */
export const KEEPS_SHARED_PENDING = "Notas da equipe: dado pendente (o CRM ainda não compartilha notas)";

/** Chips que funcionam, também em pílulas no cabeçalho (computador). */
export const KEEPS_CHIPS: { id: KeepsChipD4; label: string }[] = [
  { id: "all", label: "Todas" },
  { id: "pinned", label: "Fixadas" },
  { id: "lists", label: "Listas" },
  { id: "archive", label: "Arquivadas" },
  { id: "trash", label: "Lixeira" },
];

export function KeepsSearchD4({ q, onQ }: { q: string; onQ: (q: string) => void }) {
  return (
    <label className="d4-search d4-kp-search" data-tour="keeps-search">
      <IconSearch aria-hidden />
      <span className="d4-sr">Buscar nas notas</span>
      <input type="search" value={q} onChange={(e) => onQ(e.target.value)} placeholder="Buscar nas notas" autoComplete="off" />
    </label>
  );
}

/** Keeps (mural) ou Categorias, no cabeçalho do computador; no celular ficam no ⋯. */
export function KeepsViewSegD4({ mode, onChange }: { mode: "normal" | "categories"; onChange: (m: "normal" | "categories") => void }) {
  return (
    <div className="d4-seg" role="group" aria-label="Ver como" data-tour="keeps-view-mode">
      {KEEPS_VIEWS.map((v) => (
        <button key={v.id} type="button" className="d4-seg-item" aria-pressed={mode === v.id} onClick={() => onChange(v.id)}>
          <v.icon aria-hidden />
          <span data-l={v.label}>{v.label}</span>
        </button>
      ))}
    </div>
  );
}

const KEEPS_VIEWS = [
  { id: "normal", label: "Keeps", icon: IconLayoutGrid },
  { id: "categories", label: "Categorias", icon: IconFolders },
] as const;

/** Barra embaixo do cabeçalho, só no celular. */
export function KeepsToolbarD4({
  q,
  onQ,
  chip,
  onChip,
  counts,
  extra,
}: {
  q: string;
  onQ: (q: string) => void;
  chip: KeepsChipD4;
  onChip: (c: KeepsChipD4) => void;
  /** Contagem só quando a pasta carregada permite saber (Notas). */
  counts: Partial<Record<KeepsChipD4, number>>;
  extra?: ReactNode;
}) {
  const chips: { id: KeepsChipD4 | "shared"; label: string }[] = [
    ...KEEPS_CHIPS.slice(0, 3),
    { id: "shared", label: "Compartilhadas" },
    ...KEEPS_CHIPS.slice(3),
  ];
  return (
    <div className="d4-kp-tools">
      <KeepsSearchD4 q={q} onQ={onQ} />
      <div className="d4-kp-chips" role="group" aria-label="Filtros" data-tour="keeps-folders">
        {chips.map((c) =>
          c.id === "shared" ? (
            <button
              key={c.id}
              type="button"
              className="d4-kp-chip"
              aria-pressed={false}
              disabled
              title={KEEPS_SHARED_PENDING}
            >
              {c.label}
            </button>
          ) : (
            <button
              key={c.id}
              type="button"
              className="d4-kp-chip"
              aria-pressed={chip === c.id}
              onClick={() => onChip(c.id as KeepsChipD4)}
            >
              {c.label}
              {counts[c.id as KeepsChipD4] !== undefined ? <span className="d4-count">{counts[c.id as KeepsChipD4]}</span> : null}
            </button>
          ),
        )}
        {extra}
      </div>
    </div>
  );
}

export function KeepsSectionHeadD4({ label, count, pinned }: { label: string; count: number; pinned?: boolean }) {
  return (
    <div className="d4-kp-sechd">
      <h2 className="d4-kp-sect">
        {pinned ? <IconPinFilled aria-hidden /> : null}
        <span>{label}</span>
      </h2>
      <span className="d4-kp-meta">{plural(count, "nota", "notas")}</span>
    </div>
  );
}

export interface KeepCardD4Props {
  note: KeepNote;
  meName: string;
  onOpen: () => void;
  onPin?: () => void;
  onFavorite?: () => void;
  onArchive?: () => void;
  onRestore?: () => void;
  onTrash?: () => void;
  trashLabel?: string;
  onColor?: (color: string | null) => void;
  onContent?: (content: KeepDoc) => void;
  onMovePointerDown?: (event: ReactPointerEvent) => void;
  ghost?: boolean;
  floating?: boolean;
}

export function KeepCardD4(p: KeepCardD4Props) {
  const { note } = p;
  const list = checklistFromDoc(note.content) ?? [];
  const text = list.length ? "" : keepPreviewText(note).slice(0, 400);
  const done = list.filter((i) => i.checked).length;
  const ordered = [...list].sort((a, b) => Number(a.checked) - Number(b.checked));
  const shown = ordered.slice(0, 5);
  const edited = new Date(note.updatedAt).getTime() - new Date(note.createdAt).getTime() > 60000;
  const color = note.color && (KEEP_NOTE_COLORS as readonly string[]).includes(note.color) ? note.color : note.color && isKeepCategoryColor(note.color) ? note.color : undefined;
  const titleId = `d4-kp-t-${note.id}`;
  const readOnly = note.trashed;

  const toggle = (id: string, checked: boolean) => {
    if (!p.onContent) return;
    p.onContent(checklistToDoc(list.map((i) => (i.id === id ? { ...i, checked } : i))));
  };

  const colorItems: D4MenuItem[] = [
    { label: KEEP_COLOR_LABELS.none, group: "Cor da nota", radio: true, checked: !note.color, iconNode: <i className="d4-kp-dot" aria-hidden />, onSelect: () => p.onColor?.(null) },
    ...KEEP_NOTE_COLORS.map((c) => ({
      label: KEEP_COLOR_LABELS[c],
      group: "Cor da nota",
      radio: true,
      checked: note.color === c,
      iconNode: <i className="d4-kp-dot" data-kp-color={c} aria-hidden />,
      onSelect: () => p.onColor?.(c),
    })),
  ];

  const moreItems: D4MenuItem[] = [
    { label: "Abrir e editar", icon: IconPencil, onSelect: p.onOpen },
    ...(p.onFavorite ? [{ label: note.favorite ? "Tirar dos favoritos" : "Favoritar", icon: IconStar, onSelect: p.onFavorite }] : []),
    { label: "Duplicar", icon: IconCopy, pending: "Dado pendente: o CRM ainda não duplica notas", disabled: true },
    { label: "Copiar link", icon: IconLink, pending: "Dado pendente: a nota ainda não tem endereço próprio", disabled: true },
    { label: "Compartilhar com a equipe", icon: IconUsers, pending: "Dado pendente: o CRM ainda não compartilha notas", disabled: true },
    ...(p.onTrash ? [{ label: p.trashLabel ?? "Excluir", description: note.trashed ? undefined : "Dá para restaurar pela Lixeira", icon: IconTrash, tone: "danger" as const, separated: true, onSelect: p.onTrash }] : []),
  ];

  return (
    <article
      className="d4-kp-card"
      data-keep-id={note.id}
      data-kp-color={color}
      data-ghost={p.ghost ? "" : undefined}
      data-floating={p.floating ? "" : undefined}
      aria-labelledby={titleId}
      onPointerDown={p.onMovePointerDown}
    >
      <header className="d4-kp-head">
        <h3 className="d4-kp-title" id={titleId}>
          <button type="button" className="d4-kp-open" onClick={p.onOpen}>
            {note.title.trim() ? note.title : <span className="d4-kp-untitled">Nota sem título</span>}
          </button>
        </h3>
        {note.archived ? (
          <D4Badge icon={<IconArchive aria-hidden />}>Arquivada</D4Badge>
        ) : note.trashed ? (
          <D4Badge icon={<IconTrash aria-hidden />}>Na lixeira</D4Badge>
        ) : p.onPin ? (
          <D4Tip>
            <button
              type="button"
              className="d4-kp-pin"
              aria-pressed={note.pinned}
              aria-label={note.pinned ? "Desafixar nota" : "Fixar nota no topo"}
              title={note.pinned ? "Desafixar" : "Fixar no topo"}
              onClick={p.onPin}
            >
              {note.pinned ? <IconPinFilled aria-hidden /> : <IconPin aria-hidden />}
            </button>
          </D4Tip>
        ) : null}
      </header>
      {text ? <div className="d4-kp-body">{text}</div> : null}
      {list.length ? (
        <>
          <ul className="d4-kp-list">
            {shown.map((i) => (
              <li key={i.id}>
                <label className="d4-kp-item" data-done={i.checked ? "" : undefined}>
                  <input
                    type="checkbox"
                    className="d4-kp-check"
                    checked={i.checked}
                    disabled={readOnly || note.archived || !p.onContent}
                    onChange={(e) => toggle(i.id, e.target.checked)}
                  />
                  <span>{i.text || " "}</span>
                </label>
              </li>
            ))}
          </ul>
          {ordered.length > shown.length ? <p className="d4-kp-meta">+ {plural(ordered.length - shown.length, "item", "itens")}</p> : null}
          <div className="d4-kp-prog">
            <span className="d4-kp-meter" aria-hidden="true">
              <span style={{ width: `${Math.round((done / list.length) * 100)}%` }} />
            </span>
            <span className="d4-kp-meta">
              {done} de {list.length}
              {done === list.length ? " · tudo feito" : " concluídos"}
            </span>
          </div>
        </>
      ) : null}
      {note.attachments.length ? (
        <div className="d4-kp-att">
          {note.attachments.map((a) => (
            <span key={a.id} className="d4-kp-file">
              <IconPaperclip aria-hidden />
              <span>{a.fileName}</span>
            </span>
          ))}
        </div>
      ) : null}
      <footer className="d4-kp-foot">
        <span className="d4-kp-by">
          <D4Avatar name={p.meName || "Você"} size="sm" srLabel={false} className="d4-kp-av" />
          <span>
            <strong>Você</strong> · {keepWhen(note.updatedAt)}
            {edited ? " · editada" : ""}
          </span>
        </span>
        <span className="d4-kp-tags">
          <D4Badge icon={<IconLock aria-hidden />}>Só eu</D4Badge>
        </span>
        <span className="d4-kp-acts">
          {p.onColor ? (
            <D4Menu label="Mudar a cor" menuLabel="Cor da nota" icon={IconPalette} items={colorItems} className="d4-kp-act" />
          ) : null}
          {p.onRestore ? (
            <D4Tip>
              <button type="button" className="d4-btn d4-kp-act" data-variant="icon" aria-label="Restaurar nota" title="Restaurar" onClick={p.onRestore}>
                <IconArrowBackUp aria-hidden />
              </button>
            </D4Tip>
          ) : p.onArchive ? (
            <D4Tip>
              <button type="button" className="d4-btn d4-kp-act" data-variant="icon" aria-label="Arquivar nota" title="Arquivar" onClick={p.onArchive}>
                <IconArchive aria-hidden />
              </button>
            </D4Tip>
          ) : null}
          {/* Abre para a direita do botão: os selos deixam o menu largo e, para a esquerda, ele cobria a barra lateral. */}
          <D4Menu label="Mais ações da nota" menuLabel="Ações da nota" icon={IconDots} items={moreItems} className="d4-kp-act" />
        </span>
      </footer>
    </article>
  );
}
