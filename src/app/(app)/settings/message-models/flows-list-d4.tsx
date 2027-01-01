"use client";

/**
 * Flows na nova interface (aba "Flows" de Templates do WhatsApp). O protótipo não tem
 * esta tela: segue a irmã, o cartão de Templates. Mesmas chamadas da clássica
 * (`legacy-v1/settings/message-models/index.tsx`). O editor continua na rota dele.
 */
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  IconCircleCheck,
  IconDots,
  IconDownload,
  IconEye,
  IconEyeOff,
  IconHierarchy,
  IconPencil,
  IconPlus,
  IconSearch,
  IconTrash,
} from "@tabler/icons-react";
import { toast } from "sonner";

import { D4Menu, D4SettingsCard, D4State } from "@/components/crm/d4";
import { D4LoadError } from "@/components/crm/d4/d4-error-state";
import { D4Field, D4Input } from "@/components/crm/d4/d4-field";
import { D4CfgRefresh, D4CfgSearch, D4CfgSeg, D4CfgToolbar } from "@/components/crm/d4/d4-config-j2";
import { ButtonGlass } from "@/components/crm/button-glass";
import { ConfirmDialogD4 } from "@/components/ui/confirm-d4";
import { FormDialog, formDialogCancelClass } from "@/components/ui/form-dialog";
import { apiUrl } from "@/lib/api";

type FlowRow = {
  id: string;
  shortId: string | null;
  name: string;
  status: string;
  metaFlowId: string | null;
  hiddenAt?: string | null;
  updatedAt: string;
};
type MetaFlow = {
  id: string;
  name: string;
  status: string;
  alreadyImported: boolean;
  crmFlowDefinitionId: string | null;
  channelId?: string | null;
  channelName?: string | null;
};
type Filter = "all" | "PUBLISHED" | "DRAFT";

