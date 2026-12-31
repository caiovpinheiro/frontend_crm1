"use client";

import { useEffect, useRef, useState } from "react";
// Código movido de `contacts/client-page`: a clássica usa estes ícones (lucide) e tem de ficar
// com o mesmo desenho; o lint só aceita tabler em arquivo novo.
// eslint-disable-next-line no-restricted-imports
import { Building2, Check, Search, X } from "lucide-react";

import { D4OptionList } from "@/components/crm/d4/d4-option-list";
import { D4ChoiceLayer, D4SelectTrigger, useD4Choice } from "@/components/crm/d4/d4-select";
import { formControlClass } from "@/components/ui/form-dialog";
import { useCompanies } from "@/features/directory-v2/hooks";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";
import { cn } from "@/lib/utils";

/** Busca e escolhe a empresa de um contato (formulário de Contatos e edição rápida). */
export function CompanyPicker({ valueId, valueName, onChange }: {
  valueId: string | null; valueName: string | null;
  onChange: (id: string | null, name: string | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [debounced, setDebounced] = useState("");

  useEffect(() => {
    const t = setTimeout(() => setDebounced(q.trim()), 250);
    return () => clearTimeout(t);
  }, [q]);

  const ref = useRef<HTMLButtonElement>(null);
  const choice = useD4Choice(ref);
  const { data, isLoading } = useCompanies({ search: debounced || undefined, page: 1, perPage: 20, enabled: open || choice.open });
  const options = data?.items ?? [];
  // Nova interface: o "x" é um botão ao lado (botão dentro de botão reprova no leitor de tela).
  const d4 = useUiD4Active();

  if (d4) {
    const close = () => { choice.close(); setQ(""); };
    return (
      <div className="relative">
        <D4SelectTrigger ref={ref} open={choice.open} empty={!valueName} className={valueName && valueId ? "d4-jan-picker" : undefined} onClick={choice.toggle} onArrow={choice.show}>
          {valueName ?? "Sem empresa"}
        </D4SelectTrigger>
        {valueName && valueId ? (
          <button type="button" aria-label="Remover vínculo de empresa" onClick={() => onChange(null, null)} className="d4-jan-unlink">
            <X className="size-3.5" />
          </button>
        ) : null}
        <D4ChoiceLayer {...choice.layer} onClose={close} anchor={ref} label="Empresa">
          <D4OptionList
            label="Empresa"
            searchable
            searchPlaceholder="Buscar empresa..."
            filter={false}
            onQueryChange={setQ}
            loading={isLoading}
            emptyText={debounced ? "Nenhuma empresa encontrada." : "Digite para buscar."}
            options={options.map((co) => ({ value: co.id, label: co.name }))}
            value={valueId}
            onValueChange={(id) => {
              const co = options.find((o) => o.id === id);
              if (co) onChange(co.id, co.name);
              close();
            }}
          />
        </D4ChoiceLayer>
      </div>
    );
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={cn(formControlClass, "flex w-full items-center justify-start gap-2 px-3 text-left outline-none focus:border-primary focus:ring-2 focus:ring-primary/20")}
      >
        {valueName ? (
          <span className="inline-flex min-w-0 items-center gap-1.5 rounded-full border border-border bg-card px-2.5 py-1 text-[13px] text-foreground">
            <Building2 className="size-3.5 shrink-0 text-primary" />
            <span className="truncate">{valueName}</span>
            {valueId ? (
              <span
                role="button"
                tabIndex={0}
                aria-label="Remover vínculo de empresa"
                onClick={(e) => { e.stopPropagation(); onChange(null, null); }}
                className="flex size-4 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary hover:text-destructive"
              >
                <X className="size-3" />
              </span>
            ) : null}
          </span>
        ) : (
          <span className="flex min-w-0 items-center gap-2 text-[13px] text-muted-foreground">
            <Building2 className="size-4 shrink-0" />
            Sem empresa vinculada
          </span>
        )}
      </button>
      {open && (
        <div className="absolute left-0 right-0 top-[calc(100%+4px)] z-10 max-h-56 overflow-hidden rounded-xl border border-border bg-card shadow-lg">
          <div className="flex items-center gap-2 border-b border-border px-2.5 py-2">
            <Search className="size-3.5 text-muted-foreground" />
            <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar empresa..." className="w-full bg-transparent text-[13px] text-foreground outline-none" />
          </div>
          <div className="max-h-44 overflow-y-auto py-1">
            {isLoading ? (
              <div className="px-3 py-2 text-[12px] text-muted-foreground">Carregando...</div>
            ) : options.length === 0 ? (
              <div className="px-3 py-2 text-[12px] text-muted-foreground">{debounced ? "Nenhuma empresa encontrada." : "Digite para buscar."}</div>
            ) : options.map((co) => {
              const active = co.id === valueId;
              return (
                <button key={co.id} type="button" onClick={() => { onChange(co.id, co.name); setOpen(false); setQ(""); }} className="flex w-full items-center justify-between gap-2 px-3 py-1.5 text-left text-[13px] text-foreground hover:bg-secondary">
                  <span className="truncate">{co.name}</span>
                  {active && <Check className="size-3.5 shrink-0 text-primary" />}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
