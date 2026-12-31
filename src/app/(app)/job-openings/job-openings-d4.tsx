"use client";

/**
 * Vagas na nova interface (D4). Sem par no protótipo: segue a tela irmã Demandas (cabeçalho
 * padrão com o filtro de status e "Nova vaga") e o cartão expansível de Logs (linha com "Detalhes" que
 * abre os candidatos). As ações (Pausar, Reabrir, Fechar), as permissões e a criação são as da
 * clássica (`client-page.tsx`, `useJobMutations`).
 */
import * as React from "react";
import Link from "next/link";
import {
  IconBriefcase,
  IconChevronDown,
  IconChevronUp,
  IconExternalLink,
  IconPlus,
  IconSearch,
  IconUsers,
} from "@tabler/icons-react";
import { toast } from "sonner";

import { D4DeniedState } from "@/components/crm/d4/d4-denied-state";
import { D4Badge, D4Field, D4Input, D4Select, D4State, type D4Tone } from "@/components/crm/d4";
import { D4LoadError } from "@/components/crm/d4/d4-error-state";
import { D4HeaderChips } from "@/components/crm/d4/d4-header-parts";
import { D4PageHeader } from "@/components/crm/d4/d4-page-header";
import { NavRailSpacer } from "@/components/crm/nav-rail-spacer";
import { Button } from "@/components/ui/button";
import { FormDialog, formDialogPrimaryClass } from "@/components/ui/form-dialog";
import { D4Skeleton } from "@/components/crm/d4/d4-skeleton";
import { useMediaQuery } from "@/hooks/use-media-query";
import { useCan } from "@/hooks/use-my-permissions";
import {
  useCompaniesSearch,
  useJobCandidates,
  useJobMutations,
  useJobOpening,
  usePipelinesLite,
} from "@/features/products-v2/hooks";
import { JOB_STATUS_LABEL, type JobOpening } from "@/features/products-v2/types";

const STATUS_TONE: Record<JobOpening["status"], D4Tone> = {
  OPEN: "success",
  PAUSED: "warning",
  FILLED: "info",
  CLOSED: "neutral",
};

export const JOB_STATUS_FILTERS: Array<{ val: string; label: string }> = [
  { val: "", label: "Todas" },
  { val: "OPEN", label: "Abertas" },
  { val: "PAUSED", label: "Pausadas" },
  { val: "FILLED", label: "Preenchidas" },
  { val: "CLOSED", label: "Fechadas" },
];

export interface JobOpeningsD4Props {
  jobs: JobOpening[];
  loading: boolean;
  /** 403 na consulta principal, sem dado carregado: estado "sem acesso" no lugar do erro. */
  denied?: boolean;
  error: boolean;
  onRetry: () => void;
  status: string;
  onStatus: (v: string) => void;
  canManage: boolean;
  onNew: () => void;
  dialog: React.ReactNode;
}

