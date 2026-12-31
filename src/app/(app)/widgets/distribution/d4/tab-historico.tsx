"use client";

/**
 * Aba "Histórico" (modo Inteligente): os logs de distribuição com as mesmas regras
 * de busca, filtro, rótulos e paginação da clássica (`logs-filter.ts`), lista no
 * visual da D4 e detalhes por linha (departamento, motivo técnico, origem, ID,
 * "Abrir conversa"). No modo Por Leads entra o histórico/ranking do rodízio.
 */
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  IconAlertTriangle,
  IconCaretRightFilled,
  IconCircleCheck,
  IconClock,
  IconExternalLink,
  IconHistory,
  IconSearch,
  IconX,
} from "@tabler/icons-react";

import { D4Avatar, D4Badge, D4Select, D4State } from "@/components/crm/d4";
import { D4PendingBadge } from "@/components/crm/d4/d4-pending-badge";
import { PaginationGlass } from "@/components/crm/pagination-glass";
import { inboxConversationHref } from "@/features/distribution/access";
import { useDistributionDepartmentStats, useDistributionLogs } from "@/features/distribution/hooks";
import {
  filterDistributionLogs,
  fmtDateTime,
  logDepartmentOptions,
  logOrigins,
  logResultLabel,
  type LogResultFilter,
} from "@/features/distribution/logs-filter";
import type { DistributionLog } from "@/features/distribution/api";
import { D4ListSkeleton } from "@/components/crm/d4/d4-skeleton";

import { HistoricoLeads } from "./historico-leads";
import { DeptTag, PeriodFields, num, originLabel } from "./dist-parts";
import type { DistTabContext } from "./tabs";

