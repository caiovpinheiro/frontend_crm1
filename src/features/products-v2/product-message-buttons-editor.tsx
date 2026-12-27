"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { IconPlus, IconTrash } from "@tabler/icons-react";

import { formControlClass, formLabelClass } from "@/components/ui/form-dialog";
import { apiUrl } from "@/lib/api";
import { cn } from "@/lib/utils";
import { D4Field, D4Input, D4Select, D4Textarea } from "@/components/crm/d4";
import { D4O2Group, D4O2Remove } from "@/components/crm/d4/d4-config-o2";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";
import { SelectSwitch } from "@/components/crm/d4/d4-select-switch";

export type ProductButtonAction =
  | { type: "move_queue"; departmentId: string }
  | { type: "start_automation"; automationId: string }
  | { type: "add_tag"; tagId: string }
  | { type: "add_note"; text: string };

export type ProductMessageButton = {
  id: string;
  label: string;
  kind: "grade" | "custom";
  actions: ProductButtonAction[];
};

export const MAX_BUTTONS = 3;
export const MAX_LABEL = 20;
export const MAX_BODY_WITH_BUTTONS = 1024;
export const DEFAULT_GRADE_LABEL = "Ver grade curricular";

const ACTION_LABEL: Record<ProductButtonAction["type"], string> = {
  move_queue: "Mover fila",
  start_automation: "Iniciar automação",
  add_tag: "Adicionar tag",
  add_note: "Adicionar nota",
};
const ACTION_TYPES = Object.keys(ACTION_LABEL) as ProductButtonAction["type"][];

const D4_ACTION_LABEL: Record<ProductButtonAction["type"], string> = {
  move_queue: "Mover para a fila",
  start_automation: "Iniciar automação",
  add_tag: "Adicionar tag",
  add_note: "Adicionar nota",
};

type Opt = { value: string; label: string };

function asList(json: unknown, keys: string[]): Record<string, unknown>[] {
  if (Array.isArray(json)) return json as Record<string, unknown>[];
  if (json && typeof json === "object") {
    for (const key of keys) {
      const v = (json as Record<string, unknown>)[key];
      if (Array.isArray(v)) return v as Record<string, unknown>[];
    }
  }
  return [];
}

async function getJson(path: string): Promise<unknown> {
  const res = await fetch(apiUrl(path));
  if (!res.ok) return [];
  return res.json().catch(() => []);
}

const toOpts = (list: Record<string, unknown>[]): Opt[] =>
  list.map((r) => ({ value: String(r.id), label: String(r.name ?? r.id) }));

function useOptions() {
  const departments = useQuery({
    queryKey: ["product-btn-departments"],
    staleTime: 60_000,
    queryFn: async () => toOpts(asList(await getJson("/api/settings/departments"), ["items", "data", "departments"])),
  });
  const tags = useQuery({
    queryKey: ["product-btn-tags"],
    staleTime: 60_000,
    queryFn: async () => toOpts(asList(await getJson("/api/tags"), ["items", "data", "tags"])),
  });
  const automations = useQuery({
    queryKey: ["product-btn-automations"],
    staleTime: 60_000,
    queryFn: async () => {
      const all: Record<string, unknown>[] = [];
      for (let page = 1; page <= 10; page++) {
        const json = await getJson(`/api/automations?active=true&perPage=100&page=${page}`);
        const items = asList(json, ["items", "automations", "data"]);
        all.push(...items);
        const total = json && typeof json === "object" ? Number((json as Record<string, unknown>).total) : NaN;
        if (items.length === 0 || !Number.isFinite(total) || all.length >= total) break;
      }
      const list = all;
      return toOpts(
        list.filter((a) => a.active === true && (a.triggerType === "manual" || a.allowManualRun === true)),
      );
    },
  });
  return {
    departments: departments.data ?? [],
    tags: tags.data ?? [],
    automations: automations.data ?? [],
  };
}

function emptyAction(type: ProductButtonAction["type"]): ProductButtonAction {
  switch (type) {
    case "move_queue":
      return { type, departmentId: "" };
    case "start_automation":
      return { type, automationId: "" };
    case "add_tag":
      return { type, tagId: "" };
    case "add_note":
      return { type, text: "" };
  }
}

function actionComplete(a: ProductButtonAction): boolean {
  switch (a.type) {
    case "move_queue":
      return !!a.departmentId;
    case "start_automation":
      return !!a.automationId;
    case "add_tag":
      return !!a.tagId;
    case "add_note":
      return a.text.trim().length > 0;
  }
}

/** Erro de validação local de um botão (null = ok). */
export function buttonError(b: ProductMessageButton, all: ProductMessageButton[] = [b]): string | null {
  const label = b.label.trim();
  if (!label) return "Informe o nome do botão.";
  if (label.length > MAX_LABEL) return `Nome com até ${MAX_LABEL} caracteres.`;
  const key = label.toLowerCase();
  const first = all.findIndex((x) => x.label.trim().toLowerCase() === key);
  if (first !== -1 && all[first] !== b) return "Já existe um botão com esse nome.";
  if (b.kind === "custom") {
    if (b.actions.length === 0) return "Adicione ao menos uma ação.";
    if (b.actions.some((a) => a.type === "add_note" && !a.text.trim())) return "Informe o texto da nota.";
    if (b.actions.some((a) => !actionComplete(a))) return "Escolha o destino de cada ação.";
  }
  return null;
}

