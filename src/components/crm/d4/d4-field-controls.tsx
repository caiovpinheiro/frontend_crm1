"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type ComponentPropsWithRef,
  type DragEvent,
  type ReactNode,
} from "react";
import { IconCheck, IconChevronDown, IconUpload, IconX } from "@tabler/icons-react";

import { cn } from "@/lib/utils";

import { useD4FieldContext } from "./d4-field";

/**
 * Controles de escolha e de arquivo da nova interface (D4): interruptor, caixa,
 * cartão de opção, arquivo e seção recolhível. Controlados, sem validar nem
 * gravar. CSS em `d4-overlays.css` (seção "Campos").
 */

/**
 * Só leitura em caixa/rádio nativos: `preventDefault` no clique desalinha o DOM de um campo
 * controlado no React, então deixa-se o navegador marcar e volta-se ao valor de origem (o atributo
 * `checked`, que o React mantém em dia) logo depois do clique. Rádio: o grupo todo volta.
 */
function holdChecked(el: HTMLInputElement) {
  queueMicrotask(() => {
    const group =
      el.type === "radio" && el.name
        ? [...(el.form ?? el.getRootNode() as ParentNode).querySelectorAll<HTMLInputElement>('input[type="radio"]')].filter((r) => r.name === el.name)
        : [el];
    for (const r of group) r.checked = r.defaultChecked;
  });
}

/* ───────── Interruptor ───────── */

export type D4SwitchProps = Omit<ComponentPropsWithRef<"button">, "onChange" | "role" | "children"> & {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  /** Texto ao lado. Sem ele, dê `aria-label` ou `aria-labelledby`. */
  label?: ReactNode;
  /** Explicação curta abaixo do texto. */
  description?: ReactNode;
  /** Só leitura: mostra o valor com contraste normal, não muda e continua focável (`aria-readonly`). Diferente de `disabled`. */
  readOnly?: boolean;
};

/** Interruptor (`role="switch"`, pele `.d4-sw` de 46 × 28). A linha inteira clica e tem 44 px. */
export function D4Switch({ checked, onCheckedChange, label, description, className, id: idProp, onClick, readOnly = false, ...props }: D4SwitchProps) {
  const auto = useId();
  const ctx = useD4FieldContext();
  const id = idProp ?? ctx?.id ?? `d4s-${auto}`;
  const button = (
    <button
      type="button"
      {...props}
      id={id}
      role="switch"
      aria-checked={checked}
      aria-readonly={readOnly || undefined}
      data-readonly={readOnly ? "true" : undefined}
      aria-labelledby={label ? `${id}-l` : props["aria-labelledby"]}
      aria-describedby={[props["aria-describedby"], description ? `${id}-d` : undefined, ctx?.describedBy].filter(Boolean).join(" ") || undefined}
      disabled={props.disabled ?? ctx?.disabled}
      className={cn("d4-sw", !label && className)}
      data-size="lg"
      onClick={(e) => {
        onClick?.(e);
        if (!e.defaultPrevented && !readOnly) onCheckedChange(!checked);
      }}
    />
  );
  if (!label) return button;
  return (
    <div className={cn("d4-fld-row", className)} data-disabled={props.disabled ? "true" : undefined} data-readonly={readOnly ? "true" : undefined}>
      <span className="d4-fld-rowtxt">
        <label id={`${id}-l`} htmlFor={id}>
          {label}
        </label>
        {description ? (
          <span className="d4-fld-rowdesc" id={`${id}-d`}>
            {description}
          </span>
        ) : null}
      </span>
      {button}
    </div>
  );
}

/* ───────── Caixa ───────── */

export type D4CheckboxProps = Omit<ComponentPropsWithRef<"input">, "type" | "children"> & {
  label: ReactNode;
  description?: ReactNode;
  /** Traço no meio (marcação parcial), como "marcar todos". */
  indeterminate?: boolean;
  /** Só leitura: mostra o valor, não muda e continua focável (`aria-readonly`; o `readonly` nativo não vale em caixa). */
  readOnly?: boolean;
};

