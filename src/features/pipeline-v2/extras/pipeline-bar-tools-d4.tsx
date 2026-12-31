"use client";

/**
 * Botões da barra do Pipeline na nova interface (D4), como no protótipo
 * (d4-b.js: "Filtros salvos" ★ e "Campos do card" 👁).
 *
 * - Filtros salvos: os mesmos filtros da API (`/api/saved-filters`) que o
 *   painel de filtros já lista — aplicar, padrão, compartilhar, duplicar, excluir
 *   e "Salvar filtro atual" (abre o mesmo Salvar filtro do painel).
 * - Campos do card: preferência deste aparelho (localStorage `d4.kanbanCard`,
 *   mesma chave do protótipo). Só as linhas que o card do CRM já mostra.
 */

import * as React from "react";
import { toast } from "sonner";
import {
  IconCheck,
  IconCircleCheck,
  IconCopy,
  IconEye,
  IconLock,
  IconPin,
  IconPinned,
  IconPlus,
  IconRestore,
  IconStar,
  IconTrash,
  IconUsers,
  IconX,
} from "@tabler/icons-react";

import { D4Tip } from "@/components/crm/d4/d4-tip";
import { D4Layer } from "@/components/crm/d4/d4-layer";
import { D4PendingBadge } from "@/components/crm/d4/d4-pending-badge";
import { useConfirm } from "@/components/ui/confirm-dialog";
import {
  createSavedFilter,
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
import { SaveFilterNameDialogD4 } from "@/components/pipeline/kanban-filters/v2/save-filter-name-dialog";
import { useUserRole } from "@/hooks/use-user-role";

/* ─── popover ancorado no botão (camada da D4: posição, Esc, clique fora e folha no celular) ─── */

function usePopover() {
  const [open, setOpen] = React.useState(false);
  const btnRef = React.useRef<HTMLButtonElement>(null);
  return { open, setOpen, btnRef };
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
  ["owner", "Responsável e dias na etapa"],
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
  const { open, setOpen, btnRef } = usePopover();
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
      <CardFieldsPopoverD4 open={open} onClose={() => setOpen(false)} anchor={btnRef} off={off} onChange={onChange} />
    </>
  );
}

/** A janela de Campos do card, sem botão próprio: no computador quem abre é o ⋯ do cabeçalho. */
export function CardFieldsPopoverD4({
  open,
  onClose,
  anchor,
  off,
  onChange,
}: {
  open: boolean;
  onClose: () => void;
  anchor: React.RefObject<HTMLElement | null>;
  off: D4CardRow[];
  onChange: (off: D4CardRow[]) => void;
}) {
  const hidden = off.length;
  return (
      <D4Layer
        open={open}
        onClose={onClose}
        anchor={anchor}
        align="end"
        role="dialog"
        aria-label="Campos do card"
        className="d4-menu d4-pop"
      >
              <p className="d4-pop-h">Mostrar no card</p>
              {KC_ROWS.map(([id, label]) => {
                const on = !off.includes(id);
                return (
                  <React.Fragment key={id}>
                    {/* Protótipo: "Campos personalizados" vem antes de Tags; o quadro ainda não recebe esses campos. */}
                    {id === "tags" ? (
                      <label className="d4-menu-item d4-pop-ck" data-off="">
                        <input type="checkbox" className="d4-sr" checked={false} disabled readOnly />
                        <span>Campos personalizados</span>
                        <D4PendingBadge title="Dado pendente: o quadro ainda não recebe os campos personalizados de cada negócio." />
                      </label>
                    ) : null}
                    <label className="d4-menu-item d4-pop-ck">
                      <input
                        type="checkbox"
                        className="d4-sr"
                        checked={on}
                        onChange={() => onChange(on ? [...off, id] : off.filter((x) => x !== id))}
                      />
                      <span>{label}</span>
                      {on ? <IconCheck aria-hidden="true" /> : null}
                    </label>
                  </React.Fragment>
                );
              })}
              <div className="d4-menu-sep" role="separator" />
              <button type="button" className="d4-menu-item" disabled={!hidden} onClick={() => onChange([])}>
                <IconRestore aria-hidden="true" />
                <span>Restaurar padrão</span>
              </button>
      </D4Layer>
  );
}


/* ─── Filtros salvos ────────────────────────────────────────────────── */

/** Critérios do filtro sem a busca de texto (a busca não vai para o filtro salvo, como no protótipo). */
function withoutSearch(f: AdvancedDealFilters): AdvancedDealFilters {
  const { search: _search, ...rest } = f as AdvancedDealFilters & { search?: unknown };
  void _search;
  return rest;
}

function sameFilters(a: AdvancedDealFilters, b: AdvancedDealFilters): boolean {
  return JSON.stringify(withoutSearch(a)) === JSON.stringify(withoutSearch(b));
}