export function buttonsValid(buttons: ProductMessageButton[]): boolean {
  return buttons.every((b) => buttonError(b, buttons) === null);
}

export function ProductMessageButtonsEditor({
  value,
  onChange,
  kind,
}: {
  value: ProductMessageButton[];
  onChange: (next: ProductMessageButton[]) => void;
  kind: string;
}) {
  const d4 = useUiD4Active();
  const options = useOptions();
  const full = value.length >= MAX_BUTTONS;
  const hasGrade = value.some((b) => b.kind === "grade");

  const update = (i: number, patch: Partial<ProductMessageButton>) =>
    onChange(value.map((b, idx) => (idx === i ? { ...b, ...patch } : b)));
  const remove = (i: number) => onChange(value.filter((_, idx) => idx !== i));
  const setAction = (i: number, j: number, action: ProductButtonAction) =>
    update(i, { actions: value[i].actions.map((a, idx) => (idx === j ? action : a)) });

  if (d4) {
    return (
      <D4O2Group title="Botões" hint={`Até ${MAX_BUTTONS} botões, com nome de até ${MAX_LABEL} caracteres.`}>
        {value.length ? (
          <div className="d4-o2-lines">
            {value.map((button, i) => (
              <div key={i} className="d4-o2-line" data-testid="message-button" role="group" aria-label={`Botão ${i + 1}`}>
                <div className="d4-o2-wide d4-o2-btnname">
                  <D4Field
                    label={`Nome do botão ${i + 1}`}
                    error={buttonError(button, value) ?? undefined}
                    hint={button.kind === "grade" ? "Envia a grade curricular do curso." : undefined}
                  >
                    <D4Input
                      maxLength={MAX_LABEL}
                      value={button.label}
                      onChange={(e) => update(i, { label: e.target.value.slice(0, MAX_LABEL) })}
                    />
                  </D4Field>
                  <D4O2Remove label={`Remover botão ${i + 1}`} onClick={() => remove(i)} />
                </div>
                {button.kind === "custom"
                  ? button.actions.map((action, j) => (
                      <div key={j} className="d4-o2-wide d4-o2-action" data-testid="button-action">
                        <D4Select
                          title="Ação"
                          aria-label={`Ação ${j + 1} do botão ${i + 1}`}
                          className="w-full"
                          options={ACTION_TYPES.map((t) => ({ value: t, label: D4_ACTION_LABEL[t] }))}
                          value={action.type}
                          onValueChange={(v) => setAction(i, j, emptyAction(v as ProductButtonAction["type"]))}
                        />
                        {action.type === "add_note" ? (
                          <D4Textarea
                            rows={2}
                            aria-label="Texto da nota"
                            placeholder="Texto da nota"
                            value={action.text}
                            onChange={(e) => setAction(i, j, { type: "add_note", text: e.target.value })}
                          />
                        ) : (
                          <TargetSelect action={action} options={options} onChange={(next) => setAction(i, j, next)} />
                        )}
                        <D4O2Remove
                          label={`Remover ação ${j + 1} do botão ${i + 1}`}
                          onClick={() => update(i, { actions: button.actions.filter((_, idx) => idx !== j) })}
                        />
                      </div>
                    ))
                  : null}
                {button.kind === "custom" ? (
                  <div className="d4-o2-wide d4-o2-act">
                    {ACTION_TYPES.map((t) => (
                      <button
                        key={t}
                        type="button"
                        className="d4-btn"
                        onClick={() => update(i, { actions: [...button.actions, emptyAction(t)] })}
                      >
                        <IconPlus aria-hidden />
                        {D4_ACTION_LABEL[t]}
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        ) : null}
        {!full ? (
          <div className="d4-o2-act">
            <button
              type="button"
              className="d4-btn"
              onClick={() => onChange([...value, { id: "", label: "", kind: "custom", actions: [] }])}
            >
              <IconPlus aria-hidden />
              Adicionar botão
            </button>
            {kind === "COURSE" && !hasGrade ? (
              <button
                type="button"
                className="d4-btn"
                onClick={() => onChange([...value, { id: "", label: DEFAULT_GRADE_LABEL, kind: "grade", actions: [] }])}
              >
                <IconPlus aria-hidden />
                Botão da grade
              </button>
            ) : null}
          </div>
        ) : null}
      </D4O2Group>
    );
  }

  return (
    <div className="mt-4">
      <label className={formLabelClass}>Botões (até {MAX_BUTTONS})</label>
      <div className="flex flex-col gap-2">
        {value.map((button, i) => {
          const error = buttonError(button, value);
          return (
            <div key={i} className="rounded-xl border border-border bg-card p-3" data-testid="message-button">
              <div className="flex items-center gap-2">
                <input
                  className={formControlClass}
                  aria-label={`Nome do botão ${i + 1}`}
                  placeholder={`Botão ${i + 1}`}
                  maxLength={MAX_LABEL}
                  value={button.label}
                  onChange={(e) => update(i, { label: e.target.value.slice(0, MAX_LABEL) })}
                />
                <span className="shrink-0 text-[11px] text-muted-foreground">
                  {button.label.length}/{MAX_LABEL}
                </span>
                <button
                  type="button"
                  aria-label="Remover"
                  title="Remover"
                  className="shrink-0 rounded-lg p-1.5 text-muted-foreground hover:bg-secondary hover:text-destructive"
                  onClick={() => remove(i)}
                >
                  <IconTrash size={16} />
                </button>
              </div>

              {button.kind === "grade" ? (
                <p className="mt-1.5 text-[11px] text-muted-foreground">Envia a grade curricular do curso.</p>
              ) : (
                <div className="mt-2 flex flex-col gap-2">
                  {button.actions.map((action, j) => (
                    <div key={j} className="flex items-start gap-2" data-testid="button-action">
                      <SelectSwitch
                        className={cn(formControlClass, "w-44 shrink-0")}
                        d4ClassName="w-44 shrink-0"
                        aria-label="Tipo de ação"
                        value={action.type}
                        onValueChange={(v) => setAction(i, j, emptyAction(v as ProductButtonAction["type"]))}
                        options={ACTION_TYPES.map((t) => ({ value: t, label: ACTION_LABEL[t] }))}
                      />
                      <div className="min-w-0 flex-1">
                        {action.type === "add_note" ? (
                          <textarea
                            className={cn(formControlClass, "min-h-[60px]")}
                            aria-label="Texto da nota"
                            placeholder="Texto da nota"
                            value={action.text}
                            onChange={(e) => setAction(i, j, { type: "add_note", text: e.target.value })}
                          />
                        ) : (
                          <TargetSelect action={action} options={options} onChange={(next) => setAction(i, j, next)} />
                        )}
                      </div>
                      <button
                        type="button"
                        aria-label="Remover ação"
                        title="Remover ação"
                        className="shrink-0 rounded-lg px-2 py-1.5 text-muted-foreground hover:bg-secondary hover:text-destructive"
                        onClick={() => update(i, { actions: button.actions.filter((_, idx) => idx !== j) })}
                      >
                        ×
                      </button>
                    </div>
                  ))}
                  <div className="flex flex-wrap gap-1.5">
                    {ACTION_TYPES.map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => update(i, { actions: [...button.actions, emptyAction(t)] })}
                        className="rounded-full border border-dashed border-border px-2.5 py-1 text-[11px] font-semibold text-muted-foreground hover:bg-secondary"
                      >
                        + {ACTION_LABEL[t]}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {error ? <p className="mt-1.5 text-[11px] text-destructive">{error}</p> : null}
            </div>
          );
        })}
      </div>

      {!full && (
        <div className="mt-2 flex flex-wrap gap-2">
          <button
            type="button"
            className="rounded-full border border-dashed border-border px-3 py-1.5 text-[12px] font-semibold text-foreground hover:bg-secondary"
            onClick={() => onChange([...value, { id: "", label: "", kind: "custom", actions: [] }])}
          >
            + Adicionar botão
          </button>
          {kind === "COURSE" && !hasGrade && (
            <button
              type="button"
              className="rounded-full border border-dashed border-border px-3 py-1.5 text-[12px] font-semibold text-foreground hover:bg-secondary"
              onClick={() => onChange([...value, { id: "", label: DEFAULT_GRADE_LABEL, kind: "grade", actions: [] }])}
            >
              + Botão de grade
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function TargetSelect({
  action,
  options,
  onChange,
}: {
  action: Exclude<ProductButtonAction, { type: "add_note" }>;
  options: { departments: Opt[]; tags: Opt[]; automations: Opt[] };
  onChange: (a: ProductButtonAction) => void;
}) {
  let current = "";
  let list: Opt[] = [];
  let placeholder = "";
  let make: (v: string) => ProductButtonAction;
  if (action.type === "move_queue") {
    current = action.departmentId;
    list = options.departments;
    placeholder = "Escolha a fila";
    make = (v) => ({ type: "move_queue", departmentId: v });
  } else if (action.type === "start_automation") {
    current = action.automationId;
    list = options.automations;
    placeholder = "Escolha a automação";
    make = (v) => ({ type: "start_automation", automationId: v });
  } else {
    current = action.tagId;
    list = options.tags;
    placeholder = "Escolha a tag";
    make = (v) => ({ type: "add_tag", tagId: v });
  }
  return (
    <SelectSwitch
      className={formControlClass}
      d4ClassName="w-full"
      aria-label={placeholder}
      placeholder={placeholder}
      value={current}
      onValueChange={(v) => onChange(make(v))}
      options={[{ value: "", label: placeholder }, ...list.map((o) => ({ value: o.value, label: o.label }))]}
    />
  );
}
