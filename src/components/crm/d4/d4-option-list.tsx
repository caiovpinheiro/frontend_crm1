"use client";

import * as React from "react";
import { IconAlertCircle, IconCheck, IconPlus, IconSearch } from "@tabler/icons-react";

import { cn } from "@/lib/utils";

import { D4Skeleton } from "./d4-skeleton";

/**
 * Miolo de toda lista de escolha da D4 (valor, pessoa, etapa, etiquetas): busca,
 * grupos, teclado e estados. Não abre nem fecha nada: quem usa põe dentro de
 * `D4ChoiceLayer` (d4-select.tsx) ou direto num painel. Não busca nem grava.
 */
export interface D4Option {
  value: string;
  label: React.ReactNode;
  /** Ícone, avatar ou bolinha de cor à esquerda. */
  icon?: React.ReactNode;
  /** Segunda linha, menor. */
  description?: React.ReactNode;
  danger?: boolean;
  disabled?: boolean;
  /** Texto da busca e do "digitar a letra". Sem ele vale `label` (texto) ou `value`. */
  searchText?: string;
  /** Conteúdo à direita, antes do ✓ (contador, etapa…). */
  trailing?: React.ReactNode;
  /** Rótulo do grupo. Opções do mesmo grupo ficam juntas. */
  group?: string;
}

interface CommonProps {
  options: readonly D4Option[];
  /** Nome da lista para leitor de tela. */
  label: string;
  searchable?: boolean;
  searchPlaceholder?: string;
  /** Avisa o texto da busca (ex.: para buscar no servidor). */
  onQueryChange?: (query: string) => void;
  /** Falso: as opções já vêm filtradas de fora. Padrão: filtra aqui. */
  filter?: boolean;
  /** Desenha o miolo da linha (no lugar de ícone + texto). O ✓ continua da lista. */
  renderOption?: (option: D4Option, state: { selected: boolean; active: boolean }) => React.ReactNode;
  loading?: boolean;
  /** Mensagem de erro no lugar da lista. */
  error?: React.ReactNode;
  onRetry?: () => void;
  /** Texto quando não há opção nenhuma (sem busca). */
  emptyText?: React.ReactNode;
  /** Mostra "Criar …" no fim quando o texto buscado não existe na lista. */
  onCreate?: (text: string) => void;
  createLabel?: (text: string) => React.ReactNode;
  /** Nome e detalhe quebram linha em vez de cortar com reticências. */
  wrapLabels?: boolean;
  /** Botão "Pronto" no rodapé da escolha múltipla (só aparece na folha do celular). */
  onDone?: () => void;
  className?: string;
  itemClassName?: string;
}

export type D4OptionListProps = CommonProps &
  (
    | {
        multiple?: false;
        value?: string | null;
        /** Dispara também ao escolher de novo o valor atual. */
        onValueChange?: (value: string) => void;
      }
    | { multiple: true; value: readonly string[]; onValueChange?: (value: string[]) => void }
  );

