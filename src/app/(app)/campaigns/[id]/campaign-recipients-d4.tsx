"use client";

/**
 * Seção "Contatos" do detalhe da campanha na nova interface (D4) — protótipo d4-m2.js
 * `vCampaign` (people): mesma consulta, exportação e paginação do relatório clássico.
 * Chips Todos, Responderam, Lidos, Falhas (e Na fila, quando há) e, depois deles, os outros
 * filtros da interface atual: Sucesso (entregue) e Enviados. "Responderam" e
 * "Ver conversa" ficam desligados: a API não filtra por resposta nem devolve a conversa.
 */
import * as React from "react";
import Link from "next/link";
import { IconAlertCircle, IconCheck, IconChecks, IconDownload, IconHourglass, IconMessage2, IconSend, IconUsers, type Icon } from "@tabler/icons-react";
import { toast } from "sonner";

import { D4Badge, D4State } from "@/components/crm/d4";
import { D4Avatar } from "@/components/crm/d4/d4-avatar";
import { PaginationGlass } from "@/components/crm/pagination-glass";
import { fetchAllRecipients } from "@/features/campaigns/api";
import { RECIPIENT_META } from "@/features/campaigns/constants";
import { useCampaignRecipients } from "@/features/campaigns/hooks";
import { recipientReportFilename, recipientsToCsv } from "@/features/campaigns/recipients-report-csv";
import type { RecipientStatus } from "@/features/campaigns/types";
import { nf } from "@/features/campaigns/viz";
import { downloadTextCsv } from "@/features/data-io/download-csv";
import { formatPhoneDisplay } from "@/lib/phone";
import { D4ListSkeleton } from "@/components/crm/d4/d4-skeleton";

const PER_PAGE = 25;

/** "05/12 10:02" como no protótipo; ano só quando não é o atual ("05/12/2025 10:02"). */
export function shortWhen(iso: string | null | undefined, now = new Date()): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  const p = (n: number) => String(n).padStart(2, "0");
  const day = `${p(d.getDate())}/${p(d.getMonth() + 1)}${d.getFullYear() === now.getFullYear() ? "" : `/${d.getFullYear()}`}`;
  return `${day} ${p(d.getHours())}:${p(d.getMinutes())}`;
}
/** Selo de status com ícone, como o protótipo (RST): ✓✓ lido, ✓ entregue, envio, falha e na fila. */
const STATUS_UI: Record<RecipientStatus, { tone: "info" | "success" | "danger" | undefined; icon: Icon }> = {
  PENDING: { tone: undefined, icon: IconHourglass },
  SENDING: { tone: "info", icon: IconSend },
  SENT: { tone: undefined, icon: IconSend },
  DELIVERED: { tone: undefined, icon: IconCheck },
  READ: { tone: "info", icon: IconChecks },
  FAILED: { tone: "danger", icon: IconAlertCircle },
};

function StatusChip({ status }: { status: RecipientStatus }) {
  const ui = STATUS_UI[status] ?? STATUS_UI.PENDING;
  const Ic = ui.icon;
  return (
    <D4Badge tone={ui.tone} icon={<Ic aria-hidden />}>
      {(RECIPIENT_META[status] ?? RECIPIENT_META.PENDING).label}
    </D4Badge>
  );
}

export interface CampaignRecipientsD4Props {
  campaignId: string;
  campaignName: string;
  filter: string;
  onFilterChange: (value: string) => void;
  page: number;
  onPageChange: (page: number) => void;
  enabled: boolean;
  counts: { total: number; delivered: number; pending: number; failed: number; sent: number; read: number; replied?: number };
}

