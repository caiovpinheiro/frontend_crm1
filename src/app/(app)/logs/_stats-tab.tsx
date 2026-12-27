"use client";

/** Logs › Estatísticas: carregando, falha, sem dados ou o painel com os dados da API. */
import { IconClipboardList } from "@tabler/icons-react";
import type { UseQueryResult } from "@tanstack/react-query";

import { D4State } from "@/components/crm/d4";
import { EmptyState } from "@/components/crm/empty-state";
import { Button } from "@/components/ui/button";
import { ActivityStatsError, type ActivityStats } from "@/features/activity-feed/use-activity-stats";
import { LogsStatsPanel } from "./_stats-panel";

const EMPTY_TEXT = "Não há eventos no período escolhido.";
const ERROR_TITLE = "Não foi possível carregar as estatísticas";

/** Caixa do estado vazio da lista de eventos na interface clássica. */
const CLASSIC_EMPTY_BOX =
  "flex-1 rounded-[var(--radius-xl)] border border-[var(--glass-border)] bg-[var(--glass-bg-strong)] backdrop-blur-md shadow-[var(--glass-shadow)]";

export function LogsStatsTab({
  query,
  d4,
}: {
  query: Pick<UseQueryResult<ActivityStats>, "data" | "error" | "isError" | "refetch">;
  d4: boolean;
}) {
  const { data: stats, error, isError, refetch } = query;

  let body: React.ReactNode;
  if (stats && stats.totals.total > 0) {
    body = <LogsStatsPanel stats={stats} d4={d4} />;
  } else if (stats) {
    body = d4 ? (
      <div className="d4-scard">
        <D4State title="Sem dados" text={EMPTY_TEXT} />
      </div>
    ) : (
      <div className={CLASSIC_EMPTY_BOX}>
        <EmptyState icon={<IconClipboardList size={28} />} title="Sem dados" description={EMPTY_TEXT} />
      </div>
    );
  } else if (isError) {
    // Sem acesso pelo papel: repetir não muda o resultado, então não há "Tentar de novo".
    const denied = error instanceof ActivityStatsError && error.status === 403;
    const text =
      denied
        ? "Só administradores e gestores veem as estatísticas."
        : "Tente de novo em alguns instantes.";
    const retry = () => void refetch();
    body = d4 ? (
      <div className="d4-scard">
        <D4State
          kind="error"
          title={ERROR_TITLE}
          text={text}
          actions={
            denied ? undefined : (
              <button type="button" className="d4-btn" onClick={retry}>
                Tentar de novo
              </button>
            )
          }
        />
      </div>
    ) : (
      <div
        role="alert"
        className="flex flex-col items-center gap-3 rounded-[var(--radius-xl)] border border-[var(--color-danger)]/20 bg-[color-mix(in_srgb,var(--color-danger)_8%,transparent)] p-6 text-center font-body text-[13px] text-[var(--text-primary)]"
      >
        <p>
          <strong>{ERROR_TITLE}.</strong> {text}
        </p>
        {!denied && (
          <Button type="button" size="sm" onClick={retry}>
            Tentar de novo
          </Button>
        )}
      </div>
    );
  } else {
    body = <div className="min-h-[12rem]" aria-busy="true" aria-label="Carregando estatísticas" />;
  }

  return <div className="flex flex-col">{body}</div>;
}