/**
 * O que o usuário pode fazer num filtro, como na produção: marcar como padrão em qualquer um;
 * compartilhar e excluir só nos próprios (administrador e gestor também). A API decide o resto.
 */
export function savedFilterRights(sf: Pick<SavedFilter, "userId">, userId: string | undefined) {
  const mine = !sf.userId || sf.userId === userId;
  return {
    mine,
    share: mine,
    del: mine,
    shareWhy: "Só quem criou este filtro pode mudar o compartilhamento",
    delWhy: "Só quem criou este filtro pode excluí-lo",
  };
}

/** Um filtro da lista: bloco com estrela, nome, meta e os quatro ícones do protótipo. */
function SavedFilterRow({
  sf,
  on,
  can,
  onApply,
  onPin,
  onShare,
  onDuplicate,
  onDelete,
}: {
  sf: SavedFilter;
  on: boolean;
  can: ReturnType<typeof savedFilterRights>;
  onApply: () => void;
  onPin: () => void;
  onShare: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
}) {
  const n = countActiveFilters(sf.filterConfig);
  const who = !can.mine && sf.user?.name ? ` · de ${sf.user.name.split(" ")[0]}` : "";
  const tool = (
    label: string,
    icon: React.ReactNode,
    onClick: () => void,
    opts: { pressed?: boolean; allowed?: boolean; why?: string } = {},
  ) => {
    const allowed = opts.allowed !== false;
    return (
      <D4Tip>
        <button
          type="button"
          className="d4-btn"
          aria-pressed={opts.pressed}
          aria-disabled={allowed ? undefined : true}
          aria-label={`${label}: ${sf.name}${allowed ? "" : ` (${opts.why})`}`}
          title={allowed ? label : opts.why}
          onClick={allowed ? onClick : undefined}
        >
          {icon}
        </button>
      </D4Tip>
    );
  };
  return (
    <li className="d4-sv-i">
      <button type="button" className="d4-sv-a" aria-current={on ? "true" : undefined} onClick={onApply}>
        {on ? <IconCircleCheck aria-hidden="true" /> : <IconStar aria-hidden="true" />}
        <span className="d4-sv-t">
          <span className="d4-sv-n">{sf.name}</span>
          <span className="d4-meta">
            {n} {n === 1 ? "critério" : "critérios"} · {sf.isShared ? "compartilhado com a equipe" : "só você vê"}
            {who}
            {on ? " · aplicado" : ""}
          </span>
          {sf.isDefault ? (
            <span className="d4-badge" data-d4-tone="info">
              <IconPinned aria-hidden="true" />
              <span>Padrão do funil</span>
            </span>
          ) : null}
        </span>
      </button>
      <span className="d4-sv-b">
        {tool(
          sf.isDefault ? "Remover padrão" : "Marcar como padrão",
          sf.isDefault ? <IconPinned aria-hidden="true" /> : <IconPin aria-hidden="true" />,
          onPin,
          { pressed: sf.isDefault },
        )}
        {tool(
          sf.isShared ? "Deixar de compartilhar" : "Compartilhar com a equipe",
          sf.isShared ? <IconUsers aria-hidden="true" /> : <IconLock aria-hidden="true" />,
          onShare,
          { pressed: sf.isShared, allowed: can.share, why: can.shareWhy },
        )}
        {tool("Duplicar", <IconCopy aria-hidden="true" />, onDuplicate)}
        {tool("Excluir", <IconTrash aria-hidden="true" />, onDelete, { allowed: can.del, why: can.delWhy })}
      </span>
    </li>
  );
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
  const { open, setOpen, btnRef } = usePopover();
  const confirming = React.useRef(false);
  const headRef = React.useRef<HTMLDivElement>(null);
  const [list, setList] = React.useState<SavedFilter[] | null>(null);
  const [saveOpen, setSaveOpen] = React.useState(false);
  // Nomes já usados, guardados ao abrir "Salvar filtro atual" (a lista é esquecida quando o cartão fecha).
  const [savedNames, setSavedNames] = React.useState<string[]>([]);
  const [saving, setSaving] = React.useState(false);
  const { confirm, dialog } = useConfirm();
  const { role } = useUserRole();
  const isManager = role === "ADMIN" || role === "MANAGER";
  const current = withoutSearch(filters);
  const canSave = countActiveFilters(current) > 0;

  const reload = React.useCallback(() => {
    fetchSavedFilters()
      .then(setList)
      .catch(() => setList([]));
  }, []);

  React.useEffect(() => {
    if (open) reload();
  }, [open, reload]);
  // Ao fechar, esquece a lista: a próxima abertura mostra "Carregando…" e não um retrato velho.
  const [wasOpen, setWasOpen] = React.useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (!open) setList(null);
  }

  // Foco ao abrir, como o protótipo: o primeiro filtro (ou o rodapé); no toque, o próprio cartão.
  const loaded = list !== null;
  React.useEffect(() => {
    if (!open || !loaded) return;
    const panel = headRef.current?.closest<HTMLElement>(".d4-layer-panel");
    if (!panel || panel.contains(document.activeElement)) return;
    const touch = window.matchMedia?.("(pointer: coarse)").matches;
    const first = panel.querySelector<HTMLElement>(".d4-sv-a, .d4-sv-f > .d4-btn:not(:disabled)");
    (touch ? panel : (first ?? panel)).focus({ preventScroll: true });
  }, [open, loaded]);

  const run = async (p: Promise<unknown>, ok: string) => {
    try {
      await p;
      toast.success(ok);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não deu para salvar.");
    }
    reload();
  };

  const askDelete = async (sf: SavedFilter) => {
    confirming.current = true;
    const ok = await confirm({
      title: `Excluir filtro "${sf.name}"?`,
      confirmLabel: "Excluir",
      destructive: true,
    }).finally(() => {
      confirming.current = false;
    });
    if (ok) void run(deleteSavedFilter(sf.id), `Filtro “${sf.name}” excluído`);
  };

  const saveNamed = async (name: string, opts: { isShared: boolean; isDefault: boolean }) => {
    setSaving(true);
    try {
      await createSavedFilter({
        name,
        entityType: "kanban_deals",
        filterConfig: current,
        isShared: opts.isShared,
        ...(opts.isDefault ? { isDefault: true } : {}),
      });
      toast.success("Filtro salvo.");
      setSaveOpen(false);
      btnRef.current?.focus();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível salvar o filtro.");
    } finally {
      setSaving(false);
    }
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
      <D4Layer
        open={open}
        onClose={(reason) => {
          // Confirmação aberta por cima: o clique nela não fecha a lista.
          if (reason === "outside" && confirming.current) return;
          setOpen(false);
        }}
        anchor={btnRef}
        align="end"
        autoFocus={false}
        role="dialog"
        aria-label="Lista de filtros salvos"
        className="d4-pop-sv"
      >
        <div ref={headRef} className="d4-sv-h">
          <h2 className="d4-sv-title">Filtros salvos</h2>
          <D4Tip>
            <button
              type="button"
              className="d4-btn d4-sv-x"
              data-variant="icon"
              aria-label="Fechar"
              title="Fechar"
              onClick={() => setOpen(false)}
            >
              <IconX aria-hidden="true" />
            </button>
          </D4Tip>
        </div>
        {list === null ? (
          <p className="d4-sv-none d4-meta" role="status">
            Carregando…
          </p>
        ) : list.length === 0 ? (
          <p className="d4-sv-none d4-meta">
            Nenhum filtro salvo ainda. Abra o painel, configure e clique em “Salvar filtro”.
          </p>
        ) : (
          <ul className="d4-sv" aria-label="Filtros salvos">
            {list.map((sf) => (
              <SavedFilterRow
                key={sf.id}
                sf={sf}
                on={sameFilters(filters, sf.filterConfig)}
                can={savedFilterRights(sf, currentUserId)}
                onApply={() => {
                  onApply(sf.filterConfig);
                  setOpen(false);
                  toast.success(`Filtro “${sf.name}” aplicado`);
                }}
                onPin={() =>
                  void run(
                    updateSavedFilter(sf.id, { isDefault: !sf.isDefault }),
                    sf.isDefault ? "O funil volta a abrir sem filtro padrão" : `“${sf.name}” passa a abrir junto com o funil`,
                  )
                }
                onShare={() =>
                  void run(
                    updateSavedFilter(sf.id, { isShared: !sf.isShared }),
                    sf.isShared ? `“${sf.name}” voltou a ser só seu` : `“${sf.name}” agora aparece para a equipe`,
                  )
                }
                onDuplicate={() => void run(duplicateSavedFilter(sf.id), "Filtro duplicado")}
                onDelete={() => void askDelete(sf)}
              />
            ))}
          </ul>
        )}
        <div className="d4-sv-f">
          <button
            type="button"
            className="d4-btn"
            disabled={!canSave}
            onClick={() => {
              setOpen(false);
              setSavedNames((list ?? []).map((f) => f.name));
              setSaveOpen(true);
            }}
          >
            <IconPlus aria-hidden="true" />
            <span>Salvar filtro atual</span>
          </button>
          {canSave ? null : <span className="d4-meta">Aplique um filtro para poder salvar.</span>}
        </div>
      </D4Layer>
      <SaveFilterNameDialogD4
        open={saveOpen}
        saving={saving}
        canShare={isManager}
        criteria={countActiveFilters(current)}
        existingNames={savedNames}
        onCancel={() => setSaveOpen(false)}
        onSubmit={(name, opts) => void saveNamed(name, opts)}
      />
      {dialog}
    </>
  );
}
