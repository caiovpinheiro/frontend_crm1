"use client";

/**
 * Botões da barra do Pipeline na nova interface (D4), como no protótipo
 * (d4-b.js: "Filtros salvos" ★ e "Campos do card" 👁).
 *
 * - Filtros salvos: os mesmos filtros da API (`/api/saved-filters`) que o
 *   painel de filtros já lista — aplicar, padrão, compartilhar, duplicar, excluir.
 * - Campos do card: preferência deste aparelho (localStorage `d4.kanbanCard`,
 *   mesma chave do protótipo). Só as linhas que o card do CRM já mostra.
 */

import * as React from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import {
  IconCircleCheck,
  IconCopy,
  IconEye,
  IconLock,
  IconPin,
  IconPinned,
  IconRestore,
  IconStar,
  IconTrash,
  IconUsers,
} from "@tabler/icons-react";

import { useConfirm } from "@/components/ui/confirm-dialog";
import {
  deleteSavedFilter,
  duplicateSavedFilter,
  fetchSavedFilters,
  updateSavedFilter,
} from "@/components/pipeline/kanban-filters/api";
import {
  countActiveFilters,
  type AdvancedDealFilters,
  type SavedFilter,
} from "@/components/pipeline/kanban-filters/types";

/* ─── popover ancorado no botão ─────────────────────────────────────── */

function usePopover() {
  const [open, setOpen] = React.useState(false);
  const [pos, setPos] = React.useState<{ top: number; right: number } | null>(null);
  const btnRef = React.useRef<HTMLButtonElement>(null);
  const popRef = React.useRef<HTMLDivElement>(null);

  const place = React.useCallback(() => {
    const r = btnRef.current?.getBoundingClientRect();
    if (r) setPos({ top: r.bottom + 8, right: Math.max(12, window.innerWidth - r.right) });
  }, []);

  React.useEffect(() => {
    if (!open) return;
    place();
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (popRef.current?.contains(t) || btnRef.current?.contains(t)) return;
      // Diálogo de confirmação aberto por cima do popover: não fecha.
      if ((t as Element).closest?.("[role='alertdialog'],[role='dialog']")) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        btnRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    window.addEventListener("resize", place);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", place);
    };
  }, [open, place]);

  return { open, setOpen, pos, btnRef, popRef };
}

/* ─── Campos do card ────────────────────────────────────────────────── */

const KC_KEY = "d4.kanbanCard";

/** Linhas do card que dá para esconder (as que o card do CRM tem hoje). */
const KC_ROWS = [
  ["status", "Alertas e automação"],
  ["preview", "Última mensagem"],
  ["value", "Produto e valor"],
  ["next", "Próxima ação"],
  ["tags", "Tags"],
  ["owner", "Responsável"],
] as const;

export type D4CardRow = (typeof KC_ROWS)[number][0];

const KC_EVENT = "d4:kanban-card";
const KC_IDS = new Set<string>(KC_ROWS.map(([id]) => id));

/** Valor bruto guardado (string estável para o useSyncExternalStore). */
function readRaw(): string {
  try {
    return window.localStorage.getItem(KC_KEY) ?? "";
  } catch {
    return "";
  }
}

function parseOff(raw: string): D4CardRow[] {
  if (!raw) return [];
  try {
    const v = JSON.parse(raw) as { off?: unknown } | null;
    return Array.isArray(v?.off) ? (v.off.filter((x) => typeof x === "string" && KC_IDS.has(x)) as D4CardRow[]) : [];
  } catch {
    return [];
  }
}

