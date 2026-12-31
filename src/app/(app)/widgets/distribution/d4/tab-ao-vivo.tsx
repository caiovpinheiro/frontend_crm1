"use client";

/**
 * Aba "Ao vivo": quatro indicadores, fila de espera, carga da equipe agora e
 * os últimos registros. Os números são os da clássica (`computeDistributionStats`);
 * a tela não explica quem foi escolhido, só mostra o `reason` da API.
 */
import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  IconAlertTriangle,
  IconBolt,
  IconChevronDown,
  IconChevronLeft,
  IconChevronRight,
  IconCircleCheck,
  IconClock,
  IconClockExclamation,
  IconInbox,
  IconBan,
  IconPencil,
  IconPlayerPause,
  IconPlayerPlay,
  IconRefresh,
  IconUsers,
} from "@tabler/icons-react";
import { toast } from "sonner";

import { D4Tip } from "@/components/crm/d4/d4-tip";
import { D4Avatar, D4Badge, D4ChannelChip, D4Kpi, D4MenuPopup, D4State } from "@/components/crm/d4";
import { inboxConversationHref } from "@/features/distribution/access";
import { computeDistributionStats } from "@/features/distribution/derive";
import { logResultLabel } from "@/features/distribution/logs-filter";
import { EditResponsibleDialog } from "@/features/distribution/edit-responsible-dialog";
import { useDistributionLogsFeed, usePendingDistributions, useRetryPending } from "@/features/distribution/hooks";
import { BLOCK_REASON_LABELS, type DistributionResponsibleDto } from "@/features/distribution/types";
import { colorForQueueDepartment, pendingToQueueItem } from "@/lib/distribution-data";
import { D4ListSkeleton } from "@/components/crm/d4/d4-skeleton";

import {
  DeptTag,
  PersonAvatar,
  QueueBar,
  StatusBadge,
  crmText,
  displayName,
  num,
  waitLabel,
} from "./dist-parts";
import { QueueActionsPending, QueueRowActions } from "./queue-actions";
import type { DistTabContext } from "./tabs";
import { useNow } from "./use-now";

const WAIT_DANGER_MIN = 30;
/** Metade do limite já chama atenção, como no protótipo. */
const WAIT_WARNING_MIN = WAIT_DANGER_MIN / 2;

const clock = (ms: number) =>
  new Date(ms).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", second: "2-digit" });

/**
 * Controles da aba Ao vivo, no cabeçalho da página: situação e hora do último dado,
 * pausar ou retomar, e o departamento (menu de escolha única).
 */
