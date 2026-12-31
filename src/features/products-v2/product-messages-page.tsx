"use client";

import * as React from "react";
import { D4Tip } from "@/components/crm/d4/d4-tip";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { IconMessage, IconPencil, IconPlus, IconTrash } from "@tabler/icons-react";
import { toast } from "sonner";

import { ButtonGlass } from "@/components/crm/button-glass";
import { useConfirm } from "@/components/ui/confirm-dialog";
import {
  FormDialog,
  FormDialogIcon,
  formControlClass,
  formDialogCancelClass,
  formDialogPrimaryClass,
  formLabelClass,
} from "@/components/ui/form-dialog";
import { Textarea } from "@/components/ui/textarea";
import { apiUrl } from "@/lib/api";
import { isDeniedError, loadError } from "@/lib/load-error";
import { D4DeniedState } from "@/components/crm/d4/d4-denied-state";
import { D4LoadError } from "@/components/crm/d4/d4-error-state";
import {
  D4Badge,
  D4Field,
  D4Input,
  D4OptionCard,
  D4OptionGroup,
  D4SettingsCard,
  D4State,
  D4Switch,
  D4Textarea,
} from "@/components/crm/d4";
import { D4TemplatePreview } from "@/components/crm/d4/d4-template";
import { formatWhatsapp } from "@/components/crm/message-bubble/media-helpers";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";
import { cn } from "@/lib/utils";

import {
  DEFAULT_GRADE_LABEL,
  MAX_BODY_WITH_BUTTONS,
  MAX_BUTTONS,
  ProductMessageButtonsEditor,
  buttonsValid,
  type ProductMessageButton,
} from "./product-message-buttons-editor";
import { COURSE_LEVEL_LABEL, KIND_LABEL, type CourseLevel, type ProductKind } from "./types";

type Template = {
  id: string;
  name: string;
  kind: ProductKind;
  courseLevel: CourseLevel | null;
  content: string;
  active: boolean;
  buttons?: ProductMessageButton[];
};

type Variable = { key: string; label: string; sample: string };

/** Botão de grade pré-incluído em mensagens de curso novas (o backend gera o id). */
export function defaultGradeButton(): ProductMessageButton {
  return { id: "", label: DEFAULT_GRADE_LABEL, kind: "grade", actions: [] };
}

/** Botões iniciais do diálogo: template existente mantém os seus; novo de curso nasce com o de grade. */
export function initialDialogButtons(editing: Template | null, kind: ProductKind): ProductMessageButton[] {
  if (editing) return editing.buttons ?? [];
  return kind === "COURSE" ? [defaultGradeButton()] : [];
}

const KINDS: ProductKind[] = ["PHYSICAL", "SERVICE", "COURSE", "JOB_OPENING"];

async function fetchTemplates(): Promise<Template[]> {
  const res = await fetch(apiUrl("/api/product-messages"));
  if (!res.ok) throw loadError("Erro ao carregar mensagens", res.status);
  const data = (await res.json()) as { templates: Template[] };
  return data.templates;
}

async function fetchVariables(kind: ProductKind, level: string): Promise<Variable[]> {
  const params = new URLSearchParams({ kind });
  if (kind === "COURSE" && level) params.set("level", level);
  const res = await fetch(apiUrl(`/api/product-messages/variables?${params}`));
  if (!res.ok) return [];
  const data = (await res.json()) as { variables: Variable[] };
  return data.variables;
}

function scopeLabel(row: Template): string {
  if (row.kind !== "COURSE") return KIND_LABEL[row.kind];
  return row.courseLevel ? `${KIND_LABEL.COURSE} · ${COURSE_LEVEL_LABEL[row.courseLevel]}` : "Curso · todos os níveis";
}