const META_FLOW_PT: Record<string, string> = {
  PUBLISHED: "Publicado",
  DRAFT: "Rascunho",
  DEPRECATED: "Aposentado",
  BLOCKED: "Bloqueado",
  THROTTLED: "Limitado",
};
const flowHref = (id: string) => `/settings/message-models/flows/${id}`;
function plural(n: number, one: string, other: string) {
  return `${n.toLocaleString("pt-BR")} ${n === 1 ? one : other}`;
}
function norm(s: string) {
  return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

async function call<T>(url: string, fallback: string, init?: RequestInit): Promise<T> {
  const r = await fetch(apiUrl(url), init);
  const j = (await r.json().catch(() => ({}))) as T & { message?: string };
  if (!r.ok) throw new Error(typeof j?.message === "string" ? j.message : fallback);
  return j;
}
const json = (method: string, body: unknown): RequestInit => ({
  method,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

export function FlowsListD4() {
  const qc = useQueryClient();
  const router = useRouter();
  const [filter, setFilter] = React.useState<Filter>("all");
  const [search, setSearch] = React.useState("");
  const [importing, setImporting] = React.useState(false);
  const [deleting, setDeleting] = React.useState<FlowRow | null>(null);

  // Mesma consulta da clássica: erro vira lista vazia.
  const { data, isLoading, isFetching, isLoadingError, error, refetch } = useQuery({
    queryKey: ["whatsapp-flow-definitions"],
    queryFn: async () => {
      const r = await fetch(apiUrl("/api/whatsapp-flow-definitions"));
      if (!r.ok) return [] as FlowRow[];
      return r.json() as Promise<FlowRow[]>;
    },
  });
  const flows = Array.isArray(data) ? data : [];

  const create = useMutation({
    mutationFn: () =>
      call<{ id: string }>(
        "/api/whatsapp-flow-definitions",
        "Erro ao criar flow.",
        json("POST", {
          name: `Novo flow ${new Date().toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}`,
          flowCategory: "LEAD_GENERATION",
          screens: [{ title: "Formulário", fields: [{ fieldKey: "nome", label: "Nome", fieldType: "TEXT", required: true }] }],
        }),
      ),
    onSuccess: (out) => {
      qc.invalidateQueries({ queryKey: ["whatsapp-flow-definitions"] });
      router.push(flowHref(out.id));
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const remove = useMutation({
    mutationFn: (id: string) => call(`/api/whatsapp-flow-definitions/${id}`, "Erro ao excluir flow.", { method: "DELETE" }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["whatsapp-flow-definitions"] });
      setDeleting(null);
      toast.success("Flow excluído.");
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const hide = useMutation({
    mutationFn: ({ id, hidden }: { id: string; hidden: boolean }) =>
      call(`/api/whatsapp-flow-definitions/${id}`, "Erro ao ocultar flow.", json("PATCH", { hidden })),
    onSuccess: (_d, v) => {
      qc.invalidateQueries({ queryKey: ["whatsapp-flow-definitions"] });
      qc.invalidateQueries({ queryKey: ["editor-wa-published-flows"] });
      toast.success(v.hidden ? "Flow oculto na seleção. Ele continua nesta lista." : "Flow visível de novo na seleção do formulário.");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const published = flows.filter((f) => f.status === "PUBLISHED").length;
  const linked = flows.filter((f) => f.metaFlowId?.trim()).length;
  const q = norm(search.trim());
  const list = flows.filter(
    (f) => (filter === "all" || f.status === filter) && (!q || norm(f.name).includes(q) || (f.metaFlowId ?? "").includes(q)),
  );

  const newBtn = (
    <button type="button" className="d4-btn d4-btn-primary" onClick={() => create.mutate()} disabled={create.isPending}>
      <IconPlus aria-hidden />
      {create.isPending ? "Criando…" : "Novo flow"}
    </button>
  );
  const importBtn = (
    <button type="button" className="d4-btn" onClick={() => setImporting(true)}>
      <IconDownload aria-hidden />
      Importar da Meta
    </button>
  );

  return (
    <>
      <D4SettingsCard
        icon={IconHierarchy}
        title="Flows"
        meta={isLoadingError ? undefined : [plural(flows.length, "flow", "flows"), plural(published, "publicado", "publicados"), `${linked.toLocaleString("pt-BR")} na Meta`].join(" · ")}
        actions={
          <>
            <D4CfgRefresh label="Flows" onClick={() => void refetch()} busy={isFetching && !isLoading} />
            <D4Menu
              label="Mais ações de flows"
              tip
              menuLabel="Ações de flows"
              icon={IconDots}
              align="end"
              items={[
                {
                  label: "Importar da Meta",
                  description: "Traz um flow já criado na sua conta",
                  icon: IconDownload,
                  onSelect: () => setImporting(true),
                },
              ]}
            />
            {newBtn}
          </>
        }
        foot={
          flows.length ? (
            <p className="d4-meta">
              Formulários que abrem dentro do WhatsApp; cada resposta vai para um campo do negócio. Os criados só na Meta não aparecem
              aqui sozinhos: use “Importar da Meta”.
            </p>
          ) : undefined
        }
      >
        {flows.length ? (
          <D4CfgToolbar>
            <D4CfgSeg<Filter>
              label="Filtrar por estado"
              value={filter}
              onChange={setFilter}
              items={[
                { value: "all", label: "Todos", count: flows.length },
                { value: "PUBLISHED", label: "Publicados", count: published },
                { value: "DRAFT", label: "Rascunhos", count: flows.filter((f) => f.status === "DRAFT").length },
              ]}
            />
            <span className="d4-j2-spacer" />
            <D4CfgSearch value={search} onChange={setSearch} placeholder="Buscar por nome ou código" />
          </D4CfgToolbar>
        ) : null}

        {isLoading ? (
          <D4State kind="loading" title="Carregando flows…" headingLevel={3} />
        ) : isLoadingError ? (
          <D4LoadError error={error} onRetry={() => void refetch()} />
        ) : flows.length === 0 ? (
          <D4State
            icon={IconHierarchy}
            title="Nenhum flow ainda"
            text="Crie um formulário que abre dentro do WhatsApp ou importe um que já existe na Meta."
            headingLevel={3}
            actions={
              <>
                {importBtn}
                {newBtn}
              </>
            }
          />
        ) : list.length === 0 ? (
          <D4State
            kind="noresults"
            icon={IconSearch}
            title={q ? `Nada encontrado para “${search.trim()}”` : "Nenhum flow neste filtro"}
            text="Limpe o filtro para ver todos os flows."
            headingLevel={3}
            actions={
              <button
                type="button"
                className="d4-btn"
                onClick={() => {
                  setSearch("");
                  setFilter("all");
                }}
              >
                Ver todos
              </button>
            }
          />
        ) : (
          <ul className="d4-j2-tpls">
            {list.map((f) => {
              const on = f.status === "PUBLISHED";
              return (
                <li key={f.id} className="d4-j2-tpl">
                  <div className="d4-j2-tpltop">
                    <div className="d4-j2-tplt">
                      <h3 className="d4-j2-tpln">{f.name}</h3>
                      <p className="d4-meta">
                        {f.metaFlowId ? `Código na Meta ${f.metaFlowId}` : "Criado no CRM, ainda fora da Meta"} · {new Date(f.updatedAt).toLocaleDateString("pt-BR")}
                      </p>
                    </div>
                    <span className="d4-j2-badge" data-tone={on ? "success" : "neutral"}>
                      {on ? <IconCircleCheck aria-hidden /> : <IconPencil aria-hidden />}
                      {on ? "Publicado" : "Rascunho"}
                    </span>
                  </div>
                  {f.hiddenAt ? (
                    <p className="d4-meta d4-j2-tplnote">
                      <IconEyeOff aria-hidden />
                      Oculto na escolha de formulário das automações
                    </p>
                  ) : null}
                  <div className="d4-j2-tplact">
                    <Link className="d4-btn" href={flowHref(f.shortId ?? f.id)}>
                      <IconPencil aria-hidden />
                      Editar<span className="d4-sr"> {f.name}</span>
                    </Link>
                    <span className="d4-j2-spacer" />
                    <D4Menu
                      label={`Mais ações de ${f.name}`}
                      menuLabel={`Ações de ${f.name}`}
                      icon={IconDots}
                      align="end"
                      items={[
                        f.hiddenAt
                          ? {
                              label: "Mostrar na seleção",
                              description: "Volta a aparecer nas automações",
                              icon: IconEye,
                              disabled: hide.isPending,
                              onSelect: () => hide.mutate({ id: f.id, hidden: false }),
                            }
                          : {
                              label: "Ocultar da seleção",
                              description: "Some das automações; continua nesta lista",
                              icon: IconEyeOff,
                              disabled: hide.isPending,
                              onSelect: () => hide.mutate({ id: f.id, hidden: true }),
                            },
                        {
                          label: "Excluir",
                          icon: IconTrash,
                          tone: "danger" as const,
                          separated: true,
                          // Só rascunho pode ser excluído; os outros são sempre recusados.
                          disabled: f.status !== "DRAFT",
                          description: f.status !== "DRAFT" ? "Só rascunho pode ser excluído" : undefined,
                          title:
                            f.status !== "DRAFT"
                              ? `Só dá para excluir flow em rascunho.${f.hiddenAt ? "" : " Para tirar este das automações, use “Ocultar da seleção”."}`
                              : undefined,
                          onSelect: () => setDeleting(f),
                        },
                      ]}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </D4SettingsCard>

      <ConfirmDialogD4
        open={deleting !== null}
        destructive
        title={deleting ? `Excluir o flow “${deleting.name}”?` : ""}
        description="O flow e a ligação das respostas com os campos saem do CRM. Esta ação não pode ser desfeita."
        confirmLabel="Excluir flow"
        pendingLabel="Excluindo…"
        pending={remove.isPending}
        onCancel={() => setDeleting(null)}
        onConfirm={() => deleting && remove.mutate(deleting.id)}
      />
      {importing ? <ImportDialog onClose={() => setImporting(false)} /> : null}
    </>
  );
}

function ImportDialog({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient();
  const router = useRouter();
  const [code, setCode] = React.useState("");
  const clean = code.replace(/\s+/g, "");
  const { data, isLoading, error } = useQuery({
    queryKey: ["whatsapp-flow-meta-list"],
    queryFn: async () =>
      (await call<{ items?: MetaFlow[] }>("/api/whatsapp-flow-definitions/meta-flows", "Erro ao listar flows na Meta.")).items ?? [],
  });
  const items = data ?? [];
  const imp = useMutation({
    mutationFn: (v: { metaFlowId: string; channelId?: string | null }) =>
      call<{ id: string; created: boolean }>(
        "/api/whatsapp-flow-definitions/import",
        "Erro ao importar.",
        json("POST", { metaFlowId: v.metaFlowId, channelId: v.channelId ?? undefined }),
      ),
    onSuccess: (out) => {
      qc.invalidateQueries({ queryKey: ["whatsapp-flow-definitions"] });
      qc.invalidateQueries({ queryKey: ["whatsapp-flow-meta-list"] });
      onClose();
      toast.success(out.created ? "Flow importado da Meta." : "Este flow já estava no CRM.");
      router.push(flowHref(out.id));
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <FormDialog
      open
      onOpenChange={(o) => !o && onClose()}
      busy={imp.isPending}
      size="md"
      title="Importar flow da Meta"
      description="Traz os campos do flow para você ligar cada resposta a um campo do negócio."
      footer={
        <ButtonGlass variant="glass" type="button" data-d4-role="cancel" className={formDialogCancelClass} onClick={onClose} disabled={imp.isPending}>
          Cancelar
        </ButtonGlass>
      }
    >
      <div className="d4-j2-qrform">
        {isLoading ? (
          <D4State kind="loading" title="Buscando na Meta…" headingLevel={3} />
        ) : error ? (
          <D4State kind="error" title="Não foi possível listar os flows da Meta" text={error.message} headingLevel={3} />
        ) : items.length === 0 ? (
          <D4State
            icon={IconHierarchy}
            title="Nenhum flow na sua conta da Meta"
            text="Confira se o número oficial está conectado em Canais, ou importe pelo código abaixo."
            headingLevel={3}
          />
        ) : (
          <ul className="d4-j2-implist" aria-label="Flows na Meta">
            {items.map((m) => (
              <li key={m.id}>
                <div>
                  <strong>{m.name}</strong>
                  <span className="d4-meta">{[META_FLOW_PT[m.status] ?? m.status, m.channelName, m.id].filter(Boolean).join(" · ")}</span>
                </div>
                {m.alreadyImported ? (
                  m.crmFlowDefinitionId ? (
                    <Link className="d4-btn" href={flowHref(m.crmFlowDefinitionId)}>
                      Abrir<span className="d4-sr"> {m.name}</span>
                    </Link>
                  ) : (
                    <span className="d4-meta">Já importado</span>
                  )
                ) : (
                  <button
                    type="button"
                    className="d4-btn d4-btn-primary"
                    disabled={imp.isPending}
                    onClick={() => imp.mutate({ metaFlowId: m.id, channelId: m.channelId })}
                  >
                    Importar<span className="d4-sr"> {m.name}</span>
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
        <form
          className="d4-j2-impcode"
          onSubmit={(e) => {
            e.preventDefault();
            if (clean) imp.mutate({ metaFlowId: clean });
          }}
        >
          <D4Field label="Importar pelo código" hint="O código do flow ou do template que tem o botão de flow.">
            <D4Input value={code} inputMode="numeric" autoComplete="off" placeholder="Ex.: 1033802062390246" onChange={(e) => setCode(e.target.value)} />
          </D4Field>
          <button type="submit" className="d4-btn d4-j2-add d4-j2-impbtn" disabled={!clean || imp.isPending}>
            {imp.isPending ? "Importando…" : "Importar"}
          </button>
        </form>
      </div>
    </FormDialog>
  );
}
