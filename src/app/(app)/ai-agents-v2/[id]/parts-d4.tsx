"use client";

/**
 * Peças das abas "Conhecimento" e "Assuntos e ações" na nova interface (D4,
 * protótipo d4-ag.js): partes da aba, lista de ligar e desligar, pergunta com
 * botão e o cartão de edição que toma o lugar da lista.
 */
import * as React from "react";
import { IconCircleCheck, IconLoader2, IconPlus, IconSearch, IconX, type Icon } from "@tabler/icons-react";

import { CHIPS_MAX, Switch } from "./form";
import { D4Seg } from "./ui";
import { useFieldInfo } from "./form-context";

/** Partes de uma aba: uma linha de etiquetas, com a aberta marcada. */
export function PartsNavD4({
  label,
  value,
  onChange,
  items,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  items: ReadonlyArray<{ value: string; label: string }>;
}) {
  return (
    <div className="d4-ag-parts" data-inset="" role="group" aria-label={label}>
      {items.map((t) => (
        <button key={t.value} type="button" className="d4-tchip" aria-pressed={t.value === value} onClick={() => onChange(t.value)}>
          {t.label}
        </button>
      ))}
    </div>
  );
}

const fold = (v: string) => v.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Uma linha com chave por item. Lista longa ganha busca e o filtro dos ligados. */
export function ToggleListD4({
  label,
  items,
  selected,
  onChange,
  searchPlaceholder,
  emptyLabel,
  onLabel,
}: {
  label: string;
  items: Array<{ value: string; label: string }>;
  selected: string[];
  onChange: (v: string[]) => void;
  searchPlaceholder: string;
  emptyLabel: string;
  onLabel: string;
}) {
  const [query, setQuery] = React.useState("");
  const [only, setOnly] = React.useState<"all" | "on">("all");
  if (items.length === 0) return <p className="d4-ag-hint">{emptyLabel}</p>;

  const long = items.length > CHIPS_MAX;
  const chosen = new Set(selected);
  const q = fold(query.trim());
  const visible = long
    ? items
        .filter((i) => (only === "all" || chosen.has(i.value)) && (!q || fold(i.label).includes(q)))
        .sort((a, b) => Number(chosen.has(b.value)) - Number(chosen.has(a.value)) || a.label.localeCompare(b.label))
    : items;
  const off = visible.filter((i) => !chosen.has(i.value));
  const toggle = (value: string, on: boolean) => onChange(on ? [...selected, value] : selected.filter((v) => v !== value));

  return (
    <div className="d4-ag-list">
      {long ? (
        <div className="d4-ag-li-add">
          <input
            type="search"
            value={query}
            placeholder={searchPlaceholder}
            aria-label={searchPlaceholder}
            onChange={(e) => setQuery(e.target.value)}
          />
          <D4Seg
            label="Mostrar"
            value={only}
            onChange={setOnly}
            options={[
              { value: "all", label: `Todas (${items.length})` },
              { value: "on", label: `${onLabel} (${selected.length})` },
            ]}
          />
        </div>
      ) : null}
      {q && off.length > 0 ? (
        <button type="button" className="d4-btn d4-ag-add" onClick={() => onChange([...selected, ...off.map((i) => i.value)])}>
          Liberar as {off.length} encontradas
        </button>
      ) : null}
      {visible.length === 0 ? (
        <p className="d4-ag-hint">{only === "on" && !q ? "Nenhuma liberada ainda." : "Nada encontrado."}</p>
      ) : (
        <ul className="d4-ag-toggles" aria-label={label} data-long={long ? "" : undefined}>
          {visible.map((i) => (
            <li key={i.value}>
              <label className="d4-ag-swrow">
                <Switch checked={chosen.has(i.value)} onCheckedChange={(v) => toggle(i.value, v)} aria-label={i.label} />
                <span>{i.label}</span>
              </label>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Uma pergunta e o botão que a envia (Enter também envia). */
export function AskD4({
  label,
  placeholder,
  value,
  onChange,
  onAsk,
  pending,
  button,
  icon: Glyph = IconSearch,
  inputId,
  onBlur,
}: {
  label: string;
  placeholder: string;
  value: string;
  onChange: (v: string) => void;
  onAsk: () => void;
  pending: boolean;
  button: string;
  icon?: Icon;
  /** Liga o campo ao rótulo de fora, no lugar de `label`. */
  inputId?: string;
  onBlur?: () => void;
}) {
  const ready = Boolean(value.trim()) && !pending;
  return (
    <form
      className="d4-ag-li-add"
      onSubmit={(e) => {
        e.preventDefault();
        if (ready) onAsk();
      }}
    >
      <input
        id={inputId}
        value={value}
        placeholder={placeholder}
        aria-label={inputId ? undefined : label}
        autoComplete="off"
        onChange={(e) => onChange(e.target.value)}
        onBlur={onBlur}
      />
      <button type="submit" className="d4-btn d4-ag-add" disabled={!ready}>
        {pending ? <IconLoader2 className="animate-spin" aria-hidden /> : <Glyph aria-hidden />}
        <span>{button}</span>
      </button>
    </form>
  );
}

/** Lista de textos com "Adicionar" embaixo: entra o que foi digitado, sem repetir. */
export function AddListD4({
  values,
  onChange,
  itemLabel,
  placeholder,
  editable,
}: {
  values: string[];
  onChange: (v: string[]) => void;
  itemLabel: string;
  placeholder: string;
  /** Cada item pode ser corrigido no lugar; vazio ao sair, some. */
  editable?: boolean;
}) {
  const [text, setText] = React.useState("");
  const field = useFieldInfo();
  const add = () => {
    const value = text.trim();
    if (!value) return;
    if (!values.some((v) => v.toLowerCase() === value.toLowerCase())) onChange([...values, value]);
    setText("");
  };
  return (
    <div className="d4-ag-list">
      {values.length > 0 ? (
        <ul className="d4-ag-li">
          {values.map((v, i) => (
            <li key={i} className="d4-ag-li-i">
              {editable ? (
                <input
                  className="d4-ag-li-t"
                  value={v}
                  aria-label={`${itemLabel} ${i + 1}`}
                  onChange={(e) => onChange(values.map((x, j) => (j === i ? e.target.value : x)))}
                  onBlur={() => {
                    if (!v.trim()) onChange(values.filter((_, j) => j !== i));
                  }}
                />
              ) : (
                <span className="d4-ag-doct">{v}</span>
              )}
              <button
                type="button"
                className="d4-btn"
                data-variant="icon"
                aria-label={`Remover ${itemLabel}: ${v}`}
                onClick={() => onChange(values.filter((_, j) => j !== i))}
              >
                <IconX aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <AskD4
        label={`Novo ${itemLabel}`}
        inputId={field?.controlId}
        placeholder={placeholder}
        value={text}
        onChange={setText}
        onAsk={add}
        onBlur={add}
        pending={false}
        button="Adicionar"
        icon={IconPlus}
      />
    </div>
  );
}

/** Cartão que edita um item no lugar da lista. O foco começa no título dele. */
export function EditorCardD4({
  kicker,
  title,
  onClose,
  children,
}: {
  kicker: string;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const id = React.useId();
  const head = React.useRef<HTMLHeadingElement>(null);
  React.useEffect(() => {
    head.current?.focus({ preventScroll: true });
    head.current?.closest("section")?.scrollIntoView?.({ block: "nearest" });
  }, []);
  return (
    <section className="d4-scard d4-ag-c d4-ag-ted" aria-labelledby={id}>
      <div className="d4-ag-chead">
        <div className="d4-ag-tedt">
          <p className="d4-meta">{kicker}</p>
          <h3 id={id} ref={head} tabIndex={-1} className="d4-scard-title">
            {title}
          </h3>
        </div>
        <button type="button" className="d4-btn" data-variant="ghost" onClick={onClose}>
          <IconX aria-hidden />
          <span>Fechar</span>
        </button>
      </div>
      {children}
      <div className="d4-ag-tedf">
        <span className="d4-ag-save">
          <IconCircleCheck aria-hidden />
          Salvo no rascunho automaticamente
        </span>
        <button type="button" className="d4-btn d4-ag-hb d4-ag-pub" onClick={onClose}>
          Pronto
        </button>
      </div>
    </section>
  );
}

/**
 * Ao fechar a edição o foco volta ao "Editar" do mesmo item. Os botões da lista
 * têm `data-edit` com o id do item.
 */
export function useReturnToList(openId: string | null): React.RefObject<HTMLUListElement | null> {
  const list = React.useRef<HTMLUListElement>(null);
  const last = React.useRef<string | null>(null);
  React.useEffect(() => {
    const from = last.current;
    last.current = openId;
    if (openId || !from) return;
    list.current?.querySelector<HTMLElement>(`[data-edit="${CSS.escape(from)}"]`)?.focus();
  }, [openId]);
  return list;
}