/** `{{parcelas}}` ou com conta: `{{-1(parcelas)}}`, `{{+1(parcelas)}}`. */
const VARIABLE_RE = /\{\{\s*(?:([+-])\s*(\d+)\s*\(\s*([a-zA-Z0-9_.]+)\s*\)|([a-zA-Z0-9_.]+))\s*\}\}/g;

/** Igual ao backend (product-messages.ts). Soma ou subtrai do valor ("12" - 1 → "11"; "164,70" + 1 → "165,70"). Sem número → vazio. */
function shiftValue(value: string, sign: string, amount: string): string {
  const raw = value.trim();
  if (!/^\d+([.,]\d+)?$/.test(raw)) return "";
  const result = Number(raw.replace(",", ".")) + (sign === "-" ? -1 : 1) * Number(amount);
  const decimals = raw.split(/[.,]/)[1]?.length ?? 0;
  const text = result.toFixed(decimals);
  return raw.includes(",") ? text.replace(".", ",") : text;
}

export function fillSample(content: string, variables: Variable[]): string {
  const map = new Map(variables.map((v) => [v.key, v.sample]));
  return content.replace(VARIABLE_RE, (_, sign?: string, amount?: string, mathKey?: string, key?: string) => {
    if (sign && amount && mathKey) return shiftValue(map.get(mathKey.toLowerCase()) ?? "", sign, amount);
    return map.get((key ?? "").toLowerCase()) ?? "";
  });
}

