"use client";

/**
 * Modelos internos na nova interface (aba "Internos" de Templates do WhatsApp).
 * O protótipo não tem esta tela: segue a irmã, o cartão de Templates (`wa-templates-list-d4.tsx`)
 * e a janela do template. Mesmas chamadas e limites da clássica (`legacy-v1/settings/templates.tsx`).
 *
 * - KPIs da clássica viram o subtítulo do cartão e o filtro por categoria.
 * - ⋯ do cartão: importar, exportar e reparar mídias, com as permissões de hoje.
 */
import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";
import {
  IconCopy,
  IconDots,
  IconDownload,
  IconFileText,
  IconPaperclip,
  IconPencil,
  IconPlus,
  IconSearch,
  IconTool,
  IconTrash,
  IconUpload,
} from "@tabler/icons-react";
import { toast } from "sonner";

import { D4Menu, D4SettingsCard, D4State } from "@/components/crm/d4";
import { D4Field, D4Input, D4Textarea } from "@/components/crm/d4/d4-field";
import { D4Select } from "@/components/crm/d4/d4-select";
import { D4CfgRefresh, D4CfgSearch, D4CfgSeg, D4CfgToolbar } from "@/components/crm/d4/d4-config-j2";
import { ButtonGlass } from "@/components/crm/button-glass";
import { ConfirmDialogD4 } from "@/components/ui/confirm-d4";
import { FormDialog, formDialogCancelClass, formDialogPrimaryClass } from "@/components/ui/form-dialog";
import { CsvIoDialog } from "@/features/data-io/csv-io-dialog";
import { apiUrl } from "@/lib/api";
import { INTERNAL_TEMPLATE_VARIABLE_OPTIONS } from "@/lib/internal-template-variables";

type Attachment = { url: string; mimeType?: string | null; name?: string | null; messageBefore?: string | null };
type InternalRow = {
  id: string;
  name: string;
  content: string;
  category: string | null;
  language: string;
  channelType: string | null;
  updatedAt: string;
  mediaUrl: string | null;
  mediaType: string | null;
  mediaName: string | null;
  attachments?: Attachment[] | null;
};
type SaveBody = {
  name: string;
  content: string;
  category?: string;
  language?: string;
  channelType?: string;
  mediaUrl: string | null;
  mediaType: string | null;
  mediaName: string | null;
  attachments: Attachment[];
};

/** Mesmos limites da janela clássica. */
const MAX_FILES = 5;
const MAX_EXTRA_TEXTS = 5;
const MAX_ITEMS = 10;
const MEDIA_ACCEPT =
  "image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,audio/mpeg,audio/ogg,audio/wav,.mp3,.ogg,.opus,.wav";
const NO_CATEGORY = "Sem categoria";
const CHANNELS = [
  { value: "", label: "Todos os canais" },
  { value: "WHATSAPP", label: "WhatsApp" },
  { value: "INSTAGRAM", label: "Instagram" },
  { value: "FACEBOOK", label: "Facebook" },
  { value: "EMAIL", label: "E-mail" },
];
const VAR_LABEL = new Map(INTERNAL_TEMPLATE_VARIABLE_OPTIONS.map((o) => [o.token.replace(/\s/g, ""), o.label]));

const catOf = (t: InternalRow) => t.category?.trim() || NO_CATEGORY;
const channelLabel = (c: string | null) => CHANNELS.find((x) => x.value === (c ?? ""))?.label ?? c ?? "";
const hasFile = (a: Attachment) => Boolean(a.url?.trim());
function plural(n: number, one: string, other: string) {
  return `${n.toLocaleString("pt-BR")} ${n === 1 ? one : other}`;
}
function norm(s: string) {
  return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}
function varsOf(text: string) {
  return new Set(text.match(/\{\{.*?\}\}/g) ?? []).size;
}
function filesOf(t: InternalRow): Attachment[] {
  if (t.attachments?.length) return t.attachments;
  return t.mediaUrl ? [{ url: t.mediaUrl, mimeType: t.mediaType, name: t.mediaName }] : [];
}

