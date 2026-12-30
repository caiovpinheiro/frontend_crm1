"use client";

/**
 * Atalhos automáticos na nova interface (D4) — protótipo d4-ag.js
 * `CUIDA.atalhos` e `ruleEditor`: lista com chave e resumo; a edição toma o
 * lugar da lista.
 */
import * as React from "react";
import { IconPencil, IconPlus, IconTrash, IconX } from "@tabler/icons-react";

import { Select, SelectItem, SelectValue } from "@/components/ui/select";

import { CardD4, ChipInput, FieldD4, Input, SelectContent, SelectTrigger, Switch, Textarea } from "./form";
import { EditorCardD4, useReturnToList } from "./parts-d4";
import { ACTION_TYPES, CONDITIONS_WITH_VALUES, CONDITION_PLACEHOLDER, CONDITION_TYPES } from "./rules-options";

type Item = Record<string, unknown>;
type Named = { id: string; name: string };
type Texts = {
  destination: (value: unknown) => string;
  theme: (id: string) => string | undefined;
  model: (id: string) => string | undefined;
};

const list = (v: unknown) => (Array.isArray(v) ? (v as Item[]) : []);
const labelOf = (options: Array<{ value: string; label: string }>, value: string) => options.find((o) => o.value === value)?.label ?? value;

/** "Sempre que a mensagem contiver “boleto”, enviar a mensagem pronta “Segunda via”." */
export function ruleSummary(rule: Item, text: Texts): string {
  const when = list(rule.conditions).map((c) => {
    const type = String(c.type ?? "keywords");
    const values = CONDITIONS_WITH_VALUES.has(type) ? ((c.values as unknown[]) ?? []).map(String).filter(Boolean) : [];
    return `${labelOf(CONDITION_TYPES, type)}${values.length ? ` “${values.join(", ")}”` : ""}`;
  });
  const then = list(rule.actions).map((a) => {
    const type = String(a.type ?? "send_message");
    const label = labelOf(ACTION_TYPES, type);
    if (type === "add_tag" && a.tag) return `${label} “${String(a.tag)}”`;
    if (type === "handoff") return `${label} (${text.destination(a.destination)})`;
    const name = type === "set_theme" ? text.theme(String(a.themeId ?? "")) : type === "send_message_model" ? text.model(String(a.modelId ?? "")) : undefined;
    return name ? `${label} “${name}”` : label;
  });
  return `Sempre que ${when.join(" e ") || "…"}, ${then.join(", ") || "…"}.`;
}

/** Lista curta com o nome dito ao leitor de tela. */
function Pick({ label, value, options, placeholder, onChange }: { label: string; value: string; options: Array<{ value: string; label: string }>; placeholder?: string; onChange: (v: string) => void }) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger aria-label={label}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

const named = (items: Named[]) => items.map((x) => ({ value: x.id, label: x.name }));

