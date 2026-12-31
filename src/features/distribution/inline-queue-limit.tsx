"use client";

import { useState } from "react";
import { toast } from "sonner";
import { useUpdateResponsible } from "@/features/distribution/hooks";
import { D4Input } from "@/components/crm/d4/d4-field";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";

export function InlineQueueLimit({
  userId,
  value,
  canEdit,
}: {
  userId: string;
  value: number;
  canEdit: boolean;
}) {
  const d4 = useUiD4Active();
  const updateMut = useUpdateResponsible();
  const [draft, setDraft] = useState(String(value));
  const [focused, setFocused] = useState(false);

  // Fora de foco, o campo acompanha o valor real (mesma regra de antes, sem efeito): quando `value` ou
  // `focused` muda, guarda o par visto e, se não estiver em foco, refaz o rascunho.
  const [seen, setSeen] = useState({ value, focused: false });
  if (seen.value !== value || seen.focused !== focused) {
    setSeen({ value, focused });
    if (!focused) setDraft(String(value));
  }

  const commit = () => {
    setFocused(false);
    const next = Math.max(0, Math.floor(Number(draft) || 0));
    setDraft(String(next));
    if (next === value) return;
    updateMut.mutate(
      { userId, input: { queueLimit: next } },
      {
        onSuccess: () => toast.success("Limite de fila atualizado."),
        onError: (err) => toast.error(err.message || "Erro ao salvar limite de fila."),
      },
    );
  };

  if (!canEdit) {
    return (
      <span className="block w-full font-display text-[15px] font-bold tabular-nums text-foreground">
        {value}
      </span>
    );
  }

  const Field = d4 ? D4Input : "input";
  return (
    <Field
      {...(d4 ? { compact: true } : null)}
      type="number"
      min={0}
      inputMode="numeric"
      value={draft}
      disabled={updateMut.isPending}
      onChange={(e) => setDraft(e.target.value)}
      onFocus={(e) => {
        setFocused(true);
        e.currentTarget.select();
      }}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
        if (e.key === "Escape") {
          setDraft(String(value));
          setFocused(false);
          e.currentTarget.blur();
        }
      }}
      aria-label="Limite de fila"
      title="Editar limite de fila"
      className={d4 ? "d4-num" : "w-full min-w-0 rounded-[var(--radius-md)] border border-transparent bg-transparent px-0 py-0.5 text-left font-display text-[15px] font-bold tabular-nums text-foreground outline-none transition-colors hover:border-border hover:bg-secondary focus:border-primary focus:bg-secondary disabled:opacity-60"}
    />
  );
}
