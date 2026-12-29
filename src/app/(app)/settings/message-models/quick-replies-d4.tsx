"use client";

/**
 * Respostas rápidas na nova interface (protótipo `#/settings/respostas-rapidas`):
 * cartão com busca, tabela Atalho / Título / Mensagem, Editar e ⋯ (Excluir).
 *
 * - Atalho: a API não tem atalho próprio (o "/" da conversa busca pelo título),
 *   então a coluna e o campo ficam como dado pendente; nada é inventado a partir do título.
 * - Grupo e anexo existem só no CRM: ficam em "Mais opções" na janela.
 * - "Importar respostas padrão" (só no CRM) fica no ⋯ do cartão.
 */
import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { IconBolt, IconDots, IconDownload, IconPaperclip, IconPencil, IconPlus, IconSearch, IconTrash, IconX } from "@tabler/icons-react";
import { toast } from "sonner";

import { D4Menu, D4SettingsCard, D4State } from "@/components/crm/d4";
import { D4Field, D4Input, D4Textarea } from "@/components/crm/d4/d4-field";
import { D4Section } from "@/components/crm/d4/d4-field-controls";
import { D4Select } from "@/components/crm/d4/d4-select";
import { D4CfgRefresh, D4CfgSearch, D4CfgToolbar, pendingTitle } from "@/components/crm/d4/d4-config-j2";
import { D4PendingBadge } from "@/components/crm/d4/d4-pending-badge";
import { ButtonGlass } from "@/components/crm/button-glass";
import { FormDialog, formDialogCancelClass, formDialogPrimaryClass } from "@/components/ui/form-dialog";
import { ConfirmDialogD4 } from "@/components/ui/confirm-d4";
import { apiUrl } from "@/lib/api";
import {
  useCreateQuickReplyGroup,
  useDeleteQuickReply,
  useImportDefaultQuickReplies,
  useQuickReplies,
  useQuickReplyGroups,
  type QuickReply,
  type QuickReplyGroup,
} from "@/features/conversations-settings/hooks/use-quick-replies";
import { DEFAULT_QUICK_REPLIES } from "@/features/inbox-v2/extras/quick-reply-catalog";

export const QR_SHORTCUT_PENDING = pendingTitle("a API ainda não tem atalho próprio; o “/” da conversa busca pelo título");
const MAX_BODY = 1000;
/** Mesmos tipos da janela clássica. */
const MEDIA_ACCEPT_QR = "image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm";

function plural(n: number, one: string, other: string) {
  return `${n.toLocaleString("pt-BR")} ${n === 1 ? one : other}`;
}
function norm(s: string) {
  return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

type Draft = { title: string; content: string; groupId: string; attachmentUrl: string | null; attachmentName: string | null };

function useSaveQuickReply() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, data }: { id?: string; data: { title: string; content: string; groupId: string | null; attachmentUrl: string | null } }) => {
      const res = await fetch(id ? `/api/settings/quick-replies/${encodeURIComponent(id)}` : "/api/settings/quick-replies", {
        method: id ? "PUT" : "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const j = (await res.json().catch(() => ({}))) as { message?: string };
      if (!res.ok) throw new Error(j.message ?? "Não foi possível salvar a resposta.");
      return j;
    },
    onSuccess: (_d, v) => {
      qc.invalidateQueries({ queryKey: ["quick-replies"] });
      qc.invalidateQueries({ queryKey: ["settings", "quick-replies"] });
      toast.success(v.id ? "Resposta salva" : "Resposta criada");
    },
  });
}

