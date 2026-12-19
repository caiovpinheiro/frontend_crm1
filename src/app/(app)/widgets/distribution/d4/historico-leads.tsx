"use client";

/**
 * Histórico no modo Por Leads: atribuições do rodízio (com filtro de consultor, busca,
 * período e "Carregar mais") e ranking. Mesmos hooks e mesmas regras de busca da clássica.
 */
import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { IconSearch, IconTrophy, IconUserCheck } from "@tabler/icons-react";

import { D4Avatar, D4Select, D4State } from "@/components/crm/d4";
import { useLeadsHistory, useLeadsParticipants, useLeadsStats } from "@/features/distribution/leads-hooks";

import { departmentLabel, formatDateTime } from "../leads-view";
import { PeriodFields, num } from "./dist-parts";
import { LeadsKpis, useLeadsFilters } from "./leads-parts";
import type { DistTabContext } from "./tabs";

type Pane = "history" | "ranking";

export function HistoricoLeads({ ctx }: { ctx: DistTabContext }) {
  const searchParams = useSearchParams();
  const [pane, setPane] = useState<Pane>(searchParams?.get("pane") === "ranking" ? "ranking" : "history");
  const [userId, setUserId] = useState("");
  const [search, setSearch] = useState("");
  const participants = useLeadsParticipants().data?.participants;
  const filters = useLeadsFilters(ctx.period, userId);
  const statsQ = useLeadsStats(filters);
  const historyQ = useLeadsHistory(filters);

  const people = useMemo(() => participants ?? [], [participants]);
  const deptsByUser = useMemo(() => new Map(people.map((p) => [p.userId, p.departments ?? []])), [people]);
  const needle = search.trim().toLocaleLowerCase("pt-BR");
  const stats = statsQ.data;
  const ranking = useMemo(() => {
    const list = stats?.ranking ?? [];
    if (!needle) return list;
    return list.filter((r) =>
      [r.name, r.userId, departmentLabel(deptsByUser.get(r.userId))].filter(Boolean).join(" ").toLocaleLowerCase("pt-BR").includes(needle),
    );
  }, [stats?.ranking, needle, deptsByUser]);
  const items = useMemo(() => historyQ.data?.pages.flatMap((p) => p.items) ?? [], [historyQ.data]);
  const total = historyQ.data?.pages[0]?.total ?? 0;
  const visible = useMemo(() => {
    if (!needle) return items;
    return items.filter((i) =>
      [i.leadLabel, i.userName, i.userId, departmentLabel(deptsByUser.get(i.userId))].filter(Boolean).join(" ").toLocaleLowerCase("pt-BR").includes(needle),
    );
  }, [items, needle, deptsByUser]);

  return (
    <div className="d4-ag-body d4-dist-body">
      <LeadsKpis period={ctx.period} userId={userId} />
      <div className="d4-ag-tools d4-dist-tools">
        <div className="d4-seg d4-dist-pres" role="group" aria-label="Visão do histórico">
          <button type="button" className="d4-seg-item" aria-pressed={pane === "history"} onClick={() => setPane("history")}>
            Atribuições
          </button>
          <button type="button" className="d4-seg-item" aria-pressed={pane === "ranking"} onClick={() => setPane("ranking")}>
            Ranking
          </button>
        </div>
        <label className="d4-search d4-ag-search">
          <IconSearch aria-hidden />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar lead ou consultor"
            aria-label="Buscar por lead, consultor ou departamento"
            autoComplete="off"
          />
        </label>
        <D4Select
          className="d4-sel-sm"
          aria-label="Consultor"
          value={userId}
          onValueChange={setUserId}
          searchable={people.length > 6}
          searchPlaceholder="Buscar consultor…"
          options={[
            { value: "", label: "Todos os consultores" },
            ...people.map((p) => ({ value: p.userId, label: p.name ?? p.email ?? p.userId })),
          ]}
        />
      </div>
      <div className="d4-ag-tools d4-dist-tools" data-d4-extra>
        <PeriodFields period={ctx.period} onChange={ctx.setPeriod} />
        <span className="d4-tk-spacer" />
        <span className="d4-meta">{pane === "ranking" ? "Quem mais recebeu leads no período selecionado." : "Atribuições do rodízio no período selecionado."}</span>
      </div>

      <section className="d4-scard d4-dist-card" aria-label={pane === "ranking" ? "Ranking" : "Atribuições do rodízio"}>
        {pane === "ranking" ? (
          !stats || stats.ranking.length === 0 ? (
            <D4State icon={IconTrophy} headingLevel={3} title="Nenhuma distribuição no período" text="Quando o rodízio atribuir leads, o ranking aparece aqui." />
          ) : ranking.length === 0 ? (
            <D4State icon={IconTrophy} headingLevel={3} title="Nenhum consultor encontrado" text="Ajuste a busca para ver outros nomes no ranking." />
          ) : (
            <ol className="d4-dist-rank">
              {ranking.map((r, i) => (
                <li key={r.userId}>
                  <span className="d4-dist-pos" data-first={i === 0 ? "" : undefined}>
                    {i + 1}
                  </span>
                  <D4Avatar name={r.name ?? r.userId} size="sm" srLabel={false} />
                  <span className="d4-dist-whon">
                    <strong>{r.name ?? r.userId}</strong>
                    <span className="d4-meta">{departmentLabel(deptsByUser.get(r.userId))}</span>
                  </span>
                  <span className="d4-dist-fnum">
                    {num(r.count)} <span className="d4-meta">leads</span>
                  </span>
                </li>
              ))}
            </ol>
          )
        ) : historyQ.isLoading ? (
          <p className="d4-meta" role="status">
            Carregando…
          </p>
        ) : items.length === 0 ? (
          <D4State icon={IconUserCheck} headingLevel={3} title="Nenhuma distribuição encontrada" text="Ajuste o período ou o consultor para ver outros registros." />
        ) : visible.length === 0 ? (
          <D4State icon={IconSearch} headingLevel={3} title="Nenhum resultado na busca" text="Ajuste a pesquisa para ver outras atribuições." />
        ) : (
          <>
            <ul className="d4-dist-log">
              {visible.map((i) => (
                <li key={i.id} className="d4-dist-lg">
                  <div className="d4-dist-lgb" data-static="">
                    <time className="d4-meta d4-dist-num d4-dist-lgt" dateTime={i.createdAt}>
                      {formatDateTime(i.createdAt)}
                    </time>
                    <span className="d4-dist-lgm">
                      <span className="d4-dist-lgl1">
                        <strong>{i.leadLabel ?? "Lead"}</strong>
                        <span className="d4-meta" aria-hidden>
                          →
                        </span>
                        <span className="d4-dist-lgto">
                          <D4Avatar name={i.userName ?? i.userId} size="xs" srLabel={false} />
                          <span className="d4-sr">foi para </span>
                          {i.userName ?? i.userId}
                        </span>
                      </span>
                      <span className="d4-dist-lgl2">
                        <span className="d4-meta">{departmentLabel(deptsByUser.get(i.userId))}</span>
                        <span className="d4-meta">· posição {i.slotIndex + 1}</span>
                      </span>
                    </span>
                  </div>
                </li>
              ))}
            </ul>
            <div className="d4-dist-more">
              <span className="d4-meta" role="status">
                {num(visible.length)} de {num(total)} {total === 1 ? "distribuição" : "distribuições"}
              </span>
              {historyQ.hasNextPage ? (
                <button type="button" className="d4-btn" onClick={() => void historyQ.fetchNextPage()} aria-disabled={historyQ.isFetchingNextPage || undefined}>
                  {historyQ.isFetchingNextPage ? "Carregando…" : "Carregar mais"}
                </button>
              ) : null}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
