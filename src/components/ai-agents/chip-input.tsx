"use client";

import { IconPlus as Plus } from "@tabler/icons-react";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

/** Aceita `"Suporte"` e `{ name: "Suporte" }` — cache de outra aba
 * pode entregar o objeto, e isso não pode virar "[object Object]" nem
 * quebrar o render no meio do filtro. */
function asName(raw: unknown): string {
  if (typeof raw === "string") return raw.trim();
  if (raw && typeof raw === "object") {
    const name = (raw as { name?: unknown }).name;
    if (typeof name === "string") return name.trim();
  }
  return "";
}

export function ChipInput({
  values,
  onChange,
  placeholder,
  suggestions,
  variant,
  inputId,
  inputLabel,
}: {
  values: string[];
  onChange: (next: string[]) => void;
  placeholder?: string;
  suggestions?: Array<string | { name?: string | null }>;
  /** Aparência da nova interface (D4). */
  variant?: "d4";
  /** Liga o campo ao rótulo de fora. */
  inputId?: string;
  inputLabel?: string;
}) {
  const d4 = variant === "d4";
  const [draft, setDraft] = React.useState("");
  const listId = React.useId().replace(/:/g, "");

  const add = (raw: string) => {
    const v = raw.trim();
    if (!v) return;
    if (values.some((x) => asName(x).toLowerCase() === v.toLowerCase())) {
      setDraft("");
      return;
    }
    onChange([...values, v]);
    setDraft("");
  };

  const unusedSuggestions = React.useMemo(() => {
    const seen = new Set<string>();
    const out: string[] = [];
    for (const raw of suggestions ?? []) {
      const name = asName(raw);
      const key = name.toLowerCase();
      if (!name || seen.has(key)) continue;
      seen.add(key);
      if (values.some((v) => asName(v).toLowerCase() === key)) continue;
      out.push(name);
    }
    return out;
  }, [suggestions, values]);

  return (
    <div className={d4 ? "d4-ag-list" : "space-y-2"}>
      <div className={d4 ? "d4-ag-li-add" : "flex gap-2"}>
        <Input
          id={inputId}
          aria-label={inputLabel}
          value={draft}
          list={unusedSuggestions.length ? listId : undefined}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={() => {
            if (draft.trim()) add(draft);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              e.stopPropagation();
              add(draft);
            }
          }}
          placeholder={placeholder}
        />
        {d4 ? (
          <button type="button" className="d4-btn d4-ag-add" onClick={() => add(draft)}>
            <Plus aria-hidden />
            <span>Adicionar</span>
          </button>
        ) : (
          <Button type="button" variant="outline" onClick={() => add(draft)}>
            <Plus className="size-4" />
            Adicionar
          </Button>
        )}
      </div>
      {unusedSuggestions.length > 0 && (
        <datalist id={listId}>
          {unusedSuggestions.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
      )}
      {values.length > 0 && (
        <div className={d4 ? "d4-ag-chips" : "flex flex-wrap gap-1.5"}>
          {values.map((k, i) => {
            const label = asName(k);
            if (!label) return null;
            return (
              <span
                key={`${label}-${i}`}
                className={d4 ? "d4-ag-word" : "inline-flex items-center gap-1 rounded-full border bg-muted/40 px-2.5 py-1 text-[12px]"}
              >
                {label}
                <button
                  type="button"
                  onClick={() => onChange(values.filter((_, j) => j !== i))}
                  className={d4 ? undefined : "text-muted-foreground hover:text-destructive"}
                  aria-label={`Remover "${label}"`}
                >
                  ×
                </button>
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
}
