"use client";

/**
 * Relatório de destinatários da campanha na nova interface (D4): mesma consulta,
 * filtros, exportação e paginação do relatório clássico, com as peças D4
 * (chips, tabela, selo, avatar, paginação e estado vazio).
 */
import * as React from "react";
import Link from "next/link";
import { IconDownload, IconExternalLink, IconUsers } from "@tabler/icons-react";
import { toast } from "sonner";

import { D4Badge, D4State } from "@/components/crm/d4";
import { D4Avatar } from "@/components/crm/d4/d4-avatar";
import { PaginationGlass } from "@/components/crm/pagination-glass";
import { fetchAllRecipients } from "@/features/campaigns/api";
import { RECIPIENT_META, RECIPIENT_REPORT_FILTERS } from "@/features/campaigns/constants";
import { useCampaignRecipients } from "@/features/campaigns/hooks";
import { recipientReportFilename, recipientsToCsv } from "@/features/campaigns/recipients-report-csv";
import type { RecipientStatus } from "@/features/campaigns/types";
import { fmtDateTimeBR, nf } from "@/features/campaigns/viz";
import { downloadTextCsv } from "@/features/data-io/download-csv";

const PER_PAGE = 25;
const TONE: Record<RecipientStatus, "info" | "success" | "danger" | undefined> = {
  PENDING: undefined,
  SENDING: "info",
  SENT: "success",
  DELIVERED: "success",
  READ: "info",
  FAILED: "danger",
};

export interface CampaignRecipientsD4Props {
  campaignId: string;
  campaignName: string;
  filter: string;
  onFilterChange: (value: string) => void;
  page: number;
  onPageChange: (page: number) => void;
  enabled: boolean;
  counts: { total: number; delivered: number; pending: number; failed: number; sent: number; read: number };
}

export function CampaignRecipientsD4({ campaignId, campaignName, filter, onFilterChange, page, onPageChange, enabled, counts }: CampaignRecipientsD4Props) {
  const [exporting, setExporting] = React.useState(false);
  const q = useCampaignRecipients(campaignId, { status: filter || undefined, page, perPage: PER_PAGE }, enabled);
  const rows = q.data?.items ?? [];
  const total = q.data?.total ?? 0;
  const pages = Math.max(1, q.data?.totalPages ?? 1);
  const countFor = (v: string): number | undefined =>
    v === "" ? counts.total : v === "DELIVERED" ? counts.delivered : v === "PENDING" ? counts.pending : v === "FAILED" ? counts.failed : v === "SENT" ? counts.sent : v === "READ" ? counts.read : undefined;

  const exportReport = async () => {
    setExporting(true);
    try {
      const { items, truncated } = await fetchAllRecipients(campaignId, { status: filter || undefined });
      if (items.length === 0) {
        toast.error("Nenhum destinatário neste filtro para exportar.");
        return;
      }
      downloadTextCsv(recipientReportFilename(campaignName, filter), recipientsToCsv(items));
      toast.success(truncated ? `Relatório exportado com os primeiros ${nf(items.length)} registros.` : `Relatório exportado (${nf(items.length)} destinatários).`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao exportar relatório.");
    } finally {
      setExporting(false);
    }
  };

  return (
    <section className="d4-scard" id="d4-cd-recipients" aria-label="Relatório de destinatários">
      <div className="d4-scard-head">
        <span className="d4-scard-ic" aria-hidden>
          <IconUsers />
        </span>
        <div className="d4-cd-rh">
          <h2 className="d4-cd-h">Relatório de destinatários</h2>
          <p className="d4-meta">Filtre por sucesso, pendentes, erros e demais status.</p>
        </div>
        <button type="button" className="d4-btn d4-cd-hr" disabled={exporting || total === 0} onClick={() => void exportReport()}>
          <IconDownload aria-hidden />
          <span>{exporting ? "Exportando…" : "Exportar CSV"}</span>
        </button>
      </div>
      <div className="d4-ag-filters" role="group" aria-label="Filtrar destinatários por status">
        {RECIPIENT_REPORT_FILTERS.map((f) => {
          const n = countFor(f.value);
          return (
            <button key={f.value || "all"} type="button" className="d4-tchip" aria-pressed={filter === f.value} onClick={() => onFilterChange(f.value)}>
              {f.label} {typeof n === "number" ? <span className="d4-ag-n">{nf(n)}</span> : null}
            </button>
          );
        })}
      </div>
      {q.isLoading ? (
        <p className="d4-ag-hint" role="status">
          Carregando destinatários…
        </p>
      ) : q.isError ? (
        <D4State kind="error" icon={IconUsers} title="Não foi possível carregar os destinatários" text="Tente de novo em instantes." actions={<button type="button" className="d4-btn" onClick={() => void q.refetch()}>Tentar de novo</button>} />
      ) : rows.length === 0 ? (
        <D4State icon={IconUsers} title="Nenhum destinatário" text={counts.total > 0 ? "Nenhum contato com esse status." : "Esta campanha ainda não tem destinatários."} />
      ) : (
        <div className="d4-stbl-wrap" tabIndex={0} role="group" aria-label="Tabela de destinatários">
          <table className="d4-stbl">
            <thead>
              <tr>
                <th scope="col">Contato</th>
                <th scope="col">Telefone</th>
                <th scope="col">Status</th>
                <th scope="col">Erro</th>
                <th scope="col">Enviado em</th>
                <th scope="col">
                  <span className="d4-sr">Abrir lead</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td>
                    <div className="d4-scell">
                      <D4Avatar name={r.contact.name} size="sm" srLabel={false} />
                      <div className="d4-scell-t">
                        <Link href={`/contacts/${r.contact.id}`} className="d4-ag-link">
                          {r.contact.name}
                        </Link>
                        {r.repliedAt ? <D4Badge tone="ai">Respondeu</D4Badge> : null}
                      </div>
                    </div>
                  </td>
                  <td>{r.contact.phone ?? "—"}</td>
                  <td>
                    <D4Badge tone={TONE[r.status]}>{(RECIPIENT_META[r.status] ?? RECIPIENT_META.PENDING).label}</D4Badge>
                  </td>
                  <td title={r.errorMessage ?? undefined}>{r.errorMessage ?? "—"}</td>
                  <td>{fmtDateTimeBR(r.sentAt)}</td>
                  <td className="d4-stbl-act">
                    <Link href={`/contacts/${r.contact.id}`} className="d4-btn" data-variant="icon" aria-label={`Abrir lead ${r.contact.name}`} title="Abrir lead">
                      <IconExternalLink aria-hidden />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {pages > 1 ? (
        <PaginationGlass
          variant="d4"
          total={total}
          entityLabel="destinatários"
          page={page}
          lastPage={pages}
          canPrev={page > 1}
          canNext={page < pages}
          onPrev={() => onPageChange(Math.max(1, page - 1))}
          onNext={() => onPageChange(Math.min(pages, page + 1))}
          perPage={PER_PAGE}
        />
      ) : null}
    </section>
  );
}
