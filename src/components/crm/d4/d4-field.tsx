"use client";

import {
  createContext,
  useContext,
  useId,
  type ComponentPropsWithRef,
  type ReactNode,
} from "react";
import { IconAlertCircle } from "@tabler/icons-react";

import { cn } from "@/lib/utils";

import { formatBrlText, formatPhoneText, parseBrlText } from "./d4-field-format";

/**
 * Campos da nova interface (D4): rótulo, dica, erro e controles de texto.
 * Componentes controlados: não validam, não gravam e não buscam nada; quem usa
 * decide o valor e a mensagem de erro. Aceitam `ref` e os atributos nativos.
 * Só têm visual com a chave "Nova interface" ligada (CSS em `d4-overlays.css`).
 *
 * <D4Field label="Nome" hint="Como aparece na lista" error={erro} required>
 *   <D4Input value={v} onChange={(e) => setV(e.target.value)} />
 * </D4Field>
 */

type FieldContextValue = {
  id: string;
  describedBy: string | undefined;
  invalid: boolean;
  required: boolean;
  disabled: boolean;
};

const FieldContext = createContext<FieldContextValue | null>(null);

/** Dados do `D4Field` ao redor (id, aria-describedby…) para controles próprios. */
export function useD4FieldContext(): FieldContextValue | null {
  return useContext(FieldContext);
}

function join(...ids: Array<string | undefined | false>): string | undefined {
  const s = ids.filter(Boolean).join(" ");
  return s || undefined;
}

export type D4FieldProps = {
  /** Texto do rótulo. */
  label: ReactNode;
  /** Dica curta abaixo do controle. */
  hint?: ReactNode;
  /** Mensagem de erro: liga `aria-invalid` e `aria-describedby` no controle. */
  error?: ReactNode;
  /** Mostra o asterisco e diz "(obrigatório)" ao leitor de tela. Não valida. */
  required?: boolean;
  /** Mostra "(opcional)" junto do rótulo. */
  optional?: boolean;
  /** Selo ao lado do rótulo (ex.: `D4PendingBadge`). */
  badge?: ReactNode;
  /** Desliga o controle de dentro (`D4Input`, `D4Textarea`…). */
  disabled?: boolean;
  /** Id do controle (nasce sozinho). */
  id?: string;
  className?: string;
  children: ReactNode;
};

export function D4Field({
  label,
  hint,
  error,
  required = false,
  optional = false,
  badge,
  disabled = false,
  id: idProp,
  className,
  children,
}: D4FieldProps) {
  const auto = useId();
  const id = idProp ?? `d4f-${auto}`;
  const hintId = hint ? `${id}-hint` : undefined;
  const errId = error ? `${id}-err` : undefined;
  const ctx: FieldContextValue = {
    id,
    describedBy: join(errId, hintId),
    invalid: Boolean(error),
    required,
    disabled,
  };
  return (
    <FieldContext.Provider value={ctx}>
      <div className={cn("d4-fld", className)} data-invalid={error ? "true" : undefined}>
        <label className="d4-fld-label" htmlFor={id}>
          {label}
          {required ? (
            <>
              <span className="d4-fld-req" aria-hidden="true">
                {" *"}
              </span>
              <span className="sr-only"> (obrigatório)</span>
            </>
          ) : null}
          {optional && !required ? <span className="d4-fld-opt"> (opcional)</span> : null}
          {badge ? <> {badge}</> : null}
        </label>
        {children}
        {hint ? (
          <p className="d4-fld-hint" id={hintId}>
            {hint}
          </p>
        ) : null}
        {error ? (
          <p className="d4-fld-err" id={errId}>
            <IconAlertCircle aria-hidden="true" />
            <span>{error}</span>
          </p>
        ) : null}
      </div>
    </FieldContext.Provider>
  );
}

/** Junta o que o `D4Field` ao redor entrega com o que o controle recebeu. */
function useControlProps(props: {
  id?: string;
  "aria-describedby"?: string;
  "aria-invalid"?: boolean | "true" | "false" | "grammar" | "spelling";
  required?: boolean;
  disabled?: boolean;
}) {
  const ctx = useContext(FieldContext);
  const own = props["aria-invalid"];
  return {
    id: props.id ?? ctx?.id,
    "aria-describedby": join(props["aria-describedby"], ctx?.describedBy),
    "aria-invalid": own ?? (ctx?.invalid ? true : undefined),
    required: props.required ?? (ctx?.required || undefined),
    disabled: props.disabled ?? (ctx?.disabled || undefined),
  };
}

