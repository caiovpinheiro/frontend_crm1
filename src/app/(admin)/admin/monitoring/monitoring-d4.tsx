"use client";

/**
 * Monitoramento (/admin/monitoring) na nova interface (D4). Sem par no protótipo: moldura D4
 * (cabeçalho, segmentados, chave, botões, números D4Kpi, avisos D4Callout, estado vazio D4State).
 * Os cartões de detalhe (recomendações, host, containers, gráficos e ambientes) são os da
 * clássica, repintados pela base D4 (`data-d4-part="sbody"` da moldura admin).
 */
import * as React from "react";
import {
  IconActivity,
  IconAlertTriangle,
  IconBolt,
  IconCircleCheck,
  IconClipboard,
  IconClipboardCheck,
  IconClockHour4,
  IconCpu,
  IconDeviceSdCard,
  IconDownload,
  IconRefresh,
  IconServer,
  IconStack2,
} from "@tabler/icons-react";

import { D4Callout, D4Kpi, D4State } from "@/components/crm/d4";
import { adminHeaderSlots } from "@/app/(admin)/_d4/admin-d4";
import { D4PageHeader } from "@/components/crm/d4/d4-page-header";

import type { PerfReport } from "./monitoring-client";

export interface MonitoringD4Props {
  report: PerfReport | null;
  error: string | null;
  loading: boolean;
  windowOptions: { label: string; minutes: number }[];
  windowMinutes: number;
  onWindow: (m: number) => void;
  envKeys: string[];
  envFilter: string;
  onEnv: (e: string) => void;
  autoRefresh: boolean;
  onAutoRefresh: (v: boolean) => void;
  onRefresh: () => void;
  copied: boolean;
  onCopy: () => void;
  onDownload: () => void;
  criticalCount: number;
  warningCount: number;
  totalCpuPct: number;
  totalMemLabel: string;
  worstDisk: { mount: string; freePct: number } | null;
  children: React.ReactNode;
}

function Seg({ label, options, value, onChange }: { label: string; options: { value: string; label: string }[]; value: string; onChange: (v: string) => void }) {
  return (
    <div className="d4-seg" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" className="d4-seg-item" aria-pressed={value === o.value} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function MonitoringD4(p: MonitoringD4Props) {
  const r = p.report;
  const alerts = p.criticalCount + p.warningCount;
  return (
    <>
      <D4PageHeader
        as="header"
        title="Monitoramento"
        {...adminHeaderSlots()}
        subtitle="CPU, memória, disco, banco e filas de cada ambiente"
        secondaryAction={
          <button type="button" className="d4-btn" onClick={p.onCopy} disabled={!r} title="Copiar o JSON completo para colar num prompt de IA">
            {p.copied ? <IconClipboardCheck aria-hidden /> : <IconClipboard aria-hidden />}
            <span>{p.copied ? "Copiado" : "Copiar para IA"}</span>
          </button>
        }
        primary={
          <button type="button" className="d4-btn d4-tk-new" data-d4-cta onClick={p.onDownload} disabled={!r}>
            <IconDownload aria-hidden />
            <span>Baixar JSON</span>
          </button>
        }
      />
      <div className="d4-ag-tools d4-k1-mo-bar">
        <Seg label="Janela de tempo" options={p.windowOptions.map((o) => ({ value: String(o.minutes), label: o.label }))} value={String(p.windowMinutes)} onChange={(v) => p.onWindow(Number(v))} />
        {p.envKeys.length > 0 ? (
          <Seg label="Ambiente" options={[{ value: "all", label: "Todos" }, ...p.envKeys.map((e) => ({ value: e, label: e }))]} value={p.envFilter} onChange={p.onEnv} />
        ) : null}
        <label className="d4-k1-mo-auto">
          <button type="button" role="switch" className="d4-sw" aria-checked={p.autoRefresh} aria-label="Atualizar sozinho" onClick={() => p.onAutoRefresh(!p.autoRefresh)} />
          <span aria-hidden>Atualizar sozinho</span>
        </label>
        <button type="button" className="d4-btn" onClick={p.onRefresh} disabled={p.loading}>
          <IconRefresh className={p.loading ? "animate-spin" : undefined} aria-hidden />
          <span>Atualizar</span>
        </button>
      </div>
      {r ? (
        <p className="d4-k1-bi-meta d4-k1-mo-upd">
          <IconClockHour4 aria-hidden />
          <span>
            Atualizado {new Date(r.generatedAt).toLocaleTimeString("pt-BR")} · janela de {p.windowMinutes >= 60 ? `${p.windowMinutes / 60} h` : `${p.windowMinutes} min`}
          </span>
          {r.prometheusConfigured ? <span className="d4-k1-mo-ok">Coleta de métricas ligada</span> : null}
        </p>
      ) : null}
      {p.error ? (
        <D4Callout tone="danger" title="Não foi possível carregar">
          {/^\d{3}$/.test(p.error) ? `Tente de novo em Atualizar (código ${p.error}).` : p.error}
        </D4Callout>
      ) : null}
      {!r ? (
        <D4State
          icon={IconActivity}
          title="Sem dados"
          text="Confira se a sua conta é super-admin e se a coleta de métricas está ligada na instalação."
        />
      ) : (
        <>
          {!r.prometheusConfigured ? (
            <D4Callout tone="warning" title="Coleta de métricas desligada">
              Os números dos serviços e da máquina ficam indisponíveis até a coleta ser ligada na instalação. As consultas lentas continuam aparecendo.
            </D4Callout>
          ) : null}
          <section className="d4-k1-mo-kpis" aria-label="Visão geral">
            <D4Kpi
              icon={alerts > 0 ? <IconAlertTriangle aria-hidden /> : <IconCircleCheck aria-hidden />}
              tone={alerts > 0 ? "warning" : "success"}
              label={alerts === 0 ? "Sistema saudável" : `Alertas (${p.criticalCount} ${p.criticalCount === 1 ? "crítico" : "críticos"})`}
              value={alerts === 0 ? "OK" : String(alerts)}
            />
            <D4Kpi icon={<IconStack2 aria-hidden />} label="Serviços monitorados" value={String(r.containers.length)} />
            <D4Kpi icon={<IconCpu aria-hidden />} tone={p.totalCpuPct > 300 ? "warning" : undefined} label="CPU (soma dos serviços)" value={`${p.totalCpuPct.toLocaleString("pt-BR", { maximumFractionDigits: 0 })}%`} />
            <D4Kpi icon={<IconDeviceSdCard aria-hidden />} tone="ai" label="Memória (soma dos serviços)" value={p.totalMemLabel} />
            <D4Kpi icon={<IconBolt aria-hidden />} tone={r.host.load1 > 4 ? "warning" : "ai"} label="Carga da máquina (1 min)" value={r.host.load1.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} />
            <D4Kpi
              icon={<IconServer aria-hidden />}
              tone={p.worstDisk && p.worstDisk.freePct < 15 ? "warning" : "success"}
              label={p.worstDisk ? `Disco livre (${p.worstDisk.mount})` : "Disco livre"}
              value={p.worstDisk ? `${p.worstDisk.freePct.toLocaleString("pt-BR", { maximumFractionDigits: 0 })}%` : "—"}
            />
          </section>
          {p.children}
        </>
      )}
    </>
  );
}