export function AoVivoControls({
  enabled,
  paused,
  setPaused,
  updatedAt,
  departments,
  deptId,
  setDeptId,
}: {
  enabled: boolean;
  paused: boolean;
  setPaused: (paused: boolean) => void;
  updatedAt: number;
  departments: DistTabContext["departments"];
  deptId: string | null;
  setDeptId: (id: string | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const deptRef = useRef<HTMLButtonElement>(null);
  const status = !enabled ? "Distribuição desligada" : paused ? "Atualização pausada" : "Ao vivo";
  const meta = paused ? "os números param de mudar até você retomar" : "atualiza sozinho";
  const pauseLabel = paused ? "Retomar atualização" : "Pausar atualização";
  const dept = departments.find((d) => d.id === deptId)?.name ?? "Todos";
  return (
    <div className="d4-dist-livebar">
      <span className="d4-dist-live" data-on={enabled && !paused ? "" : undefined} title={`${status}: ${meta}`}>
        <span className="d4-dist-dot" aria-hidden />
        <span className="d4-sr">
          {status}: {meta}. Última atualização:{" "}
        </span>
        <time className="d4-meta d4-dist-clock" dateTime={updatedAt ? new Date(updatedAt).toISOString() : undefined}>
          {updatedAt ? clock(updatedAt) : "—"}
        </time>
      </span>
      <D4Tip>
        <button
          type="button"
          className="d4-btn d4-dist-pause"
          aria-label={pauseLabel}
          title={pauseLabel}
          data-on={paused ? "" : undefined}
          onClick={() => setPaused(!paused)}
        >
          {paused ? <IconPlayerPlay aria-hidden /> : <IconPlayerPause aria-hidden />}
        </button>
      </D4Tip>
      {departments.length > 1 ? (
        <>
          <button
            ref={deptRef}
            type="button"
            className="d4-btn d4-dist-dept-pick"
            aria-haspopup="menu"
            aria-expanded={open}
            aria-label={`Departamento: ${dept}`}
            title={`Departamento: ${dept}`}
            data-on={deptId !== null ? "" : undefined}
            onClick={() => setOpen((v) => !v)}
          >
            <span>{dept}</span>
            <IconChevronDown aria-hidden />
          </button>
          {open ? (
            <D4MenuPopup
              anchor={deptRef}
              align="end"
              label="Departamento"
              items={[
                { label: "Todos", checked: deptId === null, radio: true, onSelect: () => setDeptId(null) },
                ...departments.map((d) => ({
                  label: d.name,
                  checked: deptId === d.id,
                  radio: true,
                  onSelect: () => setDeptId(d.id),
                })),
              ]}
              onClose={(refocus) => {
                setOpen(false);
                if (refocus) deptRef.current?.focus();
              }}
            />
          ) : null}
        </>
      ) : null}
    </div>
  );
}

function Kpis({ ctx, now }: { ctx: DistTabContext; now: number }) {
  const { responsibles: rs, pending } = ctx;
  const stats = computeDistributionStats(rs, pending, ctx.pendingTotal);
  const participating = rs.filter((r) => r.participates);
  const capacity = participating.reduce((a, r) => a + Math.max(0, r.queueLimit), 0);
  const reasonCount = new Map<string, number>();
  for (const r of participating) {
    if (r.eligible) continue;
    for (const b of r.blockedReasons) reasonCount.set(b, (reasonCount.get(b) ?? 0) + 1);
  }
  const reasons = [...reasonCount.entries()].sort((a, b) => b[1] - a[1]);
  // "Mais antigo" só quando a fila inteira cabe na página carregada (senão pode estar fora dela).
  const wholeQueueLoaded =
    !ctx.pendingNextCursor && ctx.pendingTotal !== undefined && ctx.pending.length >= ctx.pendingTotal && ctx.pending.length > 0;
  const oldest = wholeQueueLoaded ? Math.max(...ctx.pending.map((p) => pendingToQueueItem(p, now).waitingMin)) : null;
  const waitingKnown = ctx.pendingTotal !== undefined;
  const waitingHint = [
    oldest !== null ? `Mais antigo: ${waitLabel(oldest)}` : null,
    stats.successRate !== undefined ? `${stats.successRate}% taxa de sucesso` : null,
  ]
    .filter(Boolean)
    .join(" · ");
  return (
    <section className="d4-ag-kpis d4-dist-kpis" aria-label="Indicadores de distribuição">
      <D4Kpi
        icon={<IconCircleCheck />}
        tone="success"
        label="Elegíveis agora"
        value={
          <>
            {num(stats.eligible)} <span className="d4-au-of">de {num(participating.length)}</span>
          </>
        }
        hint={`${stats.coverage}% de quem participa`}
      />
      <D4Kpi
        icon={<IconBan />}
        tone="warning"
        label="Indisponíveis"
        value={num(stats.blocked)}
        hint={
          reasons.length
            ? reasons
                .slice(0, 3)
                .map(([k, n]) => `${n} ${(BLOCK_REASON_LABELS[k as keyof typeof BLOCK_REASON_LABELS] ?? k).toLowerCase()}`)
                .join(" · ")
            : "ninguém bloqueado"
        }
      />
      <D4Kpi
        icon={<IconInbox />}
        tone="info"
        label="Na fila dos consultores"
        value={
          <>
            {num(stats.inService)} {capacity > 0 ? <span className="d4-au-of">de {num(capacity)}</span> : null}
          </>
        }
        hint="Capacidade somada pelos limites de fila"
      />
      <D4Kpi
        icon={<IconClockExclamation />}
        tone={waitingKnown && stats.waiting > 0 ? "danger" : "neutral"}
        label="Aguardando distribuição"
        value={waitingKnown ? num(stats.waiting) : "—"}
        hint={waitingKnown ? waitingHint || undefined : "carregando a fila…"}
      />
    </section>
  );
}

function QueueCard({ ctx, now, deptFilter }: { ctx: DistTabContext; now: number; deptFilter: string | null }) {
  const retry = useRetryPending();
  // Paginação por cursor, como na clássica: a página 1 vem do casco; as seguintes são buscadas aqui.
  const [cursors, setCursors] = useState<(string | null)[]>([null]);
  const [page, setPage] = useState(1);
  const pageCursor = cursors[page - 1] ?? null;
  const extra = usePendingDistributions(!!pageCursor, pageCursor);
  const extraPending = extra.data?.pending;
  const pagePending = useMemo(() => (pageCursor ? (extraPending ?? []) : ctx.pending), [pageCursor, extraPending, ctx.pending]);
  const nextCursor = pageCursor ? (extra.data?.nextCursor ?? null) : ctx.pendingNextCursor;
  const loading = pageCursor ? extra.isLoading : ctx.pendingLoading;
  const error = pageCursor ? extra.error : ctx.pendingError;
  const retryLoad = () => (pageCursor ? void extra.refetch() : ctx.refetchPending());
  // Mais esperando primeiro (padrão da clássica), dentro da página.
  const items = useMemo(
    () =>
      pagePending
        .filter((p) => deptFilter === null || p.departmentId === deptFilter)
        .map((p) => ({ p, q: pendingToQueueItem(p, now) }))
        .sort((a, b) => b.q.waitingMin - a.q.waitingMin),
    [pagePending, deptFilter, now],
  );
  const total = ctx.pendingTotal;
  const canRetry = (total ?? ctx.pending.length) > 0 && !retry.isPending;
  const goNext = () => {
    if (!nextCursor) return;
    setCursors((prev) => {
      const next = prev.slice();
      next[page] = nextCursor;
      return next;
    });
    setPage((n) => n + 1);
  };
  const doRetry = () => {
    if (!canRetry) return;
    retry.mutate(undefined, {
      onSuccess: (res) => {
        if (res.resolved > 0) toast.success(`${res.resolved} lead(s) distribuído(s).`);
        else if (res.pending > 0) toast.warning(res.skipMessage || "Ainda não há responsável elegível para a fila.");
        else toast.info("Fila de espera vazia.");
      },
      onError: (e) => toast.error(e.message || "Erro ao reprocessar a fila."),
    });
  };
  return (
    <section className="d4-scard d4-dist-card" aria-labelledby="d4-dist-q">
      <header className="d4-scard-head">
        <span className="d4-scard-ic" data-d4-tone="danger" aria-hidden>
          <IconClock />
        </span>
        <h2 id="d4-dist-q" className="d4-scard-title d4-dist-ctitle">
          Aguardando distribuição
        </h2>
        {total !== undefined ? <span className="d4-count">{num(total)}</span> : null}
        {items.length > 0 ? <QueueActionsPending /> : null}
        <div className="d4-scard-acts">
          <button type="button" className="d4-btn d4-btn-field" aria-disabled={!canRetry} onClick={doRetry}>
            <IconRefresh aria-hidden />
            <span>{retry.isPending ? "Reprocessando…" : "Reprocessar agora"}</span>
          </button>
        </div>
      </header>
      {loading ? (
        <D4ListSkeleton rows={3} label="Carregando a fila…" />
      ) : error ? (
        <D4State
          kind="error"
          icon={IconAlertTriangle}
          headingLevel={3}
          title="Não foi possível carregar a fila"
          text={error.message}
          actions={
            <button type="button" className="d4-btn" onClick={retryLoad}>
              Tentar de novo
            </button>
          }
        />
      ) : items.length === 0 && pagePending.length > 0 ? (
        <D4State
          icon={IconInbox}
          headingLevel={3}
          title="Nenhuma conversa deste departamento nesta página"
          text="O total acima é o da fila inteira; veja as outras páginas ou escolha Todos."
        />
      ) : items.length === 0 ? (
        <D4State
          kind="success"
          icon={IconCircleCheck}
          headingLevel={3}
          title="Fila zerada"
          text="Todos os leads têm responsável. Quem chegar sem ninguém elegível aparece aqui na hora."
        />
      ) : (
        <>
          {deptFilter !== null ? <p className="d4-meta">Mostrando só este departamento nesta página; o total acima é o da fila inteira.</p> : null}
          <ul className="d4-dist-queue" aria-label="Fila de espera">
            {items.map(({ p, q }) => {
              const href = inboxConversationHref(p.number, p.id, "entrada");
              const tone = q.waitingMin >= WAIT_DANGER_MIN ? "danger" : q.waitingMin >= WAIT_WARNING_MIN ? "warning" : "neutral";
              return (
                <li key={p.id} className="d4-dist-qi">
                  <D4Avatar name={q.contact} size="sm" srLabel={false} />
                  <div className="d4-dist-qmain">
                    <p className="d4-dist-qtitle">
                      <Link href={href} className="d4-ag-link" aria-label={`Abrir conversa de ${q.contact} no inbox`}>
                        <strong>{q.contact}</strong>
                      </Link>
                      {p.number ? <span className="d4-meta"> #{p.number}</span> : null}
                    </p>
                    <div className="d4-dist-qmeta">
                      <D4ChannelChip channel={p.channel.toLowerCase()} />
                      <DeptTag name={q.department} color={colorForQueueDepartment(q, ctx.departments)} />
                      {q.phone ? <span className="d4-meta">{q.phone}</span> : null}
                    </div>
                    <p className="d4-meta">
                      {q.reason.replace(/ · \d+x$/, "")}
                      {p.attempts > 0 ? ` · ${num(p.attempts)} ${p.attempts === 1 ? "tentativa" : "tentativas"}` : ""}
                    </p>
                  </div>
                  <div className="d4-dist-qend">
                    <D4Badge tone={tone} icon={<IconClock aria-hidden />}>
                      Esperando {waitLabel(q.waitingMin)}
                    </D4Badge>
                    <QueueRowActions p={p} q={q} />
                  </div>
                </li>
              );
            })}
          </ul>
          {page > 1 || nextCursor ? (
            <nav className="d4-dist-more" aria-label="Páginas da fila">
              <span className="d4-meta" role="status">
                Página {page}
              </span>
              <span className="d4-dist-pager">
                <button type="button" className="d4-btn" aria-disabled={page <= 1} onClick={() => page > 1 && setPage((n) => n - 1)}>
                  <IconChevronLeft aria-hidden />
                  <span>Anterior</span>
                </button>
                <button type="button" className="d4-btn" aria-disabled={!nextCursor} onClick={goNext}>
                  <span>Próxima</span>
                  <IconChevronRight aria-hidden />
                </button>
              </span>
            </nav>
          ) : null}
        </>
      )}
    </section>
  );
}

function LoadRow({
  r,
  ctx,
  now,
  onEdit,
}: {
  r: DistributionResponsibleDto;
  ctx: DistTabContext;
  now: number;
  onEdit: (r: DistributionResponsibleDto) => void;
}) {
  const name = displayName(r);
  return (
    <li className="d4-dist-ld">
      <PersonAvatar r={r} />
      <div className="d4-dist-ldn">
        <strong>{name}</strong>
        <span className="d4-meta">{[r.type ?? r.email, crmText(r, now)].filter(Boolean).join(" · ")}</span>
      </div>
      <span className="d4-dist-ldq">
        <QueueBar count={r.queueCount} limit={r.queueLimit} />
        <span className="d4-meta d4-dist-num">
          {r.queueCount}/{r.queueLimit}
        </span>
      </span>
      <span className="d4-dist-lds">
        <StatusBadge r={r} />
      </span>
      {ctx.canManage ? (
        <D4Tip label={`Editar ${name}`}>
          <button type="button" className="d4-btn" data-variant="icon" aria-label={`Editar ${name}`} onClick={() => onEdit(r)}>
            <IconPencil aria-hidden />
          </button>
        </D4Tip>
      ) : null}
    </li>
  );
}

function LoadCard({ ctx, now, deptFilter }: { ctx: DistTabContext; now: number; deptFilter: string | null }) {
  const [editing, setEditing] = useState<DistributionResponsibleDto | null>(null);
  const participating = ctx.responsibles.filter((r) => r.participates);
  const groups = [
    ...ctx.departments.map((d) => ({
      key: d.id,
      name: d.name,
      color: d.color,
      people: participating.filter((r) => r.departments?.some((x) => x.id === d.id)),
    })),
    {
      key: "none",
      name: "Sem departamento",
      color: null as string | null,
      people: participating.filter((r) => !r.departments?.length),
    },
  ].filter((g) => g.people.length > 0 && (deptFilter === null || g.key === deptFilter));
  return (
    <section className="d4-scard d4-dist-card" aria-labelledby="d4-dist-l">
      <header className="d4-scard-head">
        <span className="d4-scard-ic" aria-hidden>
          <IconUsers />
        </span>
        <h2 id="d4-dist-l" className="d4-scard-title d4-dist-ctitle">
          Carga da equipe agora
        </h2>
      </header>
      {groups.length === 0 ? (
        <D4State icon={IconUsers} headingLevel={3} title="Ninguém participa da distribuição" text="Adicione consultores na aba Equipe." />
      ) : (
        <ul className="d4-dist-groups">
          {groups.map((g) => (
            <li key={g.key} className="d4-dist-g">
              <div className="d4-dist-gt">
                <DeptTag name={g.name} color={g.color} />
                <span className="d4-meta">
                  {g.people.filter((r) => r.eligible).length} de {g.people.length} elegíveis
                </span>
              </div>
              <ul className="d4-dist-gl">
                {g.people.map((r) => (
                  <LoadRow key={r.userId} r={r} ctx={ctx} now={now} onEdit={setEditing} />
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
      {editing ? (
        <EditResponsibleDialog
          responsible={editing}
          onClose={() => setEditing(null)}
          canEditCoverage={ctx.canOpen}
          onGo={
            ctx.canOpen
              ? (to) => {
                  setEditing(null);
                  if (to === "cobertura") return ctx.goTab("cobertura");
                  ctx.setViewMode(to);
                  ctx.goTab("equipe");
                }
              : undefined
          }
        />
      ) : null}
    </section>
  );
}

function FeedCard({ ctx }: { ctx: DistTabContext }) {
  const logs = useDistributionLogsFeed(true, { pollMs: ctx.paused ? false : 20_000 });
  const items = (logs.data?.items ?? []).slice(0, 10);
  return (
    <section className="d4-scard d4-dist-card" aria-labelledby="d4-dist-f">
      <header className="d4-scard-head">
        <span className="d4-scard-ic" data-d4-tone="info" aria-hidden>
          <IconBolt />
        </span>
        <h2 id="d4-dist-f" className="d4-scard-title d4-dist-ctitle">
          Agora mesmo
        </h2>
        <span className="d4-meta d4-dist-cmeta">Últimos 10 registros</span>
      </header>
      {logs.isLoading ? (
        <D4ListSkeleton rows={3} />
      ) : logs.error ? (
        <D4State
          kind="error"
          icon={IconAlertTriangle}
          headingLevel={3}
          title="Não foi possível carregar"
          text={logs.error.message}
          actions={
            <button type="button" className="d4-btn" onClick={() => void logs.refetch()}>
              Tentar de novo
            </button>
          }
        />
      ) : items.length === 0 ? (
        <p className="d4-meta">Os registros aparecem aqui assim que acontecem.</p>
      ) : (
        <ol className="d4-dist-feed">
          {items.map((l) => (
            <li key={l.id}>
              <time className="d4-meta d4-dist-num" dateTime={l.createdAt}>
                {new Date(l.createdAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}
              </time>
              <span className="d4-dist-fic" data-d4-tone={l.success ? "success" : "warning"} aria-hidden>
                {l.success ? <IconCircleCheck /> : <IconClock />}
              </span>
              <span>
                <strong>{l.contactName ?? l.contactPhone ?? "Contato"}</strong>{" "}
                {l.success
                  ? `foi para ${l.selectedUserName ?? "um responsável"}`
                  : `— ${logResultLabel(l)}`}
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

export function TabAoVivo({ ctx }: { ctx: DistTabContext }) {
  const now = useNow(30_000, ctx.paused);
  const deptFilter = ctx.liveDept ?? null;
  return (
    <div className="d4-ag-body d4-dist-body">
      <Kpis ctx={ctx} now={now} />
      <div className="d4-dist-grid">
        <QueueCard ctx={ctx} now={now} deptFilter={deptFilter} />
        <LoadCard ctx={ctx} now={now} deptFilter={deptFilter} />
      </div>
      <FeedCard ctx={ctx} />
    </div>
  );
}