export function QuickRepliesD4() {
  const qc = useQueryClient();
  const [search, setSearch] = React.useState("");
  const [editing, setEditing] = React.useState<QuickReply | "new" | null>(null);
  const [deleting, setDeleting] = React.useState<QuickReply | null>(null);
  const { data: repliesData, isLoading, isError, isFetching, refetch } = useQuickReplies("");
  const replies = React.useMemo(() => (Array.isArray(repliesData) ? repliesData : []), [repliesData]);
  const { data: groupsData } = useQuickReplyGroups();
  const groups = Array.isArray(groupsData) ? groupsData : [];
  const deleteMut = useDeleteQuickReply();
  const importMut = useImportDefaultQuickReplies();

  const q = norm(search.trim());
  const rows = React.useMemo(
    () => (q ? replies.filter((r) => norm(`${r.title} ${r.content} ${r.group?.name ?? ""}`).includes(q)) : replies),
    [replies, q],
  );
  const n = replies.length;

  // `?new=1` abre a janela vazia; `?edit=<id>` (lápis da janela da conversa) abre a resposta. Depois o parâmetro sai.
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const askNew = searchParams.get("new") === "1";
  const askEdit = searchParams.get("edit");
  React.useEffect(() => {
    if (!askNew && (!askEdit || isLoading)) return;
    queueMicrotask(() => {
      if (askNew) setEditing("new");
      else {
        const row = replies.find((r) => r.id === askEdit);
        if (row) setEditing(row);
        else if (!isError) toast.error("Resposta não encontrada.");
      }
      const sp = new URLSearchParams(searchParams.toString());
      sp.delete("new");
      sp.delete("edit");
      const qs = sp.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname);
    });
  }, [askNew, askEdit, isLoading, isError, replies, router, pathname, searchParams]);

  const newBtn = (
    <button type="button" className="d4-btn d4-btn-primary" onClick={() => setEditing("new")}>
      <IconPlus aria-hidden />
      Nova resposta
    </button>
  );

  return (
    <>
      <D4SettingsCard
        icon={IconBolt}
        title="Respostas rápidas"
        meta={`${plural(n, "resposta", "respostas")} · a equipe chama digitando “/” na conversa`}
        actions={
          <>
            <D4CfgRefresh label="Respostas rápidas" onClick={() => void refetch()} busy={isFetching && !isLoading} />
            <D4Menu
              label="Mais ações de respostas rápidas"
              menuLabel="Ações de respostas rápidas"
              icon={IconDots}
              align="end"
              items={[
                {
                  label: "Importar respostas padrão",
                  description: `${plural(DEFAULT_QUICK_REPLIES.length, "resposta pronta", "respostas prontas")}, em grupos`,
                  icon: IconDownload,
                  disabled: importMut.isPending,
                  onSelect: () =>
                    importMut.mutate(DEFAULT_QUICK_REPLIES.map((i) => ({ title: i.title, content: i.content, group: i.group }))),
                },
              ]}
            />
            {newBtn}
          </>
        }
      >
        {n > 0 ? (
          <D4CfgToolbar>
            <D4CfgSearch value={search} onChange={setSearch} placeholder="Buscar por título ou texto" />
          </D4CfgToolbar>
        ) : null}

        {isLoading ? (
          <D4State kind="loading" title="Carregando respostas…" headingLevel={3} />
        ) : isError ? (
          <D4State
            kind="error"
            title="Não foi possível carregar as respostas"
            headingLevel={3}
            actions={
              <button type="button" className="d4-btn" onClick={() => void refetch()}>
                Tentar de novo
              </button>
            }
          />
        ) : n === 0 ? (
          <D4State
            icon={IconBolt}
            title="Nenhuma resposta rápida"
            text="Salve as mensagens que a equipe mais repete e chame cada uma digitando “/” na conversa."
            headingLevel={3}
            actions={newBtn}
          />
        ) : rows.length === 0 ? (
          <D4State
            kind="noresults"
            icon={IconSearch}
            title={`Nada encontrado para “${search.trim()}”`}
            text="Confira a grafia ou limpe a busca para ver todas as respostas."
            headingLevel={3}
            actions={
              <button type="button" className="d4-btn" onClick={() => setSearch("")}>
                Limpar busca
              </button>
            }
          />
        ) : (
          <>
          <D4PendingBadge title={QR_SHORTCUT_PENDING} text="Atalho: dado pendente" className="d4-o2-pend" mobileOnly />
          <div className="d4-stbl-wrap d4-j2-tbl">
            <table className="d4-stbl d4-j2-qr" aria-label="Respostas rápidas">
              <thead>
                <tr>
                  <th scope="col">
                    Atalho <D4PendingBadge title={QR_SHORTCUT_PENDING} />
                  </th>
                  <th scope="col">Título</th>
                  <th scope="col">Mensagem</th>
                  <th scope="col">
                    <span className="d4-sr">Ações</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td data-d4-l="Atalho">
                      <span className="d4-meta">—</span>
                    </td>
                    <td className="d4-stbl-main" data-d4-l="Título">
                      <strong>{r.title}</strong>
                    </td>
                    <td className="d4-j2-qrtext" data-d4-l="Mensagem">
                      <span className="d4-j2-clamp">{r.content}</span>
                    </td>
                    <td className="d4-stbl-act">
                      <button type="button" className="d4-btn" onClick={() => setEditing(r)}>
                        <IconPencil aria-hidden />
                        Editar<span className="d4-sr"> {r.title}</span>
                      </button>
                      <D4Menu
                        label={`Mais ações de ${r.title}`}
                        menuLabel={`Ações de ${r.title}`}
                        icon={IconDots}
                        align="end"
                        items={[
                          {
                            label: "Excluir",
                            description: "Some do “/” de toda a equipe",
                            icon: IconTrash,
                            tone: "danger",
                            onSelect: () => setDeleting(r),
                          },
                        ]}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </>
        )}
      </D4SettingsCard>

      {editing ? (
        <QuickReplyDialogD4
          key={editing === "new" ? "new" : editing.id}
          reply={editing === "new" ? null : editing}
          groups={groups}
          onClose={() => setEditing(null)}
        />
      ) : null}

      <ConfirmDialogD4
        open={deleting !== null}
        destructive
        title={deleting ? `Excluir a resposta “${deleting.title}”?` : ""}
        description="Ela some do “/” de toda a equipe. Esta ação não pode ser desfeita."
        confirmLabel="Excluir resposta"
        pendingLabel="Excluindo…"
        pending={deleteMut.isPending}
        onCancel={() => setDeleting(null)}
        onConfirm={() =>
          deleting &&
          deleteMut.mutate(deleting.id, {
            onSuccess: () => {
              setDeleting(null);
              qc.invalidateQueries({ queryKey: ["settings", "quick-replies"] });
            },
          })
        }
      />
    </>
  );
}