export function D4Checkbox({ label, description, indeterminate = false, readOnly = false, className, id: idProp, ref, onClick, onChange, ...props }: D4CheckboxProps) {
  const auto = useId();
  const id = idProp ?? `d4c-${auto}`;
  const inner = useRef<HTMLInputElement | null>(null);
  useEffect(() => {
    if (inner.current) inner.current.indeterminate = indeterminate;
  }, [indeterminate]);
  return (
    <label className={cn("d4-fld-row d4-fld-check", className)} htmlFor={id} data-disabled={props.disabled ? "true" : undefined} data-readonly={readOnly ? "true" : undefined}>
      <input
        {...props}
        id={id}
        type="checkbox"
        aria-readonly={readOnly || undefined}
        onClick={(e) => {
          if (readOnly) holdChecked(e.currentTarget);
          onClick?.(e);
        }}
        onChange={readOnly ? () => {} : onChange}
        aria-describedby={[props["aria-describedby"], description ? `${id}-d` : undefined].filter(Boolean).join(" ") || undefined}
        ref={(node) => {
          inner.current = node;
          if (typeof ref === "function") ref(node);
          else if (ref) ref.current = node;
        }}
      />
      <span className="d4-fld-rowtxt">
        <span>{label}</span>
        {description ? (
          <span className="d4-fld-rowdesc" id={`${id}-d`}>
            {description}
          </span>
        ) : null}
      </span>
    </label>
  );
}

/* ───────── Cartão de opção ───────── */

export type D4OptionCardProps = Omit<ComponentPropsWithRef<"input">, "type" | "title" | "children"> & {
  /** `radio` escolhe uma (use o mesmo `name`); `checkbox` permite várias. */
  type?: "radio" | "checkbox";
  title: ReactNode;
  description?: ReactNode;
  icon?: ReactNode;
  /**
   * Só leitura: mostra a escolha com contraste normal e não deixa mudar. Caixa (`checkbox`) usa `aria-readonly`;
   * o papel de rádio não aceita esse atributo, então ali vale `aria-disabled="true"` (sem `disabled`, que apagaria o valor).
   */
  readOnly?: boolean;
};

/** Opção em cartão. O marcador (bolinha ou visto) fica à esquerda, como no protótipo, e mostra a escolha além da cor. */
export function D4OptionCard({ type = "radio", title, description, icon, readOnly = false, className, id: idProp, onClick, onChange, ...props }: D4OptionCardProps) {
  const auto = useId();
  const id = idProp ?? `d4o-${auto}`;
  return (
    <label className={cn("d4-opt", className)} htmlFor={id} data-readonly={readOnly ? "true" : undefined}>
      <input
        {...props}
        id={id}
        type={type}
        aria-readonly={readOnly && type === "checkbox" ? true : undefined}
        aria-disabled={readOnly && type === "radio" ? true : undefined}
        onClick={(e) => {
          if (readOnly) holdChecked(e.currentTarget);
          onClick?.(e);
        }}
        onChange={readOnly ? () => {} : onChange}
        aria-describedby={[props["aria-describedby"], description ? `${id}-d` : undefined].filter(Boolean).join(" ") || undefined}
      />
      <span className="d4-opt-mark" data-kind={type} aria-hidden="true">
        {type === "checkbox" ? <IconCheck /> : null}
      </span>
      {icon ? (
        <span className="d4-opt-ic" aria-hidden="true">
          {icon}
        </span>
      ) : null}
      <span className="d4-opt-txt">
        <span className="d4-opt-title">{title}</span>
        {description ? (
          <span className="d4-opt-desc" id={`${id}-d`}>
            {description}
          </span>
        ) : null}
      </span>
    </label>
  );
}