function LogRow({ log, ctx, expanded, onToggle }: { log: DistributionLog; ctx: DistTabContext; expanded: boolean; onToggle: () => void }) {
  const who = log.selectedUserName ?? (log.success ? "Responsável" : null);
  const contact = log.contactName || log.contactPhone || "Atendimento";
  const deptColor = ctx.departments.find((d) => d.id === log.departmentId)?.color;
  const panelId = `d4-dist-lg-${log.id}`;
  return (
    <li className="d4-dist-lg" data-open={expanded ? "" : undefined}>
      <div className="d4-dist-lgb d4-stbl-fr">
        <time className="d4-meta d4-dist-num d4-dist-lgt" dateTime={log.createdAt}>
          {fmtDateTime(log.createdAt)}
        </time>
        <span className="d4-dist-lgm">
          <span className="d4-dist-lgl1">
            <strong>{contact}</strong>
            {log.contactName && log.contactPhone ? <span className="d4-meta">{log.contactPhone}</span> : null}
            {log.conversationNumber ? <span className="d4-meta">#{log.conversationNumber}</span> : null}
            {log.success ? (
              <>
                <span className="d4-meta" aria-hidden>
                  →
                </span>
                <span className="d4-dist-lgto">
                  <D4Avatar name={who ?? "?"} size="xs" srLabel={false} />
                  <span className="d4-sr">foi para </span>
                  {who}
                </span>
              </>
            ) : null}
          </span>
          <span className="d4-dist-lgl2">
            <D4Badge tone={log.success ? "success" : "warning"} icon={log.success ? <IconCircleCheck aria-hidden /> : <IconClock aria-hidden />}>
              {logResultLabel(log)}
            </D4Badge>
            {log.departmentName ? <DeptTag name={log.departmentName} color={deptColor} /> : <span className="d4-meta">Sem departamento</span>}
            {log.triggerSource ? <span className="d4-meta">· {originLabel(log.triggerSource)}</span> : null}
          </span>
          <button
            type="button"
            className="d4-dist-link d4-dist-lgsee"
            aria-expanded={expanded}
            aria-controls={expanded ? panelId : undefined}
            aria-label={`Ver detalhes de ${contact}`}
            onClick={onToggle}
          >
            <IconCaretRightFilled aria-hidden />
            Ver detalhes
          </button>
        </span>
      </div>
      {expanded ? (
        <div id={panelId} className="d4-dist-lgd">
          <dl className="d4-dist-tech">
            <div>
              <dt>Departamento</dt>
              <dd>{log.departmentName || "Sem departamento"}</dd>
            </div>
            <div>
              <dt>Motivo técnico</dt>
              <dd>
                <code>{log.reason}</code>
              </dd>
            </div>
            <div>
              <dt>Origem</dt>
              <dd>{originLabel(log.triggerSource) || "—"}</dd>
            </div>
            <div>
              <dt>ID do registro</dt>
              <dd>
                <code>{log.id}</code>
              </dd>
            </div>
          </dl>
          {log.conversationId ? (
            <Link href={inboxConversationHref(log.conversationNumber, log.conversationId)} className="d4-btn">
              <span>Abrir conversa</span>
              <IconExternalLink aria-hidden />
            </Link>
          ) : (
            <p className="d4-meta">Conversa não vinculada.</p>
          )}
        </div>
      ) : null}
    </li>
  );
}

function SmartHistorico({ ctx }: { ctx: DistTabContext }) {
  const q = useDistributionLogs(true);
  const deptStatsQ = useDistributionDepartmentStats(true);
  const items = useMemo(() => q.data?.pages.flatMap((p) => p.items) ?? [], [q.data]);
  const deptStats = useMemo(() => deptStatsQ.data?.departments ?? [], [deptStatsQ.data]);
  const [search, setSearch] = useState("");
  const [result, setResult] = useState<LogResultFilter>("all");
  const [origin, setOrigin] = useState("all");
  const [department, setDepartment] = useState("all");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(25);
  const { from: dateFrom, to: dateTo } = ctx.period;

  const origins = useMemo(() => logOrigins(items), [items]);
  const deptOptions = useMemo(() => logDepartmentOptions(deptStats, items), [deptStats, items]);
  const filtered = useMemo(
    () => filterDistributionLogs(items, { search, result, origin, department, dateFrom, dateTo }),
    [items, search, result, origin, department, dateFrom, dateTo],
  );
  const filterKey = `${search}|${result}|${origin}|${department}|${dateFrom}|${dateTo}|${perPage}`;
  const [seenKey, setSeenKey] = useState(filterKey);
  if (seenKey !== filterKey) {
    setSeenKey(filterKey);
    setPage(1);
  }
  const paged = useMemo(() => filtered.slice((page - 1) * perPage, page * perPage), [filtered, page, perPage]);

  // Mesma regra da clássica: a página só está cheia depois de buscar mais registros do servidor.
  const { fetchNextPage, hasNextPage, isFetchingNextPage } = q;
  useEffect(() => {
    if (paged.length >= perPage || !hasNextPage || isFetchingNextPage) return;
    void fetchNextPage();
  }, [paged.length, perPage, hasNextPage, isFetchingNextPage, fetchNextPage]);

  const lastPage = Math.max(1, Math.ceil(filtered.length / perPage));
  const hasFilters = !!(search.trim() || result !== "all" || origin !== "all" || department !== "all" || dateFrom || dateTo);
  const clear = () => {
    setSearch("");
    setResult("all");
    setOrigin("all");
    setDepartment("all");
    ctx.setPeriod({ from: "", to: "" });
  };
  const visibleStats = department === "all" ? deptStats : deptStats.filter((r) => (r.departmentId ?? "__none__") === department);

  return (
    <div className="d4-ag-body d4-dist-body">
      <div className="d4-ag-tools d4-dist-tools">
        <label className="d4-search d4-ag-search">
          <IconSearch aria-hidden />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar contato ou número"
            aria-label="Buscar por contato, telefone, responsável ou departamento"
            autoComplete="off"
          />
        </label>
        <D4Select
          className="d4-sel-sm"
          aria-label="Resultado"
          value={result}
          onValueChange={(v) => setResult(v as LogResultFilter)}
          options={[
            { value: "all", label: "Todos os resultados" },
            { value: "success", label: "Distribuídas" },
            { value: "failure", label: "Sem responsável" },
          ]}
        />
        <D4Select
          className="d4-sel-sm"
          aria-label="Departamento"
          value={department}
          onValueChange={setDepartment}
          options={[{ value: "all", label: "Todos os departamentos" }, ...deptOptions.map((o) => ({ value: o.value, label: o.label }))]}
        />
        <span className="d4-dist-pend">
          <D4Select
            className="d4-sel-sm"
            aria-label="Consultor"
            value="all"
            disabled
            onValueChange={() => undefined}
            options={[{ value: "all", label: "Todos os consultores" }]}
          />
          <D4PendingBadge title="Ainda não dá para filtrar por consultor: o histórico chega aos poucos, e o filtro esconderia registros que ainda não vieram." />
        </span>
        <D4Select
          className="d4-sel-sm"
          aria-label="Origem"
          value={origin}
          onValueChange={setOrigin}
          options={[{ value: "all", label: "Todas as origens" }, ...origins.map((o) => ({ value: o, label: originLabel(o) }))]}
        />
        <PeriodFields period={ctx.period} onChange={ctx.setPeriod} />
        {hasFilters ? (
          <button type="button" className="d4-btn" onClick={clear}>
            <IconX aria-hidden />
            <span>Limpar filtros</span>
          </button>
        ) : null}
        <span className="d4-tk-spacer" />
        {!q.isLoading && items.length > 0 ? (
          <span className="d4-meta" role="status">
            {num(filtered.length)} de {num(items.length)} {items.length === 1 ? "registro" : "registros"}
            {hasNextPage ? " carregados" : ""}
          </span>
        ) : null}
      </div>

      <section className="d4-scard" aria-label="Registros de distribuição">
        {visibleStats.length > 0 ? (
          <div className="d4-dist-chips" role="group" aria-label="Filtrar pelos números do departamento">
            {visibleStats.map((row) => {
              const key = row.departmentId ?? "__none__";
              const active = department === key;
              return (
                <button key={key} type="button" className="d4-dist-chip" aria-pressed={active} onClick={() => setDepartment(active ? "all" : key)}>
                  <strong>{row.departmentName}</strong>
                  <span className="d4-meta d4-dist-num">
                    {num(row.distributed)} distribuídas
                    {row.distributedByAi > 0 ? ` · ${num(row.distributedByAi)} IA` : ""} · {num(row.pending)} aguardando
                  </span>
                </button>
              );
            })}
          </div>
        ) : null}
        {q.isLoading ? (
          <D4ListSkeleton rows={6} label="Carregando os registros…" />
        ) : q.error ? (
          <D4State
            kind="error"
            icon={IconAlertTriangle}
            headingLevel={3}
            title="Não foi possível carregar o histórico"
            text={q.error instanceof Error ? q.error.message : "Erro ao carregar logs."}
            actions={
              <button type="button" className="d4-btn" onClick={() => void q.refetch()}>
                Tentar de novo
              </button>
            }
          />
        ) : items.length === 0 ? (
          <D4State icon={IconHistory} headingLevel={3} title="Nenhuma distribuição registrada" text="Assim que a Distribuição Inteligente rodar, o histórico aparece aqui." />
        ) : filtered.length === 0 ? (
          <D4State
            icon={IconHistory}
            headingLevel={3}
            title="Nada com esses filtros"
            text="Mude o resultado, o departamento ou o período para ver outros registros."
            actions={
              <button type="button" className="d4-btn" onClick={clear}>
                <IconX aria-hidden />
                <span>Limpar filtros</span>
              </button>
            }
          />
        ) : (
          <ul className="d4-dist-log d4-stbl-fl">
            {paged.map((l) => (
              <LogRow key={l.id} log={l} ctx={ctx} expanded={expandedId === l.id} onToggle={() => setExpandedId(expandedId === l.id ? null : l.id)} />
            ))}
          </ul>
        )}
      </section>

      {filtered.length > 0 ? (
        <PaginationGlass
          variant="d4"
          label={`${paged.length} ${paged.length === 1 ? "registro" : "registros"} · página ${page}`}
          page={page}
          canPrev={page > 1}
          canNext={page < lastPage || !!hasNextPage}
          onPrev={() => setPage((p) => Math.max(1, p - 1))}
          onNext={() => setPage((p) => p + 1)}
          perPage={perPage}
          onPerPageChange={setPerPage}
          totalCapped={!!hasNextPage}
        />
      ) : null}
    </div>
  );
}

export function TabHistorico({ ctx }: { ctx: DistTabContext }) {
return ctx.viewMode === "leads" ? <HistoricoLeads ctx={ctx} /> : <SmartHistorico ctx={ctx} />;
}