export function JobOpeningsD4(p: JobOpeningsD4Props) {
  const label = JOB_STATUS_FILTERS.find((f) => f.val === p.status)?.label.toLowerCase() ?? "";
  const phone = useMediaQuery("(max-width: 760px)");
  const count = p.jobs.length.toLocaleString("pt-BR");
  const countText = `${p.jobs.length === 1 ? "vaga" : "vagas"}${p.status ? ` ${label.replace(/s$/, p.jobs.length === 1 ? "" : "s")}` : ""}`;
  const subtitle = p.loading ? "Carregando as vagas…" : `${count} ${countText}`;
  return (
    <div className="v2-screen grid grid-cols-[var(--nav-rail-w,72px)_1fr] gap-4 overflow-hidden p-4">
      <NavRailSpacer />
      <main className="d4-tk-page d4-k1-jb-page min-w-0 overflow-auto" aria-busy={p.loading}>
        <D4PageHeader
          as="header"
          className="d4-k1-ph"
          title="Vagas"
          standard={{
            phoneGap: 16,
            phoneSubtitle: subtitle,
            summary: p.loading || p.denied || p.error ? undefined : { items: [<><strong>{count}</strong> {countText}</>], filtered: p.status !== "" },
            shortcuts: phone ? undefined : (
              <D4HeaderChips
                label="Status da vaga"
                options={JOB_STATUS_FILTERS.map((f) => ({ id: f.val as string, label: f.label }))}
                value={p.status}
                onChange={p.onStatus}
              />
            ),
            primary: p.canManage ? (
              <button type="button" className="d4-btn d4-k1-primary" data-d4-cta onClick={p.onNew}>
                <IconPlus aria-hidden />
                <span>Nova vaga</span>
              </button>
            ) : undefined,
          }}
        />
        {phone ? (
          <div className="d4-k1-jb-tools">
            <div className="d4-seg d4-k1-jb-seg" role="group" aria-label="Status da vaga">
              {JOB_STATUS_FILTERS.map((f) => (
                <button key={f.val || "all"} type="button" className="d4-seg-item" aria-pressed={p.status === f.val} onClick={() => p.onStatus(f.val)}>
                  {f.label}
                </button>
              ))}
            </div>
          </div>
        ) : null}
        <div className="d4-k1-jb-body">
          {p.loading ? (
            <div className="d4-k1-lg-sk" aria-hidden>
              {[0, 1, 2, 3].map((i) => (
                <D4Skeleton key={i} className="d4-k1-jb-sk" />
              ))}
            </div>
          ) : p.denied ? (
            <D4DeniedState to="a Vagas" />
          ) : p.error ? (
            <div className="d4-scard">
              <D4State
                kind="error"
                title="Não foi possível carregar as vagas"
                text="A conexão falhou. Tente de novo em instantes."
                actions={
                  <button type="button" className="d4-btn d4-k1-primary" onClick={p.onRetry}>
                    Tentar de novo
                  </button>
                }
              />
            </div>
          ) : p.jobs.length === 0 ? (
            <div className="d4-scard">
              {p.status ? (
                <D4State
                  icon={IconSearch}
                  title="Nenhuma vaga com esse status"
                  text="Escolha outro status para ver mais vagas."
                  actions={
                    <button type="button" className="d4-btn d4-k1-primary" onClick={() => p.onStatus("")}>
                      Ver todas
                    </button>
                  }
                />
              ) : (
                <D4State
                  icon={IconUsers}
                  title="Nenhuma vaga"
                  text="Vagas surgem ao ganhar negócios B2B com produtos do tipo Vaga, ou crie manualmente."
                />
              )}
            </div>
          ) : (
            <ul className="d4-k1-jb-list">
              {p.jobs.map((job) => (
                <JobCardD4 key={job.id} job={job} />
              ))}
            </ul>
          )}
        </div>
      </main>
      {p.dialog}
    </div>
  );
}

