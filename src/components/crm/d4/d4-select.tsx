"use client";

import * as React from "react";
import { IconChevronDown } from "@tabler/icons-react";

import { cn } from "@/lib/utils";
import { d4Scale } from "@/lib/ui-variant";

import { useD4FieldContext } from "./d4-field";
import { D4Layer, type D4LayerAlign, type D4LayerSide } from "./d4-layer";
import { D4OptionList, optionText, selectedText, type D4Option, type D4OptionListProps } from "./d4-option-list";

/* ───────── Camada de uma escolha ───────── */

/**
 * Abrir, fechar e medir o gatilho de uma escolha.
 * `const ref = useRef<HTMLButtonElement>(null); const choice = useD4Choice(ref);`
 * e `<D4ChoiceLayer {...choice.layer} anchor={ref} label="Etapa">`.
 */
export function useD4Choice(anchor: React.RefObject<HTMLElement | null>) {
  const id = React.useId();
  /** Largura do gatilho quando abriu; `null` = fechada. */
  const [width, setWidth] = React.useState<number | null>(null);
  const open = width !== null;
  const show = () => setWidth((anchor.current?.getBoundingClientRect().width ?? 0) / d4Scale());
  const close = () => setWidth(null);
  return {
    open,
    show,
    close,
    toggle: () => (open ? close() : show()),
    layer: { id: `${id}-layer`, open, onClose: close, width: width ?? 0 },
  };
}

export interface D4ChoiceLayerProps {
  id?: string;
  open: boolean;
  onClose: () => void;
  anchor: React.RefObject<HTMLElement | null>;
  /** Nome da camada para leitor de tela. */
  label: string;
  /** Título visível no topo. */
  title?: React.ReactNode;
  /** Largura do gatilho: a lista nunca fica mais estreita que ele. */
  width?: number;
  side?: D4LayerSide;
  align?: D4LayerAlign;
  offset?: number;
  className?: string;
  children: React.ReactNode;
}

/** `D4Layer` pronta para uma `D4OptionList`: título, largura do gatilho, foco e folha no celular. */
export function D4ChoiceLayer({
  id,
  open,
  onClose,
  anchor,
  label,
  title,
  width,
  side,
  align,
  offset = 6,
  className,
  children,
}: D4ChoiceLayerProps) {
  return (
    <D4Layer
      id={id}
      open={open}
      onClose={onClose}
      anchor={anchor}
      side={side}
      align={align}
      offset={offset}
      role="region"
      aria-label={label}
      // `nodrag…`: dentro do canvas do editor a lista não arrasta nem dá zoom.
      className={cn("d4-choice nodrag nopan nowheel min-w-[200px]", className)}
      style={width ? ({ "--d4-choice-w": `${width}px` } as React.CSSProperties) : undefined}
      // O portal devolve eventos à árvore do React: nada daqui chega a quem está em volta.
      onKeyDown={(e) => e.stopPropagation()}
      onFocus={(e) => {
        // No toque o foco vai ao painel (sem abrir o teclado): a lista recebe as teclas.
        if (e.target === e.currentTarget)
          e.currentTarget.querySelector<HTMLElement>('[role="listbox"]')?.focus({ preventScroll: true });
      }}
    >
      {title ? <div className="d4-choice-title">{title}</div> : null}
      {children}
    </D4Layer>
  );
}

/* ───────── Gatilho ───────── */

export interface D4SelectTriggerProps extends React.ComponentPropsWithRef<"button"> {
  open: boolean;
  /** Sem valor: o texto fica apagado. */
  empty?: boolean;
  icon?: React.ReactNode;
  wrap?: boolean;
  /** Chamado nas setas para baixo e para cima com a lista fechada. */
  onArrow?: () => void;
}

/** Gatilho com cara de campo: texto, seta que gira. Dentro de `D4Field` herda nome, dica e erro. */
export function D4SelectTrigger({
  open,
  empty,
  icon,
  wrap,
  onArrow,
  onKeyDown,
  className,
  children,
  ...props
}: D4SelectTriggerProps) {
  const ctx = useD4FieldContext();
  // `combobox` aceita obrigatório e inválido, mas exige nome vindo de fora (rótulo ou aria-label).
  const combobox = Boolean(ctx) || props.role === "combobox";
  return (
    <button
      type="button"
      data-state={open ? "open" : "closed"}
      data-empty={empty || undefined}
      data-wrap={wrap || undefined}
      aria-haspopup="listbox"
      aria-expanded={open}
      {...props}
      role={combobox ? "combobox" : undefined}
      id={props.id ?? ctx?.id}
      disabled={props.disabled ?? ctx?.disabled}
      aria-required={combobox ? (props["aria-required"] ?? (ctx?.required || undefined)) : undefined}
      aria-invalid={combobox ? (props["aria-invalid"] ?? (ctx?.invalid || undefined)) : undefined}
      aria-describedby={[props["aria-describedby"], ctx?.describedBy].filter(Boolean).join(" ") || undefined}
      className={cn("w-full", className, "d4-sel")}
      onKeyDown={(e) => {
        onKeyDown?.(e);
        if (e.defaultPrevented || open || (e.key !== "ArrowDown" && e.key !== "ArrowUp")) return;
        e.preventDefault();
        onArrow?.();
      }}
    >
      {icon ? (
        <span className="d4-ol-ic" aria-hidden>
          {icon}
        </span>
      ) : null}
      <span className="d4-sel-t">{children}</span>
      <IconChevronDown className="d4-sel-chev" aria-hidden />
    </button>
  );
}