/** Sem acento e sem caixa. */
export function foldText(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

/** Texto simples de uma opção (busca, letra digitada, resumo). */
export function optionText(o: D4Option): string {
  return o.searchText ?? (typeof o.label === "string" ? o.label : o.value);
}

/** Todas as palavras da busca precisam aparecer no nome ou no detalhe. */
export function filterOptions(options: readonly D4Option[], query: string): readonly D4Option[] {
  const words = foldText(query).split(/\s+/).filter(Boolean);
  if (!words.length) return options;
  return options.filter((o) => {
    const hay = foldText(`${optionText(o)} ${typeof o.description === "string" ? o.description : ""}`);
    return words.every((w) => hay.includes(w));
  });
}

/** Rola só a lista (nunca a página) até a opção aparecer. */
function reveal(list: HTMLElement | null, id: string) {
  const el = list ? document.getElementById(id) : null;
  if (!list || !el) return;
  const top = el.offsetTop;
  if (top < list.scrollTop) list.scrollTop = top - 4;
  else if (top + el.offsetHeight > list.scrollTop + list.clientHeight)
    list.scrollTop = top + el.offsetHeight - list.clientHeight + 4;
}

/** Posição da linha "Criar" na navegação. */
const CREATE = -1;

export function D4OptionList(props: D4OptionListProps) {
  const {
    options,
    label,
    searchable = false,
    searchPlaceholder = "Buscar…",
    onQueryChange,
    filter = true,
    renderOption,
    loading = false,
    error,
    onRetry,
    emptyText = "Nada para escolher",
    onCreate,
    createLabel = (text) => `Criar “${text}”`,
    wrapLabels = false,
    onDone,
    className,
    itemClassName,
  } = props;
  const uid = React.useId();
  const rootRef = React.useRef<HTMLDivElement>(null);
  const searchRef = React.useRef<HTMLInputElement>(null);
  const listRef = React.useRef<HTMLDivElement>(null);
  const [query, setQuery] = React.useState("");
  const [activeKey, setActiveKey] = React.useState<string | null>(null);
  const [basis, setBasis] = React.useState<number | undefined>(undefined);
  const typed = React.useRef({ text: "", at: 0 });

  const selected = React.useMemo(
    () => new Set<string>(props.multiple ? props.value : props.value == null ? [] : [props.value]),
    [props.multiple, props.value],
  );

  // Junta os grupos na ordem em que aparecem; a posição na lista plana é a ordem do teclado.
  const { groups, flat } = React.useMemo(() => {
    const byGroup = new Map<string | undefined, D4Option[]>();
    for (const o of filter ? filterOptions(options, query) : options) {
      const list = byGroup.get(o.group);
      if (list) list.push(o);
      else byGroup.set(o.group, [o]);
    }
    const flat: D4Option[] = [];
    const groups = [...byGroup].map(([title, list]) => ({
      title,
      items: list.map((option) => ({ option, index: flat.push(option) - 1 })),
    }));
    return { groups, flat };
  }, [options, query, filter]);

  const text = query.trim();
  const canCreate =
    Boolean(onCreate) && text !== "" && !options.some((o) => foldText(optionText(o)) === foldText(text));
  const blocked = loading || Boolean(error);
  const hasList = !blocked && (flat.length > 0 || canCreate);

  // Ordem do teclado: só o que dá para escolher; "Criar" por último.
  const order = flat.flatMap((o, i) => (o.disabled ? [] : [i]));
  if (canCreate) order.push(CREATE);
  const keyOf = (i: number) => (i === CREATE ? "c" : `o${flat[i].value}`);
  const idOf = (i: number) => (i === CREATE ? `${uid}-new` : `${uid}-o${i}`);
  const at = order.find((i) => keyOf(i) === activeKey);
  const active = at ?? (text ? undefined : order.find((i) => i !== CREATE && selected.has(flat[i].value))) ?? order[0];
  const activeId = hasList && active !== undefined ? idOf(active) : undefined;
  const listId = `${uid}-list`;

  // Ao aparecer a lista: mostra o escolhido e, se o foco esperava no painel, traz para dentro.
  React.useEffect(() => {
    if (!hasList) return;
    const list = listRef.current;
    const chosen = list?.querySelector('[aria-selected="true"]');
    if (chosen) reveal(list, chosen.id);
    const focused = document.activeElement;
    if (focused && focused !== document.body && focused.contains(list)) {
      const touch = window.matchMedia?.("(pointer: coarse)").matches;
      (touch ? list : (searchRef.current ?? list))?.focus({ preventScroll: true });
    }
  }, [hasList]);

  function changeQuery(next: string) {
    // Aberta para cima ou em folha, a altura fica: a busca não anda enquanto se digita.
    const layer = rootRef.current?.closest<HTMLElement>(".d4-layer");
    if (basis === undefined && listRef.current && (layer?.dataset.sheet || layer?.dataset.side === "top"))
      setBasis(listRef.current.offsetHeight);
    setQuery(next);
    setActiveKey(null);
    if (listRef.current) listRef.current.scrollTop = 0;
    onQueryChange?.(next);
  }

  function choose(i: number) {
    if (i === CREATE) {
      onCreate?.(text);
      changeQuery("");
      return;
    }
    const option = flat[i];
    if (!option || option.disabled) return;
    if (props.multiple) {
      setActiveKey(keyOf(i));
      const has = props.value.includes(option.value);
      props.onValueChange?.(has ? props.value.filter((v) => v !== option.value) : [...props.value, option.value]);
    } else props.onValueChange?.(option.value);
  }

  function go(i: number | undefined) {
    if (i === undefined) return;
    setActiveKey(keyOf(i));
    reveal(listRef.current, idOf(i));
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    // Esc e Tab são da camada; o resto morre aqui (atalhos da página, canvas, menus em volta).
    if (e.key === "Escape" || e.key === "Tab") return;
    e.stopPropagation();
    const target = e.target as HTMLElement;
    const inSearch = target === searchRef.current;
    if (e.nativeEvent.isComposing || (!inSearch && target.closest("button, a"))) return;
    if (e.key === "Enter" || (e.key === " " && !inSearch)) {
      e.preventDefault();
      if (hasList && active !== undefined) choose(active);
      return;
    }
    if (!hasList || !order.length) return;
    const pos = active === undefined ? -1 : order.indexOf(active);
    let next: number | undefined;
    if (e.key === "ArrowDown") next = order[(pos + 1) % order.length];
    else if (e.key === "ArrowUp") next = order[(Math.max(pos, 0) - 1 + order.length) % order.length];
    // Com texto na busca, Home e End andam no texto.
    else if (e.key === "Home" && !(inSearch && query)) next = order[0];
    else if (e.key === "End" && !(inSearch && query)) next = order[order.length - 1];
    if (next !== undefined) {
      e.preventDefault();
      return go(next);
    }
    if (inSearch || e.key.length !== 1 || e.ctrlKey || e.metaKey || e.altKey) return;
    // Digitar a letra: próximo item que começa com o que foi digitado (janela de 700 ms).
    const now = e.timeStamp;
    const buffer = foldText((now - typed.current.at > 700 ? "" : typed.current.text) + e.key);
    typed.current = { text: buffer, at: now };
    const names = order.filter((i) => i !== CREATE);
    const ahead = [...names.slice(pos + 1), ...names.slice(0, pos + 1)];
    // Continuando a mesma palavra, o item atual ainda vale.
    if (buffer.length > 1 && active !== undefined && active !== CREATE) ahead.unshift(active);
    go(ahead.find((i) => foldText(optionText(flat[i])).startsWith(buffer)));
  }

  const focusInside = () => (searchRef.current ?? listRef.current ?? rootRef.current)?.focus({ preventScroll: true });

  const row = ({ option: o, index: i }: { option: D4Option; index: number }) => {
    const isSelected = selected.has(o.value);
    const isActive = active === i;
    return (
      <div
        key={`${o.value}-${i}`}
        id={idOf(i)}
        role="option"
        aria-selected={isSelected}
        aria-disabled={o.disabled || undefined}
        data-active={isActive || undefined}
        data-tone={o.danger ? "danger" : undefined}
        data-value={o.value}
        className={cn("d4-ol-item", itemClassName)}
        onClick={() => choose(i)}
        onPointerMove={(e) => {
          if (e.pointerType === "mouse" && !o.disabled && !isActive) setActiveKey(keyOf(i));
        }}
      >
        {renderOption ? (
          <span className="d4-ol-own">{renderOption(o, { selected: isSelected, active: isActive })}</span>
        ) : (
          <>
            {o.icon ? (
              <span className="d4-ol-ic" aria-hidden>
                {o.icon}
              </span>
            ) : null}
            <span className="d4-ol-t">
              <span className="d4-ol-l">{o.label}</span>
              {o.description ? <span className="d4-ol-d">{o.description}</span> : null}
            </span>
          </>
        )}
        {o.trailing ? <span className="d4-ol-tr">{o.trailing}</span> : null}
        <IconCheck className="d4-ol-ck" data-on={isSelected || undefined} aria-hidden />
      </div>
    );
  };

  return (
    <div
      ref={rootRef}
      tabIndex={-1}
      className={cn("d4-ol", className)}
      data-wrap={wrapLabels || undefined}
      onKeyDown={onKeyDown}
    >
      {searchable ? (
        <div className="d4-ol-search">
          <IconSearch aria-hidden />
          <input
            ref={searchRef}
            type="text"
            role="combobox"
            aria-label={searchPlaceholder.replace(/(…|\.\.\.)$/, "")}
            aria-autocomplete="list"
            aria-expanded={hasList}
            aria-controls={hasList ? listId : undefined}
            aria-activedescendant={activeId}
            autoComplete="off"
            spellCheck={false}
            placeholder={searchPlaceholder}
            value={query}
            onChange={(e) => changeQuery(e.target.value)}
          />
        </div>
      ) : null}
      {loading ? (
        <div className="d4-ol-state" role="status" aria-busy="true" style={{ flexBasis: basis }}>
          <span className="sr-only">Carregando…</span>
          {["62%", "48%", "70%"].map((w) => (
            <div key={w} className="d4-ol-skel" aria-hidden>
              <D4Skeleton width={20} height={20} radius={6} />
              <D4Skeleton width={w} height={14} />
            </div>
          ))}
        </div>
      ) : error ? (
        <div className="d4-ol-msg" role="alert" style={{ flexBasis: basis }}>
          <p data-tone="danger">
            <IconAlertCircle aria-hidden />
            <span>{error === true ? "Não foi possível carregar." : error}</span>
          </p>
          {onRetry ? (
            <button
              type="button"
              className="d4-btn"
              onClick={() => {
                // O botão some ao carregar: o foco espera na lista.
                rootRef.current?.focus({ preventScroll: true });
                onRetry();
              }}
            >
              Tentar de novo
            </button>
          ) : null}
        </div>
      ) : hasList ? (
        <div
          ref={listRef}
          id={listId}
          role="listbox"
          aria-label={label}
          aria-multiselectable={props.multiple || undefined}
          aria-activedescendant={searchable ? undefined : activeId}
          tabIndex={searchable ? -1 : 0}
          className="d4-ol-list"
          style={{ flexBasis: basis }}
          // Segura o foco onde está (busca ou lista) ao clicar numa opção.
          onMouseDown={(e) => {
            if (e.target !== e.currentTarget) e.preventDefault();
          }}
        >
          {groups.map((g, n) =>
            g.title ? (
              <div key={g.title} role="group" aria-labelledby={`${uid}-g${n}`} className="d4-ol-group">
                <div id={`${uid}-g${n}`} className="d4-ol-label">
                  {g.title}
                </div>
                {g.items.map(row)}
              </div>
            ) : (
              <React.Fragment key="">{g.items.map(row)}</React.Fragment>
            ),
          )}
          {canCreate ? (
            <div
              id={idOf(CREATE)}
              role="option"
              aria-selected={false}
              data-active={active === CREATE || undefined}
              className="d4-ol-item d4-ol-new"
              onClick={() => choose(CREATE)}
              onPointerMove={(e) => {
                if (e.pointerType === "mouse") setActiveKey("c");
              }}
            >
              <span className="d4-ol-ic" aria-hidden>
                <IconPlus />
              </span>
              <span className="d4-ol-t">
                <span className="d4-ol-l">{createLabel(text)}</span>
              </span>
            </div>
          ) : null}
        </div>
      ) : (
        <div className="d4-ol-msg" role="status" style={{ flexBasis: basis }}>
          <p>{text ? "Nada encontrado" : emptyText}</p>
          {text ? (
            <button
              type="button"
              className="d4-btn"
              onClick={() => {
                changeQuery("");
                searchRef.current?.focus({ preventScroll: true });
              }}
            >
              Limpar busca
            </button>
          ) : null}
        </div>
      )}
      {props.multiple && !blocked ? (
        <div className="d4-ol-foot">
          <span role="status">{selectedText(selected.size)}</span>
          <button
            type="button"
            className="d4-btn"
            disabled={!props.value.length}
            onClick={() => {
              const locked = new Set(options.filter((o) => o.disabled).map((o) => o.value));
              props.onValueChange?.(props.value.filter((v) => locked.has(v)));
              focusInside();
            }}
          >
            Limpar
          </button>
          {onDone ? (
            <button type="button" className="d4-btn d4-btn-primary d4-ol-done" onClick={onDone}>
              Pronto
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

/** "Nenhum selecionado", "1 selecionado", "3 selecionados". */
export function selectedText(n: number): string {
  return n === 0 ? "Nenhum selecionado" : n === 1 ? "1 selecionado" : `${n} selecionados`;
}