export function ProductMessagesPage() {
  const { confirm, dialog } = useConfirm();
  const d4 = useUiD4Active();
  const queryClient = useQueryClient();
  const [open, setOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<Template | null>(null);

  const { data: templates = [], isLoading, isLoadingError, error, refetch } = useQuery({
    queryKey: ["product-messages"],
    queryFn: fetchTemplates,
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(apiUrl(`/api/product-messages/${id}`), { method: "DELETE" });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { message?: string };
        throw new Error(data.message ?? "Erro ao remover");
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["product-messages"] });
      toast.success(d4 ? "Mensagem excluída." : "Mensagem removida.");
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Erro"),
  });

  const openNew = () => {
    setEditing(null);
    setOpen(true);
  };
  const askRemove = (row: Template) => {
    void confirm({
      title: "Excluir mensagem?",
      description: `“${row.name}” é apagada de vez.`,
      consequences: ["O envio desse tipo de produto volta ao texto atual.", "Mensagens já enviadas não mudam."],
      confirmLabel: "Excluir",
      destructive: true,
    }).then((ok) => {
      if (ok) remove.mutate(row.id);
    });
  };
  const messageDialog = (
    <MessageDialog
      open={open}
      editing={editing}
      onOpenChange={setOpen}
      onSaved={() => {
        setOpen(false);
        queryClient.invalidateQueries({ queryKey: ["product-messages"] });
        queryClient.invalidateQueries({ queryKey: ["product-message-preview"] });
      }}
    />
  );

  if (d4) {
    if (isLoadingError && isDeniedError(error)) return <D4DeniedState to="a Mensagens de produto" />;
    // Nova interface: cartão com a explicação na linha de contexto e a lista
    // (o protótipo não desenhou esta aba; vocabulário de Tags e Produtos).
    const newBtn = (
      <button type="button" className="d4-btn d4-btn-primary d4-o2-main" onClick={openNew}>
        <IconPlus aria-hidden />
        Nova mensagem
      </button>
    );
    return (
      <>
        <D4SettingsCard
          icon={IconMessage}
          title="Mensagens de produto"
          meta="Texto enviado no chat ao encaminhar um produto. Use as variáveis dos dados cadastrados."
          actions={newBtn}
        >
          {isLoading ? (
            <D4State kind="loading" icon={IconMessage} title="Carregando mensagens" headingLevel={3} />
          ) : isLoadingError ? (
            <D4LoadError error={error} onRetry={() => void refetch()} />
          ) : templates.length === 0 ? (
            <D4State
              icon={IconMessage}
              title="Nenhuma mensagem cadastrada"
              text="Sem modelo, o encaminhamento continua com o texto atual."
              headingLevel={3}
              actions={newBtn}
            />
          ) : (
            <div className="d4-stbl-wrap d4-o2-tbl">
              <table className="d4-stbl d4-s2-tbl" aria-label="Mensagens de produto">
                <thead>
                  <tr>
                    <th scope="col">Mensagem</th>
                    <th scope="col">Situação</th>
                    <th scope="col"><span className="d4-sr">Ações</span></th>
                  </tr>
                </thead>
                <tbody>
                  {templates.map((row) => (
                    <tr key={row.id} data-d4-off={row.active ? undefined : ""}>
                      <td className="d4-stbl-main">
                        <span className="d4-scell-t">
                          <button
                            type="button"
                            className="d4-list-name-btn d4-scell-name"
                            onClick={() => {
                              setEditing(row);
                              setOpen(true);
                            }}
                          >
                            {row.name}
                          </button>
                          <span className="d4-meta">{scopeLabel(row)}</span>
                        </span>
                      </td>
                      <td data-l="Situação">
                        <D4Badge tone={row.active ? "success" : "neutral"}>{row.active ? "Ativa" : "Inativa"}</D4Badge>
                      </td>
                      <td className="d4-stbl-act">
                        <button
                          type="button"
                          className="d4-btn"
                          onClick={() => {
                            setEditing(row);
                            setOpen(true);
                          }}
                        >
                          <IconPencil aria-hidden />
                          Editar<span className="d4-sr"> {row.name}</span>
                        </button>
                        <D4Tip>
                          <button
                            type="button"
                            className="d4-btn"
                            data-variant="icon"
                            aria-label={`Excluir ${row.name}`}
                            title="Excluir"
                            onClick={() => askRemove(row)}
                          >
                            <IconTrash aria-hidden />
                          </button>
                        </D4Tip>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </D4SettingsCard>
        {messageDialog}
        {dialog}
      </>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <p className="text-[13px] text-muted-foreground">
          Texto enviado no chat ao encaminhar um produto. Use as variáveis dos dados cadastrados.
        </p>
        <ButtonGlass
          variant="primary"
          className="h-9 shrink-0 rounded-full px-3"
          onClick={() => {
            setEditing(null);
            setOpen(true);
          }}
        >
          <IconPlus size={15} />
          Nova mensagem
        </ButtonGlass>
      </div>

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Carregando…</p>
      ) : templates.length === 0 ? (
        <p className="rounded-xl border border-border bg-card px-4 py-8 text-center text-sm text-muted-foreground">
          Nenhuma mensagem cadastrada. Sem modelo, o encaminhamento continua com o texto atual.
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {templates.map((row) => (
            <li
              key={row.id}
              className="flex items-center gap-3 rounded-xl border border-border bg-card px-4 py-3"
            >
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-foreground">{row.name}</p>
                <p className="mt-0.5 text-[12px] text-muted-foreground">{scopeLabel(row)}</p>
              </div>
              <span
                className={cn(
                  "rounded-full px-2 py-0.5 text-[11px] font-semibold",
                  row.active ? "bg-emerald-500/15 text-emerald-700" : "bg-muted text-muted-foreground",
                )}
              >
                {row.active ? "Ativa" : "Inativa"}
              </span>
              <button
                type="button"
                className="rounded-lg p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground"
                aria-label="Editar mensagem"
                onClick={() => {
                  setEditing(row);
                  setOpen(true);
                }}
              >
                <IconPencil size={16} />
              </button>
              <button
                type="button"
                className="rounded-lg p-1.5 text-muted-foreground hover:bg-secondary hover:text-destructive"
                aria-label="Remover mensagem"
                onClick={() => {
                  void confirm({
                    title: "Remover mensagem",
                    description: `Remover “${row.name}”? O encaminhamento desse tipo volta ao texto atual.`,
                    confirmLabel: "Remover",
                    destructive: true,
                  }).then((ok) => {
                    if (ok) remove.mutate(row.id);
                  });
                }}
              >
                <IconTrash size={16} />
              </button>
            </li>
          ))}
        </ul>
      )}

      <MessageDialog
        open={open}
        editing={editing}
        onOpenChange={setOpen}
        onSaved={() => {
          setOpen(false);
          queryClient.invalidateQueries({ queryKey: ["product-messages"] });
          queryClient.invalidateQueries({ queryKey: ["product-message-preview"] });
        }}
      />
      {dialog}
    </div>
  );
}

function MessageDialog({
  open,
  editing,
  onOpenChange,
  onSaved,
}: {
  open: boolean;
  editing: Template | null;
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
}) {
  const d4 = useUiD4Active();
  const areaRef = React.useRef<HTMLTextAreaElement>(null);
  const [name, setName] = React.useState("");
  const [kind, setKind] = React.useState<ProductKind>("COURSE");
  const [level, setLevel] = React.useState<"" | CourseLevel>("");
  const [content, setContent] = React.useState("");
  const [active, setActive] = React.useState(true);
  const [buttons, setButtons] = React.useState<ProductMessageButton[]>([]);

  React.useEffect(() => {
    if (!open) return;
    setName(editing?.name ?? "");
    setKind(editing?.kind ?? "COURSE");
    setLevel(editing?.courseLevel ?? "");
    setContent(editing?.content ?? "");
    setActive(editing?.active ?? true);
    setButtons(initialDialogButtons(editing, editing?.kind ?? "COURSE"));
  }, [open, editing]);

  const { data: variables = [] } = useQuery({
    queryKey: ["product-message-variables", kind, level],
    queryFn: () => fetchVariables(kind, level),
    enabled: open,
  });

  const save = useMutation({
    mutationFn: async () => {
      const payload = {
        name,
        kind,
        courseLevel: kind === "COURSE" ? level || null : null,
        content,
        active,
        buttons: buttons.map((b) => ({ ...b, label: b.label.trim() })),
      };
      const res = await fetch(apiUrl(editing ? `/api/product-messages/${editing.id}` : "/api/product-messages"), {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => ({}))) as { message?: string };
      if (!res.ok) throw new Error(data.message ?? "Erro ao salvar");
    },
    onSuccess: () => {
      toast.success(editing ? "Mensagem atualizada." : "Mensagem criada.");
      onSaved();
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Erro"),
  });

  function insertVariable(key: string) {
    const token = `{{${key}}}`;
    const el = areaRef.current;
    if (!el) {
      setContent((prev) => `${prev}${token}`);
      return;
    }
    const start = el.selectionStart ?? content.length;
    const end = el.selectionEnd ?? start;
    const next = content.slice(0, start) + token + content.slice(end);
    setContent(next);
    requestAnimationFrame(() => {
      el.focus();
      const pos = start + token.length;
      el.setSelectionRange(pos, pos);
    });
  }

  function pickKind(item: ProductKind) {
    setKind(item);
    if (item !== "COURSE") {
      setLevel("");
      setButtons((prev) => prev.filter((b) => b.kind !== "grade"));
    } else if (!editing) {
      // Mensagem nova voltando para curso: devolve o botão de grade pré-incluído.
      setButtons((prev) =>
        prev.some((b) => b.kind === "grade") || prev.length >= MAX_BUTTONS
          ? prev
          : [defaultGradeButton(), ...prev],
      );
    }
  }

  const bodyTooLong = buttons.length > 0 && content.length > MAX_BODY_WITH_BUTTONS;
  const preview = fillSample(content, variables).trim();

  if (d4) {
    const canSave = !save.isPending && !!name.trim() && !!content.trim() && !bodyTooLong && buttonsValid(buttons);
    return (
      <FormDialog
        open={open}
        onOpenChange={onOpenChange}
        size="lg"
        className="d4-o2-dlg"
        title={editing ? "Editar mensagem" : "Nova mensagem"}
        description="Escolha o tipo de produto e monte o texto com os dados do cadastro."
        busy={save.isPending}
        footer={
          <>
            <ButtonGlass type="button" variant="glass" data-d4-role="cancel" onClick={() => onOpenChange(false)}>
              Cancelar
            </ButtonGlass>
            <ButtonGlass
              type="button"
              variant="primary"
              disabled={!canSave}
              aria-busy={save.isPending || undefined}
              onClick={() => save.mutate()}
            >
              {save.isPending ? "Salvando…" : editing ? "Salvar" : "Criar mensagem"}
            </ButtonGlass>
          </>
        }
      >
        <div className="d4-o2-form">
          <D4Field label="Nome">
            <D4Input value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" />
          </D4Field>
          <D4OptionGroup legend="Tipo de produto">
            {KINDS.map((item) => (
              <D4OptionCard
                key={item}
                name="d4-o2-msgkind"
                title={KIND_LABEL[item]}
                checked={kind === item}
                onChange={() => pickKind(item)}
              />
            ))}
          </D4OptionGroup>
          {kind === "COURSE" ? (
            <D4OptionGroup legend="Nível" className="d4-o2-opt3">
              {(
                [
                  ["", "Todos"],
                  ["GRADUATION", COURSE_LEVEL_LABEL.GRADUATION],
                  ["POSTGRADUATE", COURSE_LEVEL_LABEL.POSTGRADUATE],
                ] as const
              ).map(([value, label]) => (
                <D4OptionCard
                  key={value || "all"}
                  name="d4-o2-msglevel"
                  title={label}
                  checked={level === value}
                  onChange={() => setLevel(value)}
                />
              ))}
            </D4OptionGroup>
          ) : null}
          <D4Field
            label="Mensagem"
            error={bodyTooLong ? `Com botões, o texto vai até ${MAX_BODY_WITH_BUTTONS} caracteres.` : undefined}
            hint={buttons.length > 0 ? `${content.length} de ${MAX_BODY_WITH_BUTTONS} caracteres` : undefined}
          >
            <D4Textarea ref={areaRef} rows={8} value={content} onChange={(e) => setContent(e.target.value)} />
          </D4Field>
          {variables.length ? (
            <div className="d4-fld" role="group" aria-label="Inserir dado do produto">
              <span className="d4-fld-label">Inserir dado do produto</span>
              <div className="d4-o2-act">
                {variables.map((variable) => (
                  <button
                    key={variable.key}
                    type="button"
                    className="d4-btn"
                    title={variable.sample ? `Ex.: ${variable.sample}` : variable.label}
                    onClick={() => insertVariable(variable.key)}
                  >
                    {variable.label}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
          <ProductMessageButtonsEditor value={buttons} onChange={setButtons} kind={kind} />
          <D4Switch label="Ativa" checked={active} onCheckedChange={setActive} />
          {preview ? (
            <div className="d4-fld" role="group" aria-label="Prévia com exemplo">
              <span className="d4-fld-label">Prévia com exemplo</span>
              <D4TemplatePreview
                data-testid="buttons-preview"
                body={formatWhatsapp(preview)}
                buttons={buttons.map((b) => ({ text: b.label }))}
              />
            </div>
          ) : null}
        </div>
      </FormDialog>
    );
  }

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      size="lg"
      title={editing ? "Editar mensagem" : "Nova mensagem"}
      description="Escolha o tipo e monte o texto com as variáveis do produto."
      icon={
        <FormDialogIcon>
          <IconMessage size={16} />
        </FormDialogIcon>
      }
      busy={save.isPending}
      footer={
        <>
          <ButtonGlass variant="glass" className={formDialogCancelClass} onClick={() => onOpenChange(false)}>
            Cancelar
          </ButtonGlass>
          <ButtonGlass
            variant="primary"
            className={formDialogPrimaryClass}
            disabled={save.isPending || !name.trim() || !content.trim() || bodyTooLong || !buttonsValid(buttons)}
            onClick={() => save.mutate()}
          >
            Salvar
          </ButtonGlass>
        </>
      }
    >
      <label className={formLabelClass}>Nome</label>
      <input className={formControlClass} value={name} onChange={(e) => setName(e.target.value)} />

      <label className={cn(formLabelClass, "mt-4")}>Tipo de produto</label>
      <div className="flex flex-wrap gap-2">
        {KINDS.map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => pickKind(item)}
            className={cn(
              "rounded-full border px-3 py-1.5 text-[12px] font-semibold",
              kind === item
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-card text-foreground",
            )}
          >
            {KIND_LABEL[item]}
          </button>
        ))}
      </div>

      {kind === "COURSE" && (
        <>
          <label className={cn(formLabelClass, "mt-4")}>Nível</label>
          <div className="flex flex-wrap gap-2">
            {(
              [
                ["", "Todos"],
                ["GRADUATION", COURSE_LEVEL_LABEL.GRADUATION],
                ["POSTGRADUATE", COURSE_LEVEL_LABEL.POSTGRADUATE],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value || "all"}
                type="button"
                onClick={() => setLevel(value)}
                className={cn(
                  "rounded-full border px-3 py-1.5 text-[12px] font-semibold",
                  level === value
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-card text-foreground",
                )}
              >
                {label}
              </button>
            ))}
          </div>
        </>
      )}

      <label className={cn(formLabelClass, "mt-4")}>Variáveis</label>
      <div className="flex flex-wrap gap-1.5">
        {variables.map((variable) => (
          <button
            key={variable.key}
            type="button"
            title={variable.sample ? `Ex.: ${variable.sample}` : variable.label}
            onClick={() => insertVariable(variable.key)}
            className="rounded-full border border-border bg-secondary px-2.5 py-1 text-[11px] font-semibold text-foreground hover:bg-secondary/70"
          >
            {variable.label}
          </button>
        ))}
      </div>
      <p className="mt-1.5 text-[11px] text-muted-foreground">
        {"Para somar ou subtrair: {{-1(parcelas)}} ou {{+1(parcelas)}}"}
      </p>

      <label className={cn(formLabelClass, "mt-4")}>Mensagem</label>
      <Textarea
        ref={areaRef}
        value={content}
        onChange={(e) => setContent(e.target.value)}
        rows={8}
        className="rounded-xl border-border bg-card"
      />
      {buttons.length > 0 && (
        <p className={cn("mt-1 text-right text-[11px]", bodyTooLong ? "text-destructive" : "text-muted-foreground")}>
          {content.length}/{MAX_BODY_WITH_BUTTONS}
        </p>
      )}

      <ProductMessageButtonsEditor value={buttons} onChange={setButtons} kind={kind} />

      <label className="mt-3 flex items-center gap-2 text-[13px] text-foreground">
        <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} />
        Ativa
      </label>

      {preview ? (
        <div className="mt-4 rounded-xl border border-border bg-secondary/40 px-3 py-2">
          <p className={formLabelClass}>Prévia com exemplo</p>
          <p className="whitespace-pre-wrap text-[13px] text-foreground">{preview}</p>
          {buttons.some((b) => b.label.trim()) && (
            <div className="mt-2 flex flex-col gap-1.5" data-testid="buttons-preview">
              {buttons
                .filter((b) => b.label.trim())
                .map((b, i) => (
                  <div
                    key={i}
                    className="rounded-lg border border-border bg-card py-1.5 text-center text-[12px] font-semibold text-primary"
                  >
                    {b.label}
                  </div>
                ))}
            </div>
          )}
        </div>
      ) : null}
    </FormDialog>
  );
}