export function RulesD4({
  rules,
  themes,
  models,
  text,
  onChange,
  onAdd,
  onRemove,
  renderDestination,
}: {
  rules: Item[];
  themes: Named[];
  models: Named[];
  text: Texts;
  onChange: (rules: Item[]) => void;
  /** Cria a regra e devolve o id dela. */
  onAdd: () => string;
  onRemove: (index: number) => void;
  renderDestination: (value: unknown, onChange: (v: unknown) => void) => React.ReactNode;
}) {
  const [openId, setOpenId] = React.useState<string | null>(null);
  const at = openId === null ? -1 : rules.findIndex((r) => String(r.id) === openId);
  const listRef = useReturnToList(at >= 0 ? openId : null);
  const patch = (i: number, p: Item) => onChange(rules.map((r, j) => (j === i ? { ...r, ...p } : r)));

  if (at >= 0) {
    const rule = rules[at];
    const conditions = list(rule.conditions);
    const actions = list(rule.actions);
    const setCondition = (j: number, c: Item) => patch(at, { conditions: conditions.map((x, k) => (k === j ? c : x)) });
    const setAction = (j: number, a: Item) => patch(at, { actions: actions.map((x, k) => (k === j ? a : x)) });
    return (
      <EditorCardD4 kicker="Atalho" title={String(rule.name || "Nova regra")} onClose={() => setOpenId(null)}>
        <FieldD4 label="Nome do atalho">
          <Input value={String(rule.name ?? "")} placeholder="Ex.: Fora do horário" onChange={(e) => patch(at, { name: e.target.value })} />
        </FieldD4>
        <div className="d4-ag-list">
          <p className="d4-ag-strong">Sempre que</p>
          <ul className="d4-ag-rules">
            {conditions.map((c, j) => {
              const type = String(c.type ?? "keywords");
              return (
                <li key={j} className="d4-ag-rule">
                  <Pick label={`Condição ${j + 1}`} value={type} options={CONDITION_TYPES} onChange={(v) => setCondition(j, { type: v, values: [] })} />
                  {CONDITIONS_WITH_VALUES.has(type) ? (
                    <div className="d4-ag-rulev">
                      <ChipInput
                        values={((c.values as unknown[]) ?? []).map(String)}
                        inputLabel={`Valores da condição ${j + 1}`}
                        placeholder={CONDITION_PLACEHOLDER[type] ?? "Valores"}
                        onChange={(v) => setCondition(j, { ...c, values: v })}
                      />
                    </div>
                  ) : null}
                  <button type="button" className="d4-btn" data-variant="icon" aria-label={`Remover condição ${j + 1}`} disabled={conditions.length < 2} onClick={() => patch(at, { conditions: conditions.filter((_, k) => k !== j) })}>
                    <IconX aria-hidden />
                  </button>
                </li>
              );
            })}
          </ul>
          <button type="button" className="d4-btn" data-variant="ghost" onClick={() => patch(at, { conditions: [...conditions, { type: "keywords", values: [] }] })}>
            <IconPlus aria-hidden />
            <span>e mais uma condição</span>
          </button>
        </div>
        <div className="d4-ag-list">
          <p className="d4-ag-strong">então</p>
          <ul className="d4-ag-rules">
            {actions.map((a, j) => {
              const type = String(a.type ?? "send_message");
              return (
                <li key={j} className="d4-ag-rule">
                  <Pick label={`Ação ${j + 1}`} value={type} options={ACTION_TYPES} onChange={(v) => setAction(j, { type: v })} />
                  <div className="d4-ag-rulev">
                    {type === "send_message" ? (
                      <Textarea rows={2} aria-label={`Mensagem da ação ${j + 1}`} placeholder="Mensagem" value={String(a.message ?? "")} onChange={(e) => setAction(j, { ...a, message: e.target.value })} />
                    ) : type === "add_tag" ? (
                      <Input aria-label={`Nome da etiqueta da ação ${j + 1}`} placeholder="Nome da etiqueta" value={String(a.tag ?? "")} onChange={(e) => setAction(j, { ...a, tag: e.target.value })} />
                    ) : type === "send_message_model" ? (
                      <Pick label={`Mensagem pronta da ação ${j + 1}`} placeholder="Escolha a mensagem pronta…" value={String(a.modelId ?? "")} options={named(models)} onChange={(v) => setAction(j, { ...a, modelId: v })} />
                    ) : type === "set_theme" ? (
                      <Pick label={`Assunto da ação ${j + 1}`} placeholder="Escolher assunto" value={String(a.themeId ?? "")} options={named(themes)} onChange={(v) => setAction(j, { ...a, themeId: v })} />
                    ) : type === "handoff" ? (
                      renderDestination(a.destination, (v) => setAction(j, { ...a, destination: v }))
                    ) : null}
                  </div>
                  <button type="button" className="d4-btn" data-variant="icon" aria-label={`Remover ação ${j + 1}`} disabled={actions.length < 2} onClick={() => patch(at, { actions: actions.filter((_, k) => k !== j) })}>
                    <IconX aria-hidden />
                  </button>
                </li>
              );
            })}
          </ul>
          <button type="button" className="d4-btn" data-variant="ghost" onClick={() => patch(at, { actions: [...actions, { type: "send_message", message: "" }] })}>
            <IconPlus aria-hidden />
            <span>e mais uma ação</span>
          </button>
        </div>
      </EditorCardD4>
    );
  }

  return (
    <CardD4
      title="Atalhos automáticos"
      action={
        <button type="button" className="d4-btn d4-ag-pub" onClick={() => setOpenId(onAdd())}>
          <IconPlus aria-hidden />
          <span>Nova regra</span>
        </button>
      }
    >
      {rules.length === 0 ? (
        <p className="d4-ag-hint">Nenhum atalho.</p>
      ) : (
        <ul ref={listRef} className="d4-ag-themes">
          {rules.map((r, i) => {
            const name = String(r.name || "Atalho sem nome");
            return (
              <li key={String(r.id ?? i)} className="d4-ag-theme">
                <label className="d4-ag-tick">
                  <Switch checked={!!r.enabled} onCheckedChange={(v) => patch(i, { enabled: v })} aria-label={`Atalho ligado: ${name}`} />
                </label>
                <div className="d4-ag-doct">
                  <p className="d4-ag-strong">{name}</p>
                  <p className="d4-ag-hint">{ruleSummary(r, text)}</p>
                </div>
                <button type="button" className="d4-btn d4-btn-card" data-edit={String(r.id)} aria-label={`Editar o atalho “${name}”`} onClick={() => setOpenId(String(r.id))}>
                  <IconPencil aria-hidden />
                  <span>Editar</span>
                </button>
                <button type="button" className="d4-btn" data-variant="icon" aria-label={`Excluir o atalho “${name}”`} onClick={() => onRemove(i)}>
                  <IconTrash aria-hidden />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </CardD4>
  );
}
