/**
 * Regras de tela do editor de Flow na nova interface. O que vai para o CRM
 * (`toUpsertInput`, `prepareDraftForPublish`, chaves e opções) é o da clássica,
 * importado dela; aqui só ficam os nomes em português e as contas de tela.
 */
import type { D4Option } from "@/components/crm/d4";
import {
  FIELD_TYPE_OPTIONS,
  FLOW_CATEGORY_OPTIONS,
  coerceOptions,
  fieldTypeNeedsOptions,
  isFileFieldType,
  newField,
  resolveFlowFieldKey,
  toUpsertInput,
  type CustomFieldOpt,
  type FlowDefDetail,
  type FlowFieldRow,
  type FlowScreenRow,
  type MappingNativeOpt,
} from "@/features/legacy-v1/settings/message-models/flows-id";

/** Categoria da Meta em português; o valor gravado continua sendo o código dela. */
export const FLOW_CATEGORY_PT: Record<(typeof FLOW_CATEGORY_OPTIONS)[number], string> = {
  LEAD_GENERATION: "Captação de leads",
  SIGN_UP: "Cadastro",
  SIGN_IN: "Entrar na conta",
  APPOINTMENT_BOOKING: "Agendamento",
  CONTACT_US: "Fale conosco",
  CUSTOMER_SUPPORT: "Atendimento ao cliente",
  SURVEY: "Pesquisa",
  OTHER: "Outra",
};

/** Opções de categoria. Código que o CRM não conhece aparece como veio, para não trocar o valor salvo. */
export function categoryOptions(current: string): D4Option[] {
  const list: D4Option[] = FLOW_CATEGORY_OPTIONS.map((value) => ({ value, label: FLOW_CATEGORY_PT[value] }));
  return current && !list.some((o) => o.value === current) ? [...list, { value: current, label: current }] : list;
}

const EXTRA_TYPE_PT: Record<string, string> = {
  SELECT: "Lista (seleção única)",
  CHECKBOX: "Seleção múltipla",
  DOCUMENT: "Envio de arquivo",
  PHOTO: "Envio de foto",
};

export function typeLabel(fieldType: string): string {
  const t = fieldType.toUpperCase();
  return FIELD_TYPE_OPTIONS.find((o) => o.value === t)?.label ?? EXTRA_TYPE_PT[t] ?? "Outro tipo";
}

export function typeOptions(current: string): D4Option[] {
  const list: D4Option[] = FIELD_TYPE_OPTIONS.map((o) => ({ value: o.value, label: o.label }));
  return list.some((o) => o.value === current) ? list : [...list, { value: current, label: typeLabel(current) }];
}

/** Rascunho de tela a partir do que veio do CRM (as opções viram lista, como na clássica). */
export function toDraft(row: FlowDefDetail): FlowDefDetail {
  return {
    ...row,
    screens: row.screens.map((s) => ({ ...s, fields: s.fields.map((f) => ({ ...f, options: coerceOptions(f.options) })) })),
  };
}

/** O que seria enviado ao salvar, em texto: serve para saber se há mudança. */
export function payloadKey(d: FlowDefDetail): string {
  return JSON.stringify(toUpsertInput(d));
}

export function screenName(s: FlowScreenRow, index: number): string {
  return s.title.trim() || `Tela ${index + 1}`;
}

export function questionName(f: FlowFieldRow, index: number): string {
  return f.label.trim() || `Pergunta ${index + 1}`;
}

/**
 * O formulário na ordem em que o CRM publica na Meta: uma tela só, com todos os títulos no
 * começo e depois todas as perguntas (`buildWaFlowJsonObject`, no backend).
 */
export function publishedOrder(d: FlowDefDetail) {
  return {
    titles: d.screens.flatMap((s, screen) => (s.title.trim() ? [{ screen, text: s.title.trim().slice(0, 80) }] : [])),
    questions: d.screens.flatMap((s, screen) => s.fields.map((field, index) => ({ screen, index, field }))),
  };
}

/** Valor de "Gravar em" → ligação gravada (a mesma forma da clássica). */
export function mappingOf(value: string): FlowFieldRow["mapping"] {
  if (value.startsWith("cf:")) return { targetKind: "CUSTOM_FIELD", nativeKey: null, customFieldId: value.slice(3) };
  if (value.startsWith("d:")) return { targetKind: "DEAL_NATIVE", nativeKey: value.slice(2), customFieldId: null };
  if (value.startsWith("n:")) return { targetKind: "CONTACT_NATIVE", nativeKey: value.slice(2), customFieldId: null };
  return null;
}