export type D4OptionGroupProps = {
  /** Pergunta do grupo (vira a legenda lida pelo leitor de tela). */
  legend: ReactNode;
  /** Colunas de cartões; 1 em tela estreita de qualquer jeito. */
  columns?: 1 | 2;
  hint?: ReactNode;
  error?: ReactNode;
  required?: boolean;
  className?: string;
  children: ReactNode;
};

/** Agrupa cartões de opção em `fieldset` com legenda, dica e erro. */
export function D4OptionGroup({ legend, columns = 2, hint, error, required, className, children }: D4OptionGroupProps) {
  const auto = useId();
  const hintId = hint ? `d4g-${auto}-hint` : undefined;
  const errId = error ? `d4g-${auto}-err` : undefined;
  return (
    <fieldset className={cn("d4-fld d4-fld-set", className)} aria-describedby={[errId, hintId].filter(Boolean).join(" ") || undefined} aria-invalid={error ? true : undefined}>
      <legend className="d4-fld-label">
        {legend}
        {required ? (
          <>
            <span className="d4-fld-req" aria-hidden="true">
              {" *"}
            </span>
            <span className="sr-only"> (obrigatório)</span>
          </>
        ) : null}
      </legend>
      <div className="d4-opt-grid" data-cols={columns}>
        {children}
      </div>
      {hint ? (
        <p className="d4-fld-hint" id={hintId}>
          {hint}
        </p>
      ) : null}
      {error ? (
        <p className="d4-fld-err" id={errId}>
          <span>{error}</span>
        </p>
      ) : null}
    </fieldset>
  );
}

/* ───────── Arquivo ───────── */

export type D4FileItem = {
  id: string;
  name: string;
  /** Tamanho já legível ("2,4 MB"); quem usa formata. */
  sizeLabel?: string;
  /** 0 a 100 enquanto envia; omita quando não há envio em andamento. */
  progress?: number;
  /** Falha desse arquivo. */
  error?: string;
};

export type D4FileFieldProps = {
  /** Arquivos já escolhidos, com o andamento que a tela recebe. */
  files?: D4FileItem[];
  /** Recebe os arquivos escolhidos ou soltos. Não envia nada. */
  onFiles: (files: File[]) => void;
  onRemove?: (id: string) => void;
  accept?: string;
  multiple?: boolean;
  disabled?: boolean;
  /** Texto de apoio dentro da área ("PDF ou imagem, até 10 MB"). */
  hint?: ReactNode;
  id?: string;
  "aria-describedby"?: string;
  "aria-invalid"?: boolean;
  className?: string;
};

/**
 * Escolher ou arrastar arquivos. A área não filtra por `accept` ao soltar:
 * a tela decide o que aceita (sem validação aqui).
 */
