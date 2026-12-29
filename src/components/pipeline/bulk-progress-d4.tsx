"use client";

import * as React from "react";

import { ButtonGlass } from "@/components/crm/button-glass";
import { D4Callout } from "@/components/crm/d4/d4-callout";
import { D4Badge, type D4Tone } from "@/components/crm/d4/d4-deal-pieces";
import {
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { BulkOperationStatus, BulkOperationStatusResponse } from "@/hooks/use-bulk-operation";

const STATUS: Record<BulkOperationStatus, [label: string, tone: D4Tone]> = {
  PENDING: ["Na fila", "neutral"],
  PROCESSING: ["Processando", "info"],
  COMPLETED: ["Concluída", "success"],
  PARTIAL: ["Concluída com falhas", "warning"],
  FAILED: ["Falhou", "danger"],
  CANCELLED: ["Cancelada", "warning"],
};

/**
 * Janela de andamento da nova interface (protótipo d4-jobs.js `jobBody`): selo,
 * barra com "x% · n de total", contadores, avisos e itens com erro. Só desenho:
 * quem consulta e cancela é o `BulkOperationProgressDialog`.
 */
export function BulkProgressD4({
  title,
  description,
  data,
  status,
  total,
  processed,
  percent,
  eta,
  finished,
  error,
  summary,
  canCancel,
  cancelling,
  onCancel,
  onClose,
}: {
  title: string;
  description?: string;
  data: BulkOperationStatusResponse | undefined;
  status: BulkOperationStatus | undefined;
  total: number;
  processed: number;
  percent: number;
  eta: string;
  finished: boolean;
  error: Error | null;
  summary: { created: number; updated: number; skipped: number } | null;
  canCancel: boolean;
  cancelling: boolean;
  onCancel: () => void;
  onClose: () => void;
}) {
  const [allErrors, setAllErrors] = React.useState(false);
  const errors = data?.errors ?? [];
  const tone = status === "FAILED" ? "danger" : status === "PARTIAL" || status === "CANCELLED" ? "warning" : undefined;
  const state = status === "PENDING" ? "Na fila…" : status === "PROCESSING" ? eta || "Calculando o tempo…" : status ? STATUS[status][0] : "Conectando…";

  return (
    <DialogContent size="md" onClick={(e) => e.stopPropagation()}>
      <DialogClose />
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>
          {description ?? (finished ? "Resultado da operação." : "As mudanças são aplicadas uma a uma.")}
        </DialogDescription>
      </DialogHeader>
      <div className="d4-jan-job">
        {status ? (
          <div>
            <D4Badge tone={STATUS[status][1]}>{STATUS[status][0]}</D4Badge>
          </div>
        ) : null}
        <span
          className="d4-progress d4-jan-job-bar"
          role="progressbar"
          aria-label={title}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
          data-d4-tone={tone}
        >
          <span style={{ width: `${Math.max(2, percent)}%` }} />
        </span>
        <p className="d4-jan-job-line">
          <span className="d4-num">
            <strong>{percent}%</strong> · {processed.toLocaleString("pt-BR")} de {total ? total.toLocaleString("pt-BR") : "?"}
          </span>
          <span className="d4-meta">{state}</span>
        </p>
        {data ? (
          <dl className="d4-jan-counts">
            <div data-d4-tone="success">
              <dt>Feitos</dt>
              <dd className="d4-num">{data.succeeded.toLocaleString("pt-BR")}</dd>
            </div>
            <div data-d4-tone="danger">
              <dt>Com erro</dt>
              <dd className="d4-num">{data.failed.toLocaleString("pt-BR")}</dd>
            </div>
          </dl>
        ) : null}
        {summary ? (
          <p className="d4-meta d4-num">
            {summary.created} criada(s) · {summary.updated} atualizada(s) · {summary.skipped} ignorada(s)
          </p>
        ) : null}
        {error ? (
          <D4Callout tone="danger" title="Não foi possível consultar o progresso">
            {error.message}
          </D4Callout>
        ) : null}
        {status === "CANCELLED" ? (
          <D4Callout tone="warning" title="Operação cancelada">
            O que já foi processado ({processed.toLocaleString("pt-BR")} de {total.toLocaleString("pt-BR")}) continua valendo.
          </D4Callout>
        ) : null}
        {status === "PARTIAL" ? (
          <D4Callout tone="warning" title="Terminou com erros">
            {data?.failed === 1 ? "1 item não entrou." : `${data?.failed.toLocaleString("pt-BR")} itens não entraram.`}
          </D4Callout>
        ) : null}
        {errors.length > 0 ? (
          <section className="d4-jan-errs" aria-labelledby="d4-jan-errs-t">
            <h3 id="d4-jan-errs-t">Itens com erro{data?.errorsTruncated ? " (lista parcial)" : ""}</h3>
            <ul>
              {(allErrors ? errors : errors.slice(0, 4)).map((err, i) => (
                <li key={`${err.itemId}-${i}`} title={err.itemId}>
                  <span className="d4-meta d4-num">Item {i + 1}</span>
                  <span>{err.message}</span>
                </li>
              ))}
            </ul>
            {!allErrors && errors.length > 4 ? (
              <ButtonGlass type="button" variant="glass" className="d4-btn-p" onClick={() => setAllErrors(true)}>
                Ver todos ({errors.length})
              </ButtonGlass>
            ) : null}
          </section>
        ) : null}
        {!finished ? <p className="d4-meta">Pode fechar esta janela: a operação continua em segundo plano.</p> : null}
      </div>
      <DialogFooter>
        {canCancel ? (
          <ButtonGlass type="button" variant="glass" className="d4-btn-p" data-d4-role="cancel" disabled={cancelling} onClick={onCancel}>
            {cancelling ? "Cancelando…" : "Cancelar operação"}
          </ButtonGlass>
        ) : null}
        <ButtonGlass type="button" variant="primary" className="d4-btn-p d4-jan-go" onClick={onClose}>
          {finished ? "Fechar" : "Continuar em segundo plano"}
        </ButtonGlass>
      </DialogFooter>
    </DialogContent>
  );
}