/** Texto com o nome da variável no lugar do código. */
function VarText({ text, className }: { text: string; className: string }) {
  return (
    <>
      {text.split(/(\{\{.*?\}\})/g).map((part, i) =>
        /^\{\{.*\}\}$/.test(part) ? (
          <span key={i} className={className} title={part}>
            {VAR_LABEL.get(part.replace(/\s/g, "")) ?? part}
          </span>
        ) : (
          <React.Fragment key={i}>{part}</React.Fragment>
        ),
      )}
    </>
  );
}

async function send(url: string, method: string, body: unknown, fallback: string) {
  const res = await fetch(apiUrl(url), {
    method,
    ...(body === undefined ? {} : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
  });
  const j = (await res.json().catch(() => ({}))) as { message?: string };
  if (!res.ok) throw new Error(typeof j.message === "string" ? j.message : fallback);
  return j;
}

export function InternalTemplatesD4({ canCsv, canRepair }: { canCsv: boolean; canRepair: boolean }) {
  const qc = useQueryClient();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [editing, setEditing] = React.useState<InternalRow | "new" | null>(null);
  const [deleting, setDeleting] = React.useState<InternalRow | null>(null);
  const [io, setIo] = React.useState<"import" | "export" | null>(null);
  const [repair, setRepair] = React.useState(false);
  const [search, setSearch] = React.useState("");
  const [cat, setCat] = React.useState("all");

  const { data, isLoading, isError, isFetching, refetch } = useQuery({
    queryKey: ["templates"],
    queryFn: async () => {
      const res = await fetch(apiUrl("/api/templates"));
      if (!res.ok) throw new Error("Erro ao carregar templates");
      return res.json() as Promise<InternalRow[]>;
    },
  });
  const rows = React.useMemo(() => (Array.isArray(data) ? data : []), [data]);

  // `?new=1` abre a janela vazia; `?edit=<id>` (lápis da Inbox) abre o modelo. Depois o parâmetro sai.
  const askNew = searchParams.get("new") === "1";
  const askEdit = searchParams.get("edit");
  React.useEffect(() => {
    if (!askNew && (!askEdit || isLoading)) return;
    queueMicrotask(() => {
      if (askNew) setEditing("new");
      else {
        const row = rows.find((t) => t.id === askEdit);
        if (row) setEditing(row);
        else if (!isError) toast.error("Modelo não encontrado.");
      }
      const sp = new URLSearchParams(searchParams.toString());
      sp.delete("new");
      sp.delete("edit");
      const qs = sp.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname);
    });
  }, [askNew, askEdit, isLoading, isError, rows, router, pathname, searchParams]);

  const save = useMutation({
    mutationFn: ({ id, body }: { id?: string; body: SaveBody }) =>
      send(id ? `/api/templates/${id}` : "/api/templates", id ? "PUT" : "POST", body, "Não foi possível salvar o modelo."),
    onSuccess: (_d, v) => {
      qc.invalidateQueries({ queryKey: ["templates"] });
      setEditing(null);
      toast.success(v.id ? "Modelo salvo" : "Modelo criado");
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const remove = useMutation({
    mutationFn: (id: string) => send(`/api/templates/${id}`, "DELETE", undefined, "Não foi possível excluir o modelo."),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["templates"] });
      setDeleting(null);
      toast.success("Modelo excluído");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const cats = [...new Set(rows.map(catOf))];
  const catItems = [
    { value: "all", label: "Todos", count: rows.length },
    ...cats.map((c) => ({ value: c, label: c, count: rows.filter((t) => catOf(t) === c).length })),
  ];
  const q = norm(search.trim());
  const list = rows.filter((t) => (cat === "all" || catOf(t) === cat) && (!q || norm(`${t.name} ${t.content}`).includes(q)));
  const withVars = rows.filter((t) => varsOf(t.content) > 0).length;

  const newBtn = (
    <button type="button" className="d4-btn d4-btn-primary" onClick={() => setEditing("new")}>
      <IconPlus aria-hidden />
      Novo modelo
    </button>
  );
  const menu = [
    ...(canCsv
      ? [
          { label: "Importar planilha", description: "Arquivo CSV", icon: IconUpload, onSelect: () => setIo("import") },
          { label: "Exportar planilha", description: "Arquivo CSV", icon: IconDownload, onSelect: () => setIo("export") },
        ]
      : []),
    ...(canRepair
      ? [{ label: "Reparar mídias", description: "Recupera arquivos que sumiram", icon: IconTool, separated: canCsv, onSelect: () => setRepair(true) }]
      : []),
  ];

  return (
    <>
      <D4SettingsCard
        icon={IconFileText}
        title="Modelos internos"
        meta={[plural(rows.length, "modelo", "modelos"), plural(cats.length, "categoria", "categorias"), `${withVars.toLocaleString("pt-BR")} com variáveis`].join(" · ")}
        actions={
          <>
            <D4CfgRefresh label="Modelos internos" onClick={() => void refetch()} busy={isFetching && !isLoading} />
            {menu.length ? (
              <D4Menu label="Mais ações de modelos internos" menuLabel="Ações de modelos internos" icon={IconDots} align="end" items={menu} />
            ) : null}
            {newBtn}
          </>
        }
        foot={
          rows.length ? (
            <p className="d4-meta">Mensagens prontas do CRM, para qualquer canal. Não passam pela análise da Meta.</p>
          ) : undefined
        }
      >
        {rows.length ? (
          <D4CfgToolbar>
            {cats.length <= 4 ? (
              <D4CfgSeg label="Filtrar por categoria" value={cat} onChange={setCat} items={catItems} />
            ) : (
              <D4Select
                aria-label="Filtrar por categoria"
                className="d4-j2-catsel"
                options={catItems.map((c) => ({ value: c.value, label: `${c.value === "all" ? "Todas as categorias" : c.label} (${c.count.toLocaleString("pt-BR")})` }))}
                value={cat}
                onValueChange={setCat}
                searchable
                searchPlaceholder="Buscar categoria"
              />
            )}
            <span className="d4-j2-spacer" />
            <D4CfgSearch value={search} onChange={setSearch} placeholder="Buscar por nome ou texto" />
          </D4CfgToolbar>
        ) : null}

        {isLoading ? (
          <D4State kind="loading" title="Carregando modelos…" headingLevel={3} />
        ) : isError ? (
          <D4State
            kind="error"
            title="Não foi possível carregar os modelos internos"
            headingLevel={3}
            actions={
              <button type="button" className="d4-btn" onClick={() => void refetch()}>
                Tentar de novo
              </button>
            }
          />
        ) : rows.length === 0 ? (
          <D4State
            icon={IconFileText}
            title="Nenhum modelo interno"
            text="Guarde mensagens prontas, com textos e arquivos em sequência, para usar em qualquer canal."
            headingLevel={3}
            actions={newBtn}
          />
        ) : list.length === 0 ? (
          <D4State
            kind="noresults"
            icon={IconSearch}
            title={q ? `Nada encontrado para “${search.trim()}”` : "Nenhum modelo nesta categoria"}
            text="Limpe o filtro para ver todos os modelos."
            headingLevel={3}
            actions={
              <button
                type="button"
                className="d4-btn"
                onClick={() => {
                  setSearch("");
                  setCat("all");
                }}
              >
                Ver todos
              </button>
            }
          />
        ) : (
          <ul className="d4-j2-tpls">
            {list.map((t) => {
              const seq = filesOf(t);
              const files = seq.filter(hasFile).length;
              const texts = seq.filter((a) => a.messageBefore?.trim()).length;
              return (
                <li key={t.id} className="d4-j2-tpl">
                  <div className="d4-j2-tpltop">
                    <div className="d4-j2-tplt">
                      <h3 className="d4-j2-tpln">{t.name}</h3>
                      <p className="d4-meta">
                        {[catOf(t), channelLabel(t.channelType), varsOf(t.content) ? plural(varsOf(t.content), "variável", "variáveis") : "sem variáveis"].join(" · ")}
                      </p>
                    </div>
                  </div>
                  <p className="d4-j2-tplbody d4-j2-tplclamp">
                    {t.content.trim() ? <VarText text={t.content} className="d4-j2-var" /> : <span className="d4-j2-ph">Sem texto.</span>}
                  </p>
                  {files || texts ? (
                    <p className="d4-meta d4-j2-tplnote">
                      <IconPaperclip aria-hidden />
                      Envia também{" "}
                      {[texts ? plural(texts, "mensagem", "mensagens") : null, files ? plural(files, "arquivo", "arquivos") : null].filter(Boolean).join(" e ")}
                    </p>
                  ) : null}
                  <div className="d4-j2-tplact">
                    <button type="button" className="d4-btn" onClick={() => setEditing(t)}>
                      <IconPencil aria-hidden />
                      Editar<span className="d4-sr"> {t.name}</span>
                    </button>
                    {t.updatedAt ? (
                      <span className="d4-meta">
                        Atualizado {formatDistanceToNow(new Date(t.updatedAt), { addSuffix: true, locale: ptBR })}
                      </span>
                    ) : null}
                    <span className="d4-j2-spacer" />
                    <D4Menu
                      label={`Mais ações de ${t.name}`}
                      menuLabel={`Ações de ${t.name}`}
                      icon={IconDots}
                      align="end"
                      items={[
                        {
                          label: "Copiar texto",
                          icon: IconCopy,
                          onSelect: () => {
                            void navigator.clipboard.writeText(t.content ?? "");
                            toast.message("Texto copiado");
                          },
                        },
                        { label: "Excluir", icon: IconTrash, tone: "danger" as const, separated: true, onSelect: () => setDeleting(t) },
                      ]}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </D4SettingsCard>

      {editing ? (
        <InternalDialog
          key={editing === "new" ? "new" : editing.id}
          initial={editing === "new" ? null : editing}
          categories={cats.filter((c) => c !== NO_CATEGORY)}
          pending={save.isPending}
          onClose={() => setEditing(null)}
          onSave={(body) => save.mutate({ id: editing === "new" ? undefined : editing.id, body })}
        />
      ) : null}

      <ConfirmDialogD4
        open={deleting !== null}
        destructive
        title={deleting ? `Excluir o modelo “${deleting.name}”?` : ""}
        description="Ele some das mensagens prontas de toda a equipe. Esta ação não pode ser desfeita."
        confirmLabel="Excluir modelo"
        pendingLabel="Excluindo…"
        pending={remove.isPending}
        onCancel={() => setDeleting(null)}
        onConfirm={() => deleting && remove.mutate(deleting.id)}
      />

      {io ? (
        <CsvIoDialog
          open
          onOpenChange={(o) => !o && setIo(null)}
          entity="templates"
          mode={io}
          onDone={() => void qc.invalidateQueries({ queryKey: ["templates"] })}
        />
      ) : null}
      {repair ? <RepairDialog onClose={() => setRepair(false)} /> : null}
    </>
  );
}

/* ───────── Novo / Editar modelo ───────── */

function InternalDialog({
  initial,
  categories,
  pending,
  onClose,
  onSave,
}: {
  initial: InternalRow | null;
  categories: string[];
  pending: boolean;
  onClose: () => void;
  onSave: (body: SaveBody) => void;
}) {
  const [name, setName] = React.useState(initial?.name ?? "");
  const [content, setContent] = React.useState(initial?.content ?? "");
  const [category, setCategory] = React.useState(initial?.category?.trim() ?? "");
  const [channel, setChannel] = React.useState(initial?.channelType ?? "");
  const [seq, setSeq] = React.useState<Attachment[]>(() => (initial ? filesOf(initial) : []));
  const [errors, setErrors] = React.useState<{ name?: string; content?: string }>({});
  const [uploading, setUploading] = React.useState(false);
  const fileRef = React.useRef<HTMLInputElement | null>(null);
  // Campo de texto usado por último: é nele que a variável entra.
  const lastField = React.useRef<HTMLTextAreaElement | null>(null);

  const files = seq.filter(hasFile).length;
  const texts = seq.length - files;
  const patchText = (i: number, text: string) => setSeq((p) => p.map((a, n) => (n === i ? { ...a, messageBefore: text } : a)));
  /** Número da mensagem na sequência (a primeira é o texto principal). */
  const order = (i: number) => seq.slice(0, i).filter((a) => !hasFile(a) || Boolean(a.messageBefore)).length + 2;

  function insert(token: string) {
    const el = lastField.current;
    const i = el?.dataset.seq ? Number(el.dataset.seq) : null;
    const current = i === null ? content : (seq[i]?.messageBefore ?? "");
    const a = el?.selectionStart ?? current.length;
    const b = el?.selectionEnd ?? current.length;
    const next = current.slice(0, a) + token + current.slice(b);
    if (i === null) setContent(next);
    else patchText(i, next);
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(a + token.length, a + token.length);
    });
  }

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 16 * 1024 * 1024) {
      toast.warning("O arquivo passa de 16 MB.");
      return;
    }
    setUploading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch(apiUrl("/api/uploads/automation-media"), { method: "POST", body: form });
      const d = (await res.json().catch(() => ({}))) as { url?: string; mimeType?: string; fileName?: string; message?: string };
      if (!res.ok || !d.url) {
        toast.error(d.message ?? "Não foi possível enviar o arquivo.");
        return;
      }
      const url = d.url;
      setSeq((p) => [...p, { url, mimeType: d.mimeType, name: d.fileName ?? file.name }]);
    } catch {
      toast.error("Erro de rede ao enviar o arquivo.");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  function submit() {
    const next: typeof errors = {};
    if (!name.trim()) next.name = "Dê um nome, como Boas-vindas.";
    if (!content.trim()) next.content = "Escreva a mensagem.";
    setErrors(next);
    if (next.name || next.content) return;
    const cleaned = seq.filter((a) => hasFile(a) || a.messageBefore?.trim());
    const first = cleaned.find(hasFile) ?? null;
    onSave({
      name: name.trim(),
      content: content.trim(),
      category: category.trim() || undefined,
      language: initial?.language ?? "pt_BR",
      channelType: channel || undefined,
      mediaUrl: first?.url ?? null,
      mediaType: first?.mimeType ?? null,
      mediaName: first?.name ?? null,
      attachments: cleaned,
    });
  }

  const catOptions = [...new Set([...categories, ...(category ? [category] : [])])];

  return (
    <FormDialog
      open
      onOpenChange={(o) => !o && onClose()}
      busy={pending}
      size="xl"
      className="d4-j2-tpldlg"
      title={initial ? "Editar modelo" : "Novo modelo"}
      description="Mensagem pronta do CRM, para toda a equipe."
      footer={
        <>
          <ButtonGlass variant="glass" type="button" className={formDialogCancelClass} onClick={onClose} disabled={pending}>
            Cancelar
          </ButtonGlass>
          <ButtonGlass variant="primary" type="submit" form="d4-int-form" className={formDialogPrimaryClass} disabled={pending || uploading}>
            {pending ? "Salvando…" : initial ? "Salvar" : "Criar modelo"}
          </ButtonGlass>
        </>
      }
    >
      <form
        id="d4-int-form"
        noValidate
        className="d4-j2-tplgrid"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <div className="d4-j2-tplstack">
          <D4Field label="Nome" required error={errors.name}>
            <D4Input value={name} placeholder="Ex.: Boas-vindas" autoComplete="off" autoFocus onChange={(e) => setName(e.target.value)} />
          </D4Field>
          <div className="d4-j2-grid2">
            <D4Field label="Categoria" optional>
              <D4Select
                options={[{ value: "", label: NO_CATEGORY }, ...catOptions.map((c) => ({ value: c, label: c }))]}
                value={category}
                onValueChange={setCategory}
                searchable
                searchPlaceholder="Buscar ou criar categoria"
                createLabel={(t) => `Criar categoria “${t}”`}
                onCreate={(t) => setCategory(t.trim())}
              />
            </D4Field>
            <D4Field label="Canal">
              <D4Select options={CHANNELS} value={channel} onValueChange={setChannel} />
            </D4Field>
          </div>
          <D4Field label="Mensagem" required error={errors.content}>
            <D4Textarea
              rows={5}
              value={content}
              onFocus={(e) => {
                lastField.current = e.currentTarget;
              }}
              onChange={(e) => setContent(e.target.value)}
            />
          </D4Field>
          <D4Select
            aria-label="Adicionar variável"
            placeholder="Adicionar variável"
            className="d4-j2-addvar"
            options={INTERNAL_TEMPLATE_VARIABLE_OPTIONS.map((o) => ({
              value: o.token,
              label: o.label,
              description: o.hint,
              group: o.group,
              searchText: `${o.label} ${o.token} ${o.hint ?? ""}`,
            }))}
            value={null}
            onValueChange={insert}
            searchable
            searchPlaceholder="Buscar variável"
          />

          <fieldset className="d4-j2-fs">
            <legend className="d4-flabel">Mais mensagens e arquivos (opcional)</legend>
            <div className="d4-j2-tplstack">
              {seq.map((a, i) => (
                <React.Fragment key={i}>
                  {!hasFile(a) || a.messageBefore ? (
                    <div className="d4-j2-seq">
                      <D4Field label={`${order(i)}ª mensagem`}>
                        <D4Textarea
                          rows={2}
                          data-seq={i}
                          value={a.messageBefore ?? ""}
                          onFocus={(e) => {
                            lastField.current = e.currentTarget;
                          }}
                          onChange={(e) => patchText(i, e.target.value)}
                        />
                      </D4Field>
                      {!hasFile(a) ? (
                        <button type="button" className="d4-btn" data-variant="icon" aria-label={`Remover ${order(i)}ª mensagem`} onClick={() => removeAt(i)}>
                          <IconTrash aria-hidden />
                        </button>
                      ) : null}
                    </div>
                  ) : null}
                  {hasFile(a) ? (
                    <div className="d4-j2-seqfile">
                      <IconPaperclip aria-hidden />
                      <span>{a.name || "Arquivo"}</span>
                      <button type="button" className="d4-btn" data-variant="icon" aria-label={`Remover arquivo ${a.name ?? ""}`} onClick={() => removeAt(i)}>
                        <IconTrash aria-hidden />
                      </button>
                    </div>
                  ) : null}
                </React.Fragment>
              ))}
              <div className="d4-j2-seqadd">
                {texts < MAX_EXTRA_TEXTS && seq.length < MAX_ITEMS ? (
                  <button type="button" className="d4-btn d4-j2-add" onClick={() => setSeq((p) => [...p, { url: "", messageBefore: "" }])}>
                    <IconPlus aria-hidden />
                    Adicionar mensagem
                  </button>
                ) : null}
                {files < MAX_FILES && seq.length < MAX_ITEMS ? (
                  <button type="button" className="d4-btn d4-j2-add" disabled={uploading} onClick={() => fileRef.current?.click()}>
                    <IconPaperclip aria-hidden />
                    {uploading ? "Enviando…" : "Anexar arquivo"}
                  </button>
                ) : null}
                <input ref={fileRef} type="file" hidden accept={MEDIA_ACCEPT} onChange={onFile} />
              </div>
              <p className="d4-fld-hint">
                Saem nesta ordem, depois da mensagem. Até {MAX_EXTRA_TEXTS} mensagens e {MAX_FILES} arquivos: imagem, vídeo (MP4, WebM) ou áudio (MP3, OGG,
                WAV), de até 16 MB cada. Áudio chega como mensagem de voz no WhatsApp.
              </p>
            </div>
          </fieldset>
        </div>

        <aside className="d4-j2-prev" aria-label="Prévia da mensagem">
          <p className="d4-j2-prevl">Prévia</p>
          <div className="d4-j2-chat">
            <div className="d4-bub d4-j2-bub" data-dir="out">
              {content.trim() ? <VarText text={content} className="d4-j2-bubvar" /> : <span className="d4-j2-ph">A mensagem aparece aqui.</span>}
            </div>
            {seq.map((a, i) => (
              <React.Fragment key={i}>
                {a.messageBefore?.trim() ? (
                  <div className="d4-bub d4-j2-bub" data-dir="out">
                    <VarText text={a.messageBefore} className="d4-j2-bubvar" />
                  </div>
                ) : null}
                {hasFile(a) ? (
                  <div className="d4-bub d4-j2-bub" data-dir="out">
                    <span className="d4-j2-bubfile">
                      <IconPaperclip aria-hidden />
                      <span>{a.name || "Arquivo"}</span>
                    </span>
                  </div>
                ) : null}
              </React.Fragment>
            ))}
          </div>
          <p className="d4-meta">{channelLabel(channel)}. Cada contato recebe os próprios dados.</p>
        </aside>
      </form>
    </FormDialog>
  );

  function removeAt(i: number) {
    lastField.current = null;
    setSeq((p) => p.filter((_, n) => n !== i));
  }
}

/* ───────── Reparar mídias (só administrador) ───────── */

type RepairItem = { kind: string; name: string; fileName: string };
type RepairResult = { repaired: RepairItem[]; missing: RepairItem[]; skipped: unknown[] };

function RepairDialog({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient();
  const run = useMutation({
    mutationFn: () => send("/api/templates/repair-media", "POST", undefined, "Não foi possível reparar as mídias.") as Promise<unknown> as Promise<RepairResult>,
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["templates"] }),
    onError: (e: Error) => toast.error(e.message),
  });
  const r = run.data;
  const block = (title: string, items: RepairItem[]) =>
    items.length ? (
      <div className="d4-j2-clone">
        <p className="d4-j2-prevl">{title}</p>
        <ul className="d4-j2-clonel">
          {items.map((x) => (
            <li key={`${x.kind}-${x.name}-${x.fileName}`}>
              {x.name} <span className="d4-meta">{x.fileName}</span>
            </li>
          ))}
        </ul>
      </div>
    ) : null;
  return (
    <FormDialog
      open
      onOpenChange={(o) => !o && onClose()}
      busy={run.isPending}
      size="sm"
      title="Reparar mídias"
      description="Procura os arquivos de modelos internos e respostas rápidas que sumiram e coloca de volta."
      footer={
        r ? (
          <ButtonGlass variant="primary" type="button" className={formDialogPrimaryClass} onClick={onClose}>
            Fechar
          </ButtonGlass>
        ) : (
          <>
            <ButtonGlass variant="glass" type="button" className={formDialogCancelClass} onClick={onClose} disabled={run.isPending}>
              Cancelar
            </ButtonGlass>
            <ButtonGlass variant="primary" type="button" className={formDialogPrimaryClass} onClick={() => run.mutate()} disabled={run.isPending}>
              {run.isPending ? "Reparando…" : "Reparar"}
            </ButtonGlass>
          </>
        )
      }
    >
      {r ? (
        <div className="d4-j2-qrform" role="status">
          <p className="d4-meta">
            {r.repaired.length || r.missing.length
              ? `${plural(r.repaired.length, "arquivo recuperado", "arquivos recuperados")} · ${r.missing.length.toLocaleString("pt-BR")} ainda sem arquivo · ${plural(r.skipped.length, "ignorado", "ignorados")}`
              : "Nenhuma mídia pendente nesta organização."}
          </p>
          {block("Envie de novo só estes", r.missing)}
          {block("Recuperados", r.repaired)}
        </div>
      ) : (
        <p className="d4-meta">Os textos não mudam. O que não for recuperado aparece numa lista, para você enviar o arquivo de novo.</p>
      )}
    </FormDialog>
  );
}