export function D4FileField({ files = [], onFiles, onRemove, accept, multiple = false, disabled, hint, id: idProp, className, ...aria }: D4FileFieldProps) {
  const auto = useId();
  const ctx = useD4FieldContext();
  const id = idProp ?? ctx?.id ?? `d4u-${auto}`;
  const input = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);
  useEffect(() => {
    // O "cancel" do seletor de arquivos sobe até a <dialog> e fecharia a janela.
    const node = input.current;
    const stop = (e: Event) => e.stopPropagation();
    node?.addEventListener("cancel", stop);
    return () => node?.removeEventListener("cancel", stop);
  }, []);
  const off = disabled ?? ctx?.disabled ?? false;
  const invalid = aria["aria-invalid"] ?? ctx?.invalid;
  const describedBy = [aria["aria-describedby"], ctx?.describedBy, hint ? `${id}-h` : undefined].filter(Boolean).join(" ") || undefined;

  function take(list: FileList | null) {
    if (!list || list.length === 0) return;
    const all = Array.from(list);
    onFiles(multiple ? all : all.slice(0, 1));
  }
  function onDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDrag(false);
    if (!off) take(e.dataTransfer.files);
  }

  return (
    <div className={cn("d4-file", className)}>
      <div
        className="d4-file-zone"
        data-dragging={drag ? "true" : undefined}
        data-disabled={off ? "true" : undefined}
        data-invalid={invalid ? "true" : undefined}
        onDragOver={(e) => {
          e.preventDefault();
          if (!off) setDrag(true);
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDrag(false);
        }}
        onDrop={onDrop}
      >
        <IconUpload aria-hidden="true" />
        <button
          type="button"
          id={id}
          className="d4-file-pick"
          disabled={off}
          aria-describedby={describedBy}
          onClick={() => input.current?.click()}
        >
          {multiple ? "Escolher arquivos" : "Escolher arquivo"}
        </button>
        <span className="d4-file-or" aria-hidden="true">
          ou arraste até aqui
        </span>
        {hint ? (
          <span className="d4-file-hint" id={`${id}-h`}>
            {hint}
          </span>
        ) : null}
        <input
          ref={input}
          type="file"
          hidden
          tabIndex={-1}
          accept={accept}
          multiple={multiple}
          disabled={off}
          onChange={(e) => {
            take(e.currentTarget.files);
            e.currentTarget.value = "";
          }}
        />
      </div>
      {files.length > 0 ? (
        <ul className="d4-file-list">
          {files.map((f) => (
            <li key={f.id} className="d4-file-item" data-error={f.error ? "true" : undefined}>
              <span className="d4-file-name">{f.name}</span>
              {f.sizeLabel ? <span className="d4-file-size">{f.sizeLabel}</span> : null}
              {f.error ? <span className="d4-file-err">{f.error}</span> : null}
              {typeof f.progress === "number" && !f.error ? (
                <span
                  className="d4-file-bar"
                  role="progressbar"
                  aria-label={`Envio de ${f.name}`}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(Math.min(100, Math.max(0, f.progress)))}
                >
                  <span style={{ width: `${Math.min(100, Math.max(0, f.progress))}%` }} />
                </span>
              ) : null}
              {onRemove ? (
                <button type="button" className="d4-file-rm" aria-label={`Remover ${f.name}`} disabled={off} onClick={() => onRemove(f.id)}>
                  <IconX aria-hidden="true" />
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

/* ───────── Seção recolhível ───────── */

export type D4SectionProps = {
  title: ReactNode;
  /** Resumo ao lado do título, útil com a seção fechada ("3 itens"). */
  summary?: ReactNode;
  headingLevel?: 2 | 3 | 4;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  className?: string;
  children: ReactNode;
};

/** Seção que abre e fecha. Aberta ou fechada por `open`, ou sozinha com `defaultOpen`. */
export function D4Section({ title, summary, headingLevel = 3, open: openProp, defaultOpen = false, onOpenChange, className, children }: D4SectionProps) {
  const auto = useId();
  const [inner, setInner] = useState(defaultOpen);
  const open = openProp ?? inner;
  const Heading = `h${headingLevel}` as const;
  return (
    <section className={cn("d4-sec", className)} data-open={open ? "true" : "false"}>
      <Heading className="d4-sec-h">
        <button
          type="button"
          id={`d4sec-${auto}-b`}
          className="d4-sec-btn"
          aria-expanded={open}
          aria-controls={`d4sec-${auto}-p`}
          onClick={() => {
            if (openProp === undefined) setInner(!open);
            onOpenChange?.(!open);
          }}
        >
          <span className="d4-sec-title">{title}</span>
          {summary ? <span className="d4-sec-sum">{summary}</span> : null}
          <IconChevronDown aria-hidden="true" />
        </button>
      </Heading>
      <div className="d4-sec-body" id={`d4sec-${auto}-p`} role="region" aria-labelledby={`d4sec-${auto}-b`} hidden={!open}>
        {children}
      </div>
    </section>
  );
}
