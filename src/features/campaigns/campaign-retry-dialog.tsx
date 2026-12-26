"use client";

/**
 * "Refazer erros" da campanha: mostra os erros por motivo (o que adianta
 * reenviar e o que não), põe a tag "ERRO · <nome> · dd/mm" em quem pode
 * receber de novo e abre a nova campanha já com essa tag como público.
 * Quando a mensagem do reenvio é entregue, o backend tira a tag do contato.
 */
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { IconRefresh } from "@tabler/icons-react";
import { toast } from "sonner";

import { ButtonGlass } from "@/components/crm/button-glass";
import { FILTER_OPTIONS_QUERY_KEY } from "@/components/pipeline/kanban-filters/use-filter-options";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

import { createCampaignRetryTag, fetchCampaignRetrySummary } from "./api";
import { nf } from "./viz";

/** `d4Label`: na nova interface (D4) vira o botão compacto do protótipo ("Reenviar para falhas (N)"); a ação é a mesma. */
export function CampaignRetryButton({ campaignId, d4Label }: { campaignId: string; d4Label?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      {d4Label ? (
        <button type="button" className="d4-btn d4-cd-retry" onClick={() => setOpen(true)}>
          <IconRefresh aria-hidden="true" />
          <span>{d4Label}</span>
        </button>
      ) : (
        <ButtonGlass type="button" variant="glass" onClick={() => setOpen(true)} className="mt-4 w-full">
          <IconRefresh size={15} aria-hidden="true" />
          Refazer erros
        </ButtonGlass>
      )}
      {open ? <CampaignRetryDialog campaignId={campaignId} open={open} onOpenChange={setOpen} /> : null}
    </>
  );
}

function CampaignRetryDialog({
  campaignId,
  open,
  onOpenChange,
}: {
  campaignId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const summary = useQuery({
    queryKey: ["campaigns", "retry", campaignId],
    queryFn: () => fetchCampaignRetrySummary(campaignId),
  });
  const prepare = useMutation({
    mutationFn: () => createCampaignRetryTag(campaignId),
    onSuccess: (res) => {
      // A tag nova precisa aparecer no seletor de tags da nova campanha.
      void queryClient.invalidateQueries({ queryKey: FILTER_OPTIONS_QUERY_KEY });
      toast.success(`Tag "${res.tagName}" aplicada em ${nf(res.tagged)} contatos.`);
      const qs = new URLSearchParams({
        retryOf: campaignId,
        retryTagId: res.tagId,
        retryName: summary.data?.campaign.name ?? "",
      });
      router.push(`/campaigns/new?${qs.toString()}`);
    },
    onError: (err) =>
      toast.error(err instanceof Error ? err.message : "Erro ao preparar o reenvio."),
  });

  const data = summary.data;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="lg">
        <div className="pr-8">
          <DialogTitle className="text-[16px]">Refazer erros da campanha</DialogTitle>
          <DialogDescription className="mt-0.5 text-[12.5px]">
            Os contatos que podem receber de novo ganham uma tag e entram numa nova campanha.
            Quando a mensagem nova for entregue, a tag sai do contato.
          </DialogDescription>
        </div>
        <DialogClose />

        {summary.isLoading ? (
          <p className="py-6 text-sm text-muted-foreground">Carregando erros…</p>
        ) : summary.isError || !data ? (
          <p className="py-6 text-sm text-destructive">
            {summary.error instanceof Error ? summary.error.message : "Erro ao carregar os erros."}
          </p>
        ) : (
          <div className="mt-4 flex flex-col gap-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-border p-3">
                <p className="text-xs text-muted-foreground">Vão para o reenvio</p>
                <p className="mt-1 text-xl font-bold tabular-nums">{nf(data.retryableCount)}</p>
              </div>
              <div className="rounded-xl border border-border p-3">
                <p className="text-xs text-muted-foreground">Ficam de fora</p>
                <p className="mt-1 text-xl font-bold tabular-nums text-muted-foreground">
                  {nf(data.blockedCount)}
                </p>
              </div>
            </div>

            <div className="flex max-h-[40vh] flex-col gap-2 overflow-y-auto">
              {data.reasons.map((r) => (
                <div
                  key={`${r.code ?? ""}:${r.reason}`}
                  className="flex items-start justify-between gap-3 rounded-lg bg-[var(--glass-bg-overlay)] px-3 py-2 text-sm"
                >
                  <div className="min-w-0">
                    <p className="text-[var(--text-primary)]">{r.reason}</p>
                    {r.action ? <p className="mt-0.5 text-xs text-muted-foreground">{r.action}</p> : null}
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <span className="text-xs font-bold tabular-nums">{nf(r.count)}</span>
                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 text-[11px] font-semibold",
                        r.retryable
                          ? "bg-emerald-500/10 text-emerald-600"
                          : "bg-destructive/10 text-destructive",
                      )}
                    >
                      {r.retryable ? "Reenvia" : "Não reenvia"}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <p className="text-xs text-muted-foreground">
              Tag que será aplicada: <span className="font-semibold text-[var(--text-primary)]">{data.tagName}</span>.
              A tag é colocada sem disparar automações de &ldquo;Tag adicionada&rdquo;.
            </p>

            {!data.canRetry ? (
              <p className="text-sm text-muted-foreground">
                {data.retryableCount === 0
                  ? "Nenhum erro desta campanha pode ser reenviado."
                  : "Espere a campanha terminar para refazer os erros."}
              </p>
            ) : null}

            <div className="flex justify-end gap-2">
              <ButtonGlass type="button" variant="glass" onClick={() => onOpenChange(false)}>
                Cancelar
              </ButtonGlass>
              <ButtonGlass
                type="button"
                variant="primary"
                disabled={!data.canRetry || prepare.isPending}
                onClick={() => prepare.mutate()}
              >
                {prepare.isPending ? "Preparando…" : "Aplicar tag e criar campanha"}
              </ButtonGlass>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