/**
 * Lista de "Gravar em". Arquivo só entra em campo Documento (mostra o arquivo) ou
 * URL/Texto (só o link), como na clássica. Uma ligação salva que não está na lista
 * aparece com aviso, em vez de sumir.
 */
export function mappingOptions(
  native: MappingNativeOpt[],
  custom: CustomFieldOpt[],
  fieldType: string,
  current: string,
  ready: boolean,
): D4Option[] {
  const kind = (c: CustomFieldOpt) => (c.type ?? "").toUpperCase();
  const out: D4Option[] = [{ value: "", label: "Não gravar" }];
  if (isFileFieldType(fieldType)) {
    for (const c of custom.filter((x) => kind(x) === "DOCUMENT"))
      out.push({ value: `cf:${c.id}`, label: c.label, description: "Mostra o arquivo no negócio", group: "Campos personalizados" });
    for (const c of custom.filter((x) => ["URL", "TEXT"].includes(kind(x))))
      out.push({ value: `cf:${c.id}`, label: c.label, description: "Grava só o link do arquivo", group: "Campos personalizados" });
  } else {
    for (const n of native) out.push({ value: `d:${n.key}`, label: n.label, group: "Campos do negócio" });
    for (const c of custom.filter((x) => kind(x) !== "DOCUMENT"))
      out.push({ value: `cf:${c.id}`, label: c.label, group: "Campos personalizados" });
  }
  if (current && !out.some((o) => o.value === current)) {
    const known = custom.find((c) => `cf:${c.id}` === current);
    out.push({
      value: current,
      label: current.startsWith("n:")
        ? `Campo do contato (${current.slice(2)})`
        : (known?.label ?? (ready ? "Campo fora da lista" : "Campo já escolhido")),
      description: ready ? "Ligação já salva; continua até você trocar" : undefined,
    });
  }
  return out;
}

/** Pergunta nova da clássica, com a próxima chave livre no flow inteiro (a clássica repete a chave entre telas). */
export function newQuestion(d: FlowDefDetail, screen: FlowScreenRow): FlowFieldRow {
  const f = newField(screen);
  const used = new Set(d.screens.flatMap((s) => s.fields.map((x) => x.fieldKey.trim().toLowerCase())));
  let n = screen.fields.length + 1;
  while (used.has(`campo_${n}`)) n += 1;
  return { ...f, fieldKey: `campo_${n}` };
}

export type PublishProblem = { screen: number; fieldId: string | null; at: "key" | "options" | "empty"; message: string };

/** As mesmas três travas da clássica (`publishBlocker`), dizendo também onde está o problema. */
export function publishProblem(d: FlowDefDetail): PublishProblem | null {
  const seen = new Set<string>();
  let i = 0;
  for (const [screen, s] of d.screens.entries()) {
    for (const f of s.fields) {
      i += 1;
      const key = resolveFlowFieldKey(f.fieldKey, f.label, i);
      if (seen.has(key.toLowerCase()))
        return { screen, fieldId: f.id, at: "key", message: `A chave “${key}” está repetida. Cada pergunta precisa de uma chave só dela.` };
      seen.add(key.toLowerCase());
      if (fieldTypeNeedsOptions(f.fieldType) && !(f.options ?? []).some((o) => o.trim()))
        return { screen, fieldId: f.id, at: "options", message: `A pergunta “${f.label.trim() || key}” precisa de pelo menos uma opção.` };
    }
  }
  return seen.size === 0
    ? { screen: 0, fieldId: null, at: "empty", message: "Adicione pelo menos uma pergunta antes de publicar." }
    : null;
}

/** Ao salvar, o CRM recria telas e perguntas com outro código: as abertas continuam abertas pela posição. */
export function remapOpen(open: Record<string, boolean>, from: FlowDefDetail, to: FlowDefDetail): Record<string, boolean> {
  const next: Record<string, boolean> = {};
  from.screens.forEach((s, si) =>
    s.fields.forEach((f, fi) => {
      const id = to.screens[si]?.fields[fi]?.id;
      if (id && f.id in open) next[id] = open[f.id];
    }),
  );
  return next;
}

/** Erros que a Meta devolve ao publicar, em texto. Sem texto conhecido, vai como veio (como na clássica). */
export function validationText(errors: unknown): string {
  if (!Array.isArray(errors) || !errors.length) return "";
  const texts = errors
    .map((e) => (e && typeof e === "object" && typeof (e as { message?: unknown }).message === "string" ? (e as { message: string }).message : ""))
    .filter(Boolean);
  return texts.length ? texts.join(" · ") : JSON.stringify(errors).slice(0, 400);
}