function JobCardD4({ job }: { job: JobOpening }) {
  const [open, setOpen] = React.useState(false);
  const { update } = useJobMutations();
  const canManage = useCan("job_opening:manage");
  const canClose = useCan("job_opening:close");
  const s = job.stats;
  const total = Math.max(s?.capacity ?? 0, 1);
  const detailId = `d4-k1-jb-${job.id}`;
  return (
    <li className="d4-k1-jb-card" data-open={open ? "" : undefined}>
      <div className="d4-k1-jb-row">
        <span className="d4-k1-sg-tile">
          <IconBriefcase aria-hidden />
        </span>
        <div className="d4-k1-jb-main">
          <div className="d4-k1-jb-title">
            <h2 className="d4-k1-jb-name">{job.title}</h2>
            <D4Badge tone={STATUS_TONE[job.status]}>{JOB_STATUS_LABEL[job.status]}</D4Badge>
          </div>
          <p className="d4-k1-lg-meta">
            <span>{job.clientCompany?.name ?? "Empresa não definida"}</span>
            {job.product?.name ? <span>{job.product.name}</span> : null}
          </p>
        </div>
        <div className="d4-k1-jb-acts">
          {canManage && job.status === "OPEN" ? (
            <button type="button" className="d4-btn d4-k1-sbtn" onClick={() => update.mutate({ jid: job.id, body: { status: "PAUSED" } })}>
              Pausar
            </button>
          ) : null}
          {canManage && job.status === "PAUSED" ? (
            <button type="button" className="d4-btn d4-k1-sbtn" onClick={() => update.mutate({ jid: job.id, body: { status: "OPEN" } })}>
              Reabrir
            </button>
          ) : null}
          {canClose && job.status !== "CLOSED" ? (
            <button type="button" className="d4-btn d4-k1-sbtn" data-variant="ghost" onClick={() => update.mutate({ jid: job.id, body: { status: "CLOSED" } })}>
              Fechar
            </button>
          ) : null}
          <button type="button" className="d4-btn d4-k1-lg-x" data-variant="ghost" aria-expanded={open} aria-controls={detailId} onClick={() => setOpen((v) => !v)}>
            <span>{open ? "Ocultar" : "Candidatos"}</span>
            {open ? <IconChevronUp aria-hidden /> : <IconChevronDown aria-hidden />}
            <span className="d4-sr"> da vaga {job.title}</span>
          </button>
        </div>
      </div>
      {s ? (
        <div className="d4-k1-jb-stats">
          <span className="d4-k1-jb-bar" role="img" aria-label={`${s.consumed} preenchidas e ${s.reserved} reservadas de ${s.capacity}`}>
            <span className="d4-k1-jb-filled" style={{ width: `${(s.consumed / total) * 100}%` }} />
            <span className="d4-k1-jb-reserved" style={{ width: `${(s.reserved / total) * 100}%` }} />
          </span>
          <p className="d4-k1-lg-meta">
            <span>
              Disponível: <strong className="d4-k1-num d4-k1-jb-strong">{s.balance}</strong>
            </span>
            <span className="d4-k1-jb-key" data-k="reserved">
              Reservadas: <span className="d4-k1-num">{s.reserved}</span>
            </span>
            <span className="d4-k1-jb-key" data-k="filled">
              Preenchidas: <span className="d4-k1-num">{s.consumed}</span>
            </span>
            <span>
              Total: <span className="d4-k1-num">{s.capacity}</span>
            </span>
          </p>
        </div>
      ) : null}
      {open ? <CandidatesD4 id={detailId} jobId={job.id} pipelineId={job.candidatePipelineId} /> : null}
    </li>
  );
}