function subscribe(cb: () => void): () => void {
  window.addEventListener(KC_EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(KC_EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

/** Linhas escondidas do card (preferência deste aparelho). */
export function useD4CardFields() {
  const raw = React.useSyncExternalStore(subscribe, readRaw, () => "");
  const off = React.useMemo(() => parseOff(raw), [raw]);
  const setOff = React.useCallback((next: D4CardRow[]) => {
    try {
      if (next.length) window.localStorage.setItem(KC_KEY, JSON.stringify({ off: next }));
      else window.localStorage.removeItem(KC_KEY);
    } catch {
      /* armazenamento indisponível */
    }
    window.dispatchEvent(new Event(KC_EVENT));
  }, []);
  return { off, setOff };
}

export function CardFieldsButtonD4({ off, onChange }: { off: D4CardRow[]; onChange: (off: D4CardRow[]) => void }) {
  const { open, setOpen, pos, btnRef, popRef } = usePopover();
  const hidden = off.length;
  return (
    <>
      <button
        ref={btnRef}
        type="button"
        className="d4-btn d4-pipe-tool"
        data-on={hidden ? "" : undefined}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={hidden ? `Campos do card, ${hidden} ${hidden === 1 ? "oculto" : "ocultos"}` : "Campos do card"}
        title="Campos do card"
        onClick={() => setOpen((v) => !v)}
      >
        <IconEye aria-hidden="true" />
        <span className="d4-pipe-tool-l" aria-hidden="true">Campos do card</span>
        {hidden ? (
          <span className="d4-count" aria-hidden="true">
            {hidden}
          </span>
        ) : null}
      </button>
      {open && pos
        ? createPortal(
            <div
              ref={popRef}
              className="d4-menu d4-pop"
              role="dialog"
              aria-label="Campos do card"
              style={{ position: "fixed", top: pos.top, right: pos.right, zIndex: "var(--z-popover)" }}
            >
              <p className="d4-pop-h">Mostrar no card</p>
              {KC_ROWS.map(([id, label]) => {
                const on = !off.includes(id);
                return (
                  <label key={id} className="d4-menu-item d4-pop-ck">
                    <input
                      type="checkbox"
                      checked={on}
                      onChange={() => onChange(on ? [...off, id] : off.filter((x) => x !== id))}
                    />
                    <span>{label}</span>
                  </label>
                );
              })}
              <div className="d4-menu-sep" role="separator" />
              <button type="button" className="d4-menu-item" disabled={!hidden} onClick={() => onChange([])}>
                <IconRestore aria-hidden="true" />
                <span>Restaurar padrão</span>
              </button>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}

/* ─── Filtros salvos ────────────────────────────────────────────────── */

function sameFilters(a: AdvancedDealFilters, b: AdvancedDealFilters): boolean {
  const strip = (f: AdvancedDealFilters) => {
    const { search: _search, ...rest } = f as AdvancedDealFilters & { search?: unknown };
    void _search;
    return JSON.stringify(rest);
  };
  return strip(a) === strip(b);
}

export function SavedFiltersButtonD4({
  filters,
  onApply,
  currentUserId,
}: {
  filters: AdvancedDealFilters;
  onApply: (f: AdvancedDealFilters) => void;
  currentUserId?: string;
}) {
  const { open, setOpen, pos, btnRef, popRef } = usePopover();
  const [list, setList] = React.useState<SavedFilter[] | null>(null);
  const { confirm, dialog } = useConfirm();

  const reload = React.useCallback(() => {
    fetchSavedFilters()
      .then(setList)
      .catch(() => setList([]));
  }, []);

  React.useEffect(() => {
    if (open) reload();
  }, [open, reload]);

  const run = async (p: Promise<unknown>, ok: string) => {
    try {
      await p;
      toast.success(ok);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não deu para salvar.");
    }
    reload();
  };

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        className="d4-btn d4-pipe-tool"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label="Filtros salvos"
        title="Filtros salvos"
        onClick={() => setOpen((v) => !v)}
      >
        <IconStar aria-hidden="true" />
        <span className="d4-pipe-tool-l" aria-hidden="true">Filtros salvos</span>
      </button>
      {open && pos
        ? createPortal(
            <div
              ref={popRef}
              className="d4-menu d4-pop d4-pop-sv"
              role="dialog"
              aria-label="Filtros salvos"
              style={{ position: "fixed", top: pos.top, right: pos.right, zIndex: "var(--z-popover)" }}
            >
              <p className="d4-pop-h">Filtros salvos</p>
              {list === null ? (
                <p className="d4-pop-none d4-meta">Carregando…</p>
              ) : list.length === 0 ? (
                <p className="d4-pop-none d4-meta">
                  Nenhum filtro salvo ainda. Abra o painel de filtros, configure e clique em “Salvar filtro”.
                </p>
              ) : (
                <ul className="d4-sv" aria-label="Filtros salvos">
                  {list.map((sf) => {
                    const on = sameFilters(filters, sf.filterConfig);
                    const n = countActiveFilters(sf.filterConfig);
                    const mine = !sf.userId || sf.userId === currentUserId;
                    const who = !mine && sf.user?.name ? ` · de ${sf.user.name.split(" ")[0]}` : "";
                    return (
                      <li key={sf.id} className="d4-sv-i">
                        <button
                          type="button"
                          className="d4-menu-item d4-sv-a"
                          aria-current={on ? "true" : undefined}
                          onClick={() => {
                            onApply(sf.filterConfig);
                            setOpen(false);
                            toast.success(`Filtro “${sf.name}” aplicado`);
                          }}
                        >
                          {on ? <IconCircleCheck aria-hidden="true" /> : <IconStar aria-hidden="true" />}
                          <span className="d4-sv-t">
                            <span>{sf.name}</span>
                            <span className="d4-meta">
                              {n} {n === 1 ? "critério" : "critérios"} ·{" "}
                              {sf.isShared ? "compartilhado com a equipe" : "só você vê"}
                              {who}
                              {on ? " · aplicado" : ""}
                            </span>
                          </span>
                        </button>
                        <span className="d4-sv-b">
                          <button
                            type="button"
                            className="d4-btn"
                            data-variant="icon"
                            aria-pressed={sf.isDefault}
                            aria-label={`${sf.isDefault ? "Remover padrão" : "Marcar como padrão"}: ${sf.name}`}
                            title={sf.isDefault ? "Remover padrão" : "Marcar como padrão"}
                            onClick={() =>
                              void run(
                                updateSavedFilter(sf.id, { isDefault: !sf.isDefault }),
                                sf.isDefault ? "O funil volta a abrir sem filtro padrão" : `“${sf.name}” passa a abrir junto com o funil`,
                              )
                            }
                          >
                            {sf.isDefault ? <IconPinned aria-hidden="true" /> : <IconPin aria-hidden="true" />}
                          </button>
                          {mine ? (
                            <button
                              type="button"
                              className="d4-btn"
                              data-variant="icon"
                              aria-pressed={sf.isShared}
                              aria-label={`${sf.isShared ? "Deixar de compartilhar" : "Compartilhar com a equipe"}: ${sf.name}`}
                              title={sf.isShared ? "Deixar de compartilhar" : "Compartilhar com a equipe"}
                              onClick={() =>
                                void run(
                                  updateSavedFilter(sf.id, { isShared: !sf.isShared }),
                                  sf.isShared ? `“${sf.name}” voltou a ser só seu` : `“${sf.name}” agora aparece para a equipe`,
                                )
                              }
                            >
                              {sf.isShared ? <IconUsers aria-hidden="true" /> : <IconLock aria-hidden="true" />}
                            </button>
                          ) : null}
                          <button
                            type="button"
                            className="d4-btn"
                            data-variant="icon"
                            aria-label={`Duplicar: ${sf.name}`}
                            title="Duplicar"
                            onClick={() => void run(duplicateSavedFilter(sf.id), "Filtro duplicado")}
                          >
                            <IconCopy aria-hidden="true" />
                          </button>
                          {mine ? (
                            <button
                              type="button"
                              className="d4-btn"
                              data-variant="icon"
                              aria-label={`Excluir: ${sf.name}`}
                              title="Excluir"
                              onClick={async () => {
                                const ok = await confirm({
                                  title: `Excluir filtro "${sf.name}"?`,
                                  confirmLabel: "Excluir",
                                  destructive: true,
                                });
                                if (ok) void run(deleteSavedFilter(sf.id), `Filtro “${sf.name}” excluído`);
                              }}
                            >
                              <IconTrash aria-hidden="true" />
                            </button>
                          ) : null}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>,
            document.body,
          )
        : null}
      {dialog}
    </>
  );
}