/* ───────── Texto ───────── */

export type D4InputProps = ComponentPropsWithRef<"input"> & {
  /** 32 px. SÓ para campo dentro de célula de tabela; em formulário e janela vale o de 40. */
  compact?: boolean;
};

/** Campo de texto de uma linha (40 px; 44 no toque; 16 px de fonte no celular). */
export function D4Input({ className, compact = false, ...props }: D4InputProps) {
  const c = useControlProps(props);
  return <input type="text" data-size={compact ? "sm" : undefined} {...props} {...c} className={cn("d4-fld-ctl", className)} />;
}

/* ───────── Área ───────── */

export type D4TextareaProps = ComponentPropsWithRef<"textarea"> & {
  /** Mostra "12/200". Precisa de `maxLength` e de `value`. */
  showCount?: boolean;
};

export function D4Textarea({ className, showCount = false, ...props }: D4TextareaProps) {
  const c = useControlProps(props);
  const auto = useId();
  const counting = showCount && typeof props.maxLength === "number";
  const countId = counting ? `${c.id ?? auto}-count` : undefined;
  const length = typeof props.value === "string" ? props.value.length : 0;
  const area = (
    <textarea
      rows={3}
      {...props}
      {...c}
      aria-describedby={join(c["aria-describedby"], countId)}
      className={cn("d4-fld-ctl d4-fld-area", className)}
    />
  );
  if (!counting) return area;
  return (
    <div className="d4-fld-areawrap">
      {area}
      <p className="d4-fld-count" id={countId}>
        <span className="sr-only">Caracteres: </span>
        {length}/{props.maxLength}
      </p>
    </div>
  );
}

/* ───────── Valor em R$ ───────── */

export type D4MoneyInputProps = Omit<ComponentPropsWithRef<"input">, "type" | "inputMode"> & {
  /**
   * Ao sair do campo, devolve o texto já no formato "18.400,50" (só quando o
   * texto é um número). Quem usa decide se guarda. Não grava nada.
   */
  onValueChange?: (formatted: string) => void;
};

/**
 * Valor em reais: prefixo "R$" fixo, teclado numérico, números alinhados. O texto segue como a pessoa digitou.
 * O "R$" é do campo: `value`/`defaultValue` e o que `onValueChange` entrega vão SEM "R$" ("18.400,50").
 * Se a pessoa colar "R$ 18.400", o texto fica como veio até sair do campo; ao sair,
 * `onValueChange` devolve "18.400,00" (sem o "R$"), e o prefixo não se repete.
 */
export function D4MoneyInput({ className, onValueChange, onBlur, ...props }: D4MoneyInputProps) {
  const c = useControlProps(props);
  return (
    <span className={cn("d4-fld-ctl d4-fld-adorn", className)} data-disabled={c.disabled ? "true" : undefined} data-invalid={c["aria-invalid"] ? "true" : undefined}>
      <span className="d4-fld-pre" aria-hidden="true">
        R$
      </span>
      <input
        placeholder="0,00"
        autoComplete="off"
        {...props}
        {...c}
        className="d4-fld-bare d4-fld-num"
        type="text"
        inputMode="decimal"
        onBlur={(e) => {
          onBlur?.(e);
          if (!onValueChange) return;
          const n = parseBrlText(e.currentTarget.value);
          if (n === null) return;
          const text = formatBrlText(n);
          if (text !== e.currentTarget.value) onValueChange(text);
        }}
      />
    </span>
  );
}

/* ───────── Telefone ───────── */

export type D4PhoneInputProps = Omit<ComponentPropsWithRef<"input">, "type" | "inputMode"> & {
  /**
   * Ao sair do campo, devolve o telefone no formato "+55 (11) 98765-4321" (só
   * quando o CRM reconhece o número). Quem usa decide se guarda. Não grava nada.
   */
  onValueChange?: (formatted: string) => void;
};

export function D4PhoneInput({ className, onValueChange, onBlur, ...props }: D4PhoneInputProps) {
  const c = useControlProps(props);
  return (
    <input
      autoComplete="tel"
      {...props}
      {...c}
      type="tel"
      inputMode="tel"
      className={cn("d4-fld-ctl", className)}
      onBlur={(e) => {
        onBlur?.(e);
        if (!onValueChange) return;
        const text = formatPhoneText(e.currentTarget.value);
        if (text && text !== e.currentTarget.value) onValueChange(text);
      }}
    />
  );
}