function QuickReplyDialogD4({ reply, groups, onClose }: { reply: QuickReply | null; groups: QuickReplyGroup[]; onClose: () => void }) {
  const editing = reply !== null;
  const [d, setD] = React.useState<Draft>(() => ({
    title: reply?.title ?? "",
    content: reply?.content ?? "",
    groupId: reply?.groupId ?? "",
    attachmentUrl: reply?.attachmentUrl ?? null,
    attachmentName: reply?.attachmentUrl ? decodeURIComponent(reply.attachmentUrl.split("/").pop() ?? "Anexo") : null,
  }));
  const [errors, setErrors] = React.useState<{ title?: string; content?: string }>({});
  const [uploading, setUploading] = React.useState(false);
  const fileRef = React.useRef<HTMLInputElement | null>(null);
  const save = useSaveQuickReply();
  const createGroup = useCreateQuickReplyGroup();
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((p) => ({ ...p, [k]: v }));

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
      const data = (await res.json().catch(() => ({}))) as { url?: string; fileName?: string; message?: string };
      if (!res.ok || !data.url) {
        toast.error(data.message ?? "Não foi possível enviar o arquivo.");
        return;
      }
      setD((p) => ({ ...p, attachmentUrl: data.url ?? null, attachmentName: data.fileName ?? file.name }));
    } catch {
      toast.error("Erro de rede ao enviar o arquivo.");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  function submit() {
    const next: typeof errors = {};
    if (!d.title.trim()) next.title = "Dê um título, como Tabela de preços.";
    if (!d.content.trim()) next.content = "Escreva a mensagem.";
    setErrors(next);
    if (next.title || next.content) return;
    save.mutate(
      {
        id: reply?.id,
        data: { title: d.title.trim(), content: d.content.trim(), groupId: d.groupId || null, attachmentUrl: d.attachmentUrl },
      },
      { onSuccess: onClose, onError: (e) => toast.error(e.message) },
    );
  }

  const busy = save.isPending || createGroup.isPending || uploading;

  return (
    <FormDialog
      open
      onOpenChange={(v) => !v && onClose()}
      busy={save.isPending}
      size="md"
      title={editing ? "Editar resposta rápida" : "Nova resposta rápida"}
      description="Vale para toda a equipe, em qualquer canal."
      footer={
        <>
          <ButtonGlass variant="glass" type="button" className={formDialogCancelClass} onClick={onClose} disabled={save.isPending}>
            Cancelar
          </ButtonGlass>
          <ButtonGlass variant="primary" type="submit" form="d4-qr-form" className={formDialogPrimaryClass} disabled={busy}>
            {save.isPending ? "Salvando…" : editing ? "Salvar" : "Criar resposta"}
          </ButtonGlass>
        </>
      }
    >
      <form
        id="d4-qr-form"
        className="d4-j2-qrform"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <div className="d4-j2-grid2">
          <D4Field label={<>Atalho <D4PendingBadge title={QR_SHORTCUT_PENDING} className="d4-o2-pend" /></>} disabled hint="Por enquanto, a conversa busca pelo título">
            <D4Input value="" readOnly disabled title={QR_SHORTCUT_PENDING} />
          </D4Field>
          <D4Field label="Título" required error={errors.title}>
            <D4Input value={d.title} autoComplete="off" autoFocus onChange={(e) => set("title", e.target.value)} />
          </D4Field>
        </div>
        <D4Field
          label={
            <>
              Mensagem{" "}
              <span className="d4-j2-cnt" aria-hidden>
                {d.content.length}/{MAX_BODY}
              </span>
            </>
          }
          required
          error={errors.content}
        >
          <D4Textarea
            value={d.content}
            rows={4}
            maxLength={MAX_BODY}
            aria-description={`${d.content.length} de ${MAX_BODY} caracteres`}
            onChange={(e) => set("content", e.target.value)}
          />
        </D4Field>
        <div className="d4-j2-prev">
          <p className="d4-j2-prevl">Como o contato recebe</p>
          <div className="d4-j2-chat">
            <div className="d4-bub d4-j2-bub" data-dir="out">
              {d.content.trim() ? d.content : <span className="d4-j2-ph">A mensagem aparece aqui.</span>}
            </div>
          </div>
        </div>
        <D4Section title="Mais opções" headingLevel={3}>
          <div className="d4-j2-more">
            <D4Field label="Grupo" optional hint="Organiza as respostas no “/” da conversa. Digite para criar um grupo novo.">
              <D4Select
                options={[{ value: "", label: "Sem grupo" }, ...groups.map((g) => ({ value: g.id, label: g.name }))]}
                value={d.groupId}
                onValueChange={(v) => set("groupId", v)}
                searchable
                searchPlaceholder="Buscar ou criar grupo"
                createLabel={(t) => `Criar grupo “${t}”`}
                onCreate={(t) => {
                  const name = t.trim();
                  if (!name) return;
                  createGroup.mutate(name, { onSuccess: (g: QuickReplyGroup) => set("groupId", g.id) });
                }}
              />
            </D4Field>
            <D4Field label="Anexo" optional hint="Imagem (JPG, PNG, WebP, GIF) ou vídeo (MP4, WebM) de até 16 MB, enviado junto com a mensagem.">
              <div className="d4-j2-attach">
                {d.attachmentUrl ? (
                  <>
                    <span className="d4-j2-attachn">
                      <IconPaperclip aria-hidden />
                      <span>{d.attachmentName ?? "Anexo"}</span>
                    </span>
                    <button
                      type="button"
                      className="d4-btn"
                      data-variant="icon"
                      aria-label="Tirar o anexo"
                      onClick={() => setD((p) => ({ ...p, attachmentUrl: null, attachmentName: null }))}
                    >
                      <IconX aria-hidden />
                    </button>
                  </>
                ) : (
                  <button type="button" className="d4-btn" onClick={() => fileRef.current?.click()} disabled={uploading}>
                    <IconPaperclip aria-hidden />
                    {uploading ? "Enviando…" : "Anexar arquivo"}
                  </button>
                )}
                <input ref={fileRef} type="file" hidden onChange={onFile} accept={MEDIA_ACCEPT_QR} />
              </div>
            </D4Field>
          </div>
        </D4Section>
      </form>
    </FormDialog>
  );
}