export function CampaignRecipientsD4({ campaignId, campaignName, filter, onFilterChange, page, onPageChange, enabled, counts }: CampaignRecipientsD4Props) {
  const [exporting, setExporting] = React.useState(false);
  const q = useCampaignRecipients(campaignId, { status: filter || undefined, page, perPage: PER_PAGE }, enabled);
  const rows = q.data?.items ?? [];
  const total = q.data?.total ?? 0;
  const pages = Math.max(1, q.data?.totalPages ?? 1);
  const chips: { value: string; label: string; n: number; off?: boolean }[] = [
    { value: "", label: "Todos", n: counts.total },
    { value: "replied", label: "Responderam", n: counts.replied ?? 0, off: true },
    { value: "READ", label: "Lidos", n: counts.read },
    { value: "FAILED", label: "Falhas", n: counts.failed },
    ...(counts.pending > 0 ? [{ value: "PENDING", label: "Na fila", n: counts.pending }] : []),
    { value: "DELIVERED", label: "Sucesso", n: counts.delivered },
    { value: "SENT", label: "Enviados", n: counts.sent },
  ];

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
    <section className="d4-scard" id="d4-cd-recipients" aria-labelledby="d4-cd-people-t">
      <div className="d4-scard-head">
        <span className="d4-scard-ic" aria-hidden>
          <IconUsers />
        </span>
        <h2 className="d4-cd-h" id="d4-cd-people-t">
          Contatos
        </h2>
        <span className="d4-meta d4-cd-hr">
          Mostrando {nf(rows.length)} de {nf(counts.total)}
        </span>
      </div>
      <div className="d4-ag-filters d4-cd-chips" role="group" aria-label="Filtrar contatos por status">
        {chips.map((f) => (
          <button
            key={f.value || "all"}
            type="button"
            className="d4-tchip"
            aria-pressed={!f.off && filter === f.value}
            disabled={f.off}
            title={f.off ? "Dado pendente: ainda não dá para filtrar quem respondeu." : undefined}
            onClick={() => onFilterChange(f.value)}
          >
            {f.label} <span className="d4-ag-n">{nf(f.n)}</span>
          </button>
        ))}
        <button type="button" className="d4-btn d4-cd-hr" disabled={exporting || total === 0} onClick={() => void exportReport()}>
          <IconDownload aria-hidden />
          <span>{exporting ? "Exportando…" : "Exportar CSV"}</span>
        </button>
      </div>
      {q.isLoading ? (
        <D4ListSkeleton rows={6} label="Carregando contatos…" />
      ) : q.isError ? (
        <D4State kind="error" icon={IconUsers} title="Não foi possível carregar os contatos" text="Tente de novo em instantes." actions={<button type="button" className="d4-btn" onClick={() => void q.refetch()}>Tentar de novo</button>} />
      ) : rows.length === 0 ? (
        <D4State icon={IconUsers} title="Nenhum contato neste filtro" text={counts.total > 0 ? "Nenhum contato com esse status." : "Esta campanha ainda não tem destinatários."} />
      ) : (
        <div className="d4-stbl-wrap" tabIndex={0} role="group" aria-label="Contatos da campanha">
          <table className="d4-stbl d4-cd-people">
            <caption className="d4-sr">Contatos da campanha e status de entrega</caption>
            <thead>
              <tr>
                <th scope="col">Contato</th>
                <th scope="col">Status</th>
                <th scope="col">Atualizado</th>
                <th scope="col">
                  <span className="d4-sr">Ações</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="d4-stbl-main">
                    <div className="d4-scell">
                      <D4Avatar name={r.contact.name} size="md" srLabel={false} />
                      <div className="d4-scell-t">
                        <Link href={`/contacts/${r.contact.id}`} className="d4-scell-name d4-ag-link">
                          {r.contact.name}
                        </Link>
                        <span className="d4-meta">{formatPhoneDisplay(r.contact.phone) || "—"}</span>
                      </div>
                    </div>
                  </td>
                  <td data-label="Status">
                    <div className="d4-cd-st">
                      {r.repliedAt ? (
                        <D4Badge tone="success" icon={<IconMessage2 aria-hidden />}>
                          Respondeu
                        </D4Badge>
                      ) : (
                        <StatusChip status={r.status} />
                      )}
                      {r.errorMessage ? (
                        <span className="d4-meta" title={r.errorMessage}>
                          {r.errorMessage}
                        </span>
                      ) : null}
                    </div>
                  </td>
                  <td className="d4-cd-when" data-label="Atualizado">{shortWhen(r.repliedAt ?? r.readAt ?? r.deliveredAt ?? r.sentAt)}</td>
                  <td className="d4-stbl-act d4-stbl-top">
                    {r.repliedAt ? (
                      <button type="button" className="d4-btn" data-variant="ghost" disabled title="Dado pendente: ainda não recebemos qual é a conversa da resposta.">
                        Ver conversa
                      </button>
                    ) : (
                      <Link href={`/contacts/${r.contact.id}`} className="d4-btn" data-variant="ghost">
                        Abrir contato
                      </Link>
                    )}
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
          entityLabel="contatos"
          page={page}
          lastPage={pages}
          canPrev={page > 1}
          canNext={page < pages}
          onPrev={() => onPageChange(Math.max(1, page - 1))}
          onNext={() => onPageChange(Math.min(pages, page + 1))}
          perPage={PER_PAGE}
          sticky={false}
        />
      ) : null}
    </section>
  );
}