/* ───────── Escolha única e múltipla ───────── */

/** O que a lista recebe direto. */
type ListProps = Pick<
  D4OptionListProps,
  | "searchable"
  | "searchPlaceholder"
  | "onQueryChange"
  | "filter"
  | "renderOption"
  | "loading"
  | "error"
  | "onRetry"
  | "emptyText"
  | "onCreate"
  | "createLabel"
  | "wrapLabels"
  | "itemClassName"
>;

interface SelectBaseProps extends ListProps {
  options: readonly D4Option[];
  placeholder?: string;
  /** Título visível no topo da lista. */
  title?: string;
  /** Obrigatório fora de um `D4Field`. */
  "aria-label"?: string;
  "aria-invalid"?: React.AriaAttributes["aria-invalid"];
  "aria-describedby"?: string;
  id?: string;
  disabled?: boolean;
  side?: D4LayerSide;
  align?: D4LayerAlign;
  /** Classes do gatilho (largura, margem). */
  className?: string;
  /** Classes da camada. */
  layerClassName?: string;
}

export interface D4SelectProps extends SelectBaseProps {
  value?: string | null;
  onValueChange?: (value: string) => void;
}

/** Escolha de um valor. `<D4Field label="Etapa"><D4Select options value onValueChange /></D4Field>` */
export function D4Select({
  options,
  value,
  onValueChange,
  placeholder = "Selecione",
  title,
  "aria-label": ariaLabel,
  "aria-invalid": ariaInvalid,
  "aria-describedby": ariaDescribedby,
  id,
  disabled,
  side,
  align,
  className,
  layerClassName,
  ...list
}: D4SelectProps) {
  const ref = React.useRef<HTMLButtonElement>(null);
  const choice = useD4Choice(ref);
  const selected = options.find((o) => o.value === value);
  const label = title ?? ariaLabel ?? placeholder;
  return (
    <>
      <D4SelectTrigger
        ref={ref}
        role="combobox"
        id={id}
        aria-label={ariaLabel}
        aria-invalid={ariaInvalid}
        aria-describedby={ariaDescribedby}
        aria-controls={choice.open ? choice.layer.id : undefined}
        disabled={disabled}
        open={choice.open}
        empty={!selected}
        icon={selected?.icon}
        wrap={list.wrapLabels}
        className={className}
        onClick={choice.toggle}
        onArrow={choice.show}
      >
        {selected?.label ?? placeholder}
      </D4SelectTrigger>
      <D4ChoiceLayer
        {...choice.layer}
        anchor={ref}
        label={label}
        title={title}
        side={side}
        align={align}
        className={layerClassName}
      >
        <D4OptionList
          {...list}
          options={options}
          label={label}
          value={value}
          onValueChange={(v) => {
            onValueChange?.(v);
            choice.close();
          }}
        />
      </D4ChoiceLayer>
    </>
  );
}

export interface D4MultiSelectProps extends SelectBaseProps {
  value: readonly string[];
  onValueChange?: (value: string[]) => void;
}

/** Escolha de vários valores: marca sem fechar; o gatilho mostra os nomes ou "3 selecionados". */
export function D4MultiSelect({
  options,
  value,
  onValueChange,
  placeholder = "Selecione",
  title,
  "aria-label": ariaLabel,
  "aria-invalid": ariaInvalid,
  "aria-describedby": ariaDescribedby,
  id,
  disabled,
  side,
  align,
  className,
  layerClassName,
  ...list
}: D4MultiSelectProps) {
  const ref = React.useRef<HTMLButtonElement>(null);
  const choice = useD4Choice(ref);
  const label = title ?? ariaLabel ?? placeholder;
  const names = value
    .map((v) => options.find((o) => o.value === v))
    .filter((o) => o !== undefined)
    .map((o) => (typeof o.label === "string" ? o.label : optionText(o)));
  return (
    <>
      <D4SelectTrigger
        ref={ref}
        role="combobox"
        id={id}
        aria-label={ariaLabel}
        aria-invalid={ariaInvalid}
        aria-describedby={ariaDescribedby}
        aria-controls={choice.open ? choice.layer.id : undefined}
        disabled={disabled}
        open={choice.open}
        empty={!value.length}
        className={className}
        onClick={choice.toggle}
        onArrow={choice.show}
      >
        {value.length ? (
          <Summary names={names.length === value.length ? names.join(", ") : ""} count={value.length} />
        ) : (
          placeholder
        )}
      </D4SelectTrigger>
      <D4ChoiceLayer
        {...choice.layer}
        anchor={ref}
        label={label}
        title={title}
        side={side}
        align={align}
        className={layerClassName}
      >
        <D4OptionList
          {...list}
          multiple
          options={options}
          label={label}
          value={value}
          onValueChange={onValueChange}
          onDone={choice.close}
        />
      </D4ChoiceLayer>
    </>
  );
}

/** Os nomes, se couberem numa linha; senão a contagem. */
function Summary({ names, count }: { names: string; count: number }) {
  const ref = React.useRef<HTMLSpanElement>(null);
  const [fits, setFits] = React.useState(true);
  React.useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => setFits(el.scrollWidth <= el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, [names]);
  const showNames = fits && names !== "";
  return (
    <>
      {/* Régua invisível: mede os nomes mesmo quando a contagem está à vista. */}
      <span ref={ref} className="d4-sel-rule" aria-hidden>
        {names}
      </span>
      {showNames ? names : selectedText(count)}
    </>
  );
}