function CandidatesD4({ id, jobId, pipelineId }: { id: string; jobId: string; pipelineId: string | null }) {
  const { data: candidates = [], isLoading, isLoadingError, error, refetch } = useJobCandidates(jobId);
  const { data: detail } = useJobOpening(jobId);
  return (
    <div className="d4-k1-lg-detail d4-k1-jb-detail" id={id}>
      <div className="d4-k1-jb-dhead">
        <h3 className="d4-k1-jb-h">Candidatos</h3>
        {pipelineId ? (
          <Link href={`/pipeline/${pipelineId}`} className="d4-btn d4-k1-sbtn">
            <IconExternalLink aria-hidden />
            Abrir funil B2C
          </Link>
        ) : null}
      </div>
      {isLoading ? (
        <div className="d4-k1-lg-sk" aria-label="Carregando candidatos">
          <D4Skeleton className="d4-k1-jb-sk2" />
          <D4Skeleton className="d4-k1-jb-sk2" />
        </div>
      ) : isLoadingError ? (
        <D4LoadError error={error} onRetry={() => void refetch()} headingLevel={4} />
      ) : candidates.length === 0 ? (
        <p className="d4-k1-lg-meta">Sem candidatos no funil ainda.</p>
      ) : (
        <ul className="d4-k1-jb-cands">
          {candidates.map((c) => (
            <li key={c.id} className="d4-k1-jb-cand">
              <span>{c.contact?.name ?? c.title}</span>
              <D4Badge tone={c.stage.isWon ? "success" : c.stage.isLost ? "neutral" : "info"}>{c.stage.name}</D4Badge>
            </li>
          ))}
        </ul>
      )}
      {detail?.stakeholders && detail.stakeholders.length > 0 ? (
        <div className="d4-k1-jb-stake">
          <h3 className="d4-k1-jb-h">Stakeholders (feedback)</h3>
          <div className="d4-k1-lg-cluster">
            {detail.stakeholders.map((s) => (
              <D4Badge key={s.id} tone="neutral">
                {s.contact.name} · {s.role}
              </D4Badge>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}

/** "Nova vaga" na D4: os mesmos campos e a mesma gravação da clássica (`CreateJobDialog`). */
export function CreateJobDialogD4({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const { create } = useJobMutations();
  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      busy={create.isPending}
      title="Nova vaga"
      description="Processo seletivo (B2C) com nº de posições e empresa cliente."
      className="max-w-[560px]"
      footer={
        <>
          <button type="button" className="d4-btn d4-k1-cancel" onClick={() => onOpenChange(false)}>
            Cancelar
          </button>
          <Button type="submit" form="d4-k1-new-job" className={formDialogPrimaryClass} disabled={create.isPending}>
            {create.isPending ? "Criando…" : "Criar vaga"}
          </Button>
        </>
      }
    >
      {open ? <NewJobForm onDone={() => onOpenChange(false)} /> : null}
    </FormDialog>
  );
}

function NewJobForm({ onDone }: { onDone: () => void }) {
  const { create } = useJobMutations();
  const { data: pipelines = [] } = usePipelinesLite();
  const [title, setTitle] = React.useState("");
  const [vacancies, setVacancies] = React.useState("1");
  const [companySearch, setCompanySearch] = React.useState("");
  const [company, setCompany] = React.useState<{ id: string; name: string } | null>(null);
  const { data: companies = [] } = useCompaniesSearch(companySearch);
  const [pipelineId, setPipelineId] = React.useState("");
  const [reserveStageId, setReserveStageId] = React.useState("");
  const [consumeStageId, setConsumeStageId] = React.useState("");
  const [err, setErr] = React.useState<{ title?: string; company?: string }>({});
  const stages = pipelines.find((pl) => pl.id === pipelineId)?.stages ?? [];
  const stageOptions = [{ value: "", label: "Nenhum" }, ...stages.map((s) => ({ value: s.id, label: s.name }))];

  const submit = async () => {
    const e: typeof err = {};
    if (!title.trim()) e.title = "Informe o título da vaga.";
    if (!company) e.company = "Selecione a empresa cliente.";
    setErr(e);
    if (e.title || e.company) return;
    try {
      await create.mutateAsync({
        title: title.trim(),
        clientCompanyId: company!.id,
        vacancies: Number(vacancies) || 0,
        candidatePipelineId: pipelineId || null,
        reserveStageId: reserveStageId || null,
        consumeStageId: consumeStageId || null,
      });
      toast.success("Vaga criada.");
      onDone();
    } catch (ex) {
      toast.error(ex instanceof Error ? ex.message : "Erro ao criar vaga");
    }
  };

  return (
    <form
      id="d4-k1-new-job"
      className="d4-k1-jb-form"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <div className="d4-k1-jb-form2">
        <D4Field label="Título" error={err.title}>
          <D4Input type="text" value={title} autoComplete="off" placeholder="Ex.: Auxiliar administrativo" onChange={(e) => setTitle(e.target.value)} />
        </D4Field>
        <D4Field label="Nº de vagas">
          <D4Input type="number" min={0} inputMode="numeric" value={vacancies} onChange={(e) => setVacancies(e.target.value)} />
        </D4Field>
      </div>
      <D4Field label="Empresa cliente" error={err.company}>
        <D4Input
          type="search"
          value={company ? company.name : companySearch}
          autoComplete="off"
          placeholder="Buscar empresa…"
          onChange={(e) => {
            setCompany(null);
            setCompanySearch(e.target.value);
          }}
        />
      </D4Field>
      {!company && companies.length > 0 ? (
        <ul className="d4-k1-jb-opts" aria-label="Empresas encontradas">
          {companies.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                className="d4-k1-jb-opt"
                onClick={() => {
                  setCompany({ id: c.id, name: c.name });
                  setCompanySearch("");
                }}
              >
                {c.name}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <D4Field label="Funil de candidatos (B2C)" optional>
        <D4Select
          value={pipelineId}
          onValueChange={(v) => {
            setPipelineId(v);
            setReserveStageId("");
            setConsumeStageId("");
          }}
          options={[{ value: "", label: "Nenhum" }, ...pipelines.map((pl) => ({ value: pl.id, label: pl.name }))]}
        />
      </D4Field>
      {stages.length > 0 ? (
        <div className="d4-k1-jb-form2">
          <D4Field label="Estágio de reserva" optional>
            <D4Select value={reserveStageId} onValueChange={setReserveStageId} options={stageOptions} />
          </D4Field>
          <D4Field label="Estágio de contratação" optional>
            <D4Select value={consumeStageId} onValueChange={setConsumeStageId} options={stageOptions} />
          </D4Field>
        </div>
      ) : null}
    </form>
  );
}
