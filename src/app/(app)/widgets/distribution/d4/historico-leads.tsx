"use client";

import { LeadsDistributionView } from "../leads-view";
import type { DistTabContext } from "./tabs";

/** Provisório até o item (d): a tela clássica do histórico de Por Leads. */
export function HistoricoLeads({ ctx }: { ctx: DistTabContext }) {
  return (
    <div className="d4-ag-body d4-dist-body">
      <LeadsDistributionView canManage={ctx.canManage} view="tabela" pane="history" from={ctx.period.from} to={ctx.period.to} search="" />
    </div>
  );
}
