"use client";

/** Testar › Feedback na nova interface (D4) — protótipo d4-ag.js `TESTES.feedback` e `fbItem`. */
import * as React from "react";
import { IconArrowRight, IconCheck, IconClipboardList, IconCopy, IconFileText, IconLoader2, IconMessages, IconPlayerStop, IconSparkles } from "@tabler/icons-react";

import { D4Badge, type D4Tone } from "@/components/crm/d4";

import { CATEGORY, DRAFTABLE, GROUPS, SOURCE_LABEL, dateTime, severityPill, targetLabel, type Evidence, type Group, type Item, type Report, type SourceType } from "./feedback-model";
import { CardD4 } from "./form";
import { ProgressD4 } from "./report-d4";
import { D4Seg } from "./ui";

const SEVERITY_TONE: Record<string, D4Tone> = { rose: "danger", amber: "warning" };

export function FeedbackStartD4<D extends string>({
  days,
  periods,
  onDays,
  sources,
  counts,
  onToggleSource,
  estimate,
  error,
  canStart,
  starting,
  onStart,
}: {
  days: D;
  periods: Array<{ value: D; label: string }>;
  onDays: (d: D) => void;
  sources: SourceType[];
  counts: Partial<Record<SourceType, number>>;
  onToggleSource: (s: SourceType) => void;
  estimate: string;
  error: string | null;
  canStart: boolean;
  starting: boolean;
  onStart: () => void;
}) {
  return (
    <CardD4
      wide
      title="Feedback do agente"
      description="O que falta nos materiais, o que ajustar nos assuntos e onde ele transfere sem precisar — tirado das conversas, dos testes e das comparações com a equipe."
    >
      <D4Seg label="Período" value={days} onChange={onDays} options={periods} />
      <fieldset className="d4-ag-fs">
        <legend className="d4-ag-label">Fontes</legend>
        <div className="d4-ag-chips">
          {(Object.keys(SOURCE_LABEL) as SourceType[]).map((s) => (
            <button key={s} type="button" className="d4-tchip" aria-pressed={sources.includes(s)} onClick={() => onToggleSource(s)}>
              {SOURCE_LABEL[s]}
              {counts[s] !== undefined ? ` · ${counts[s]}` : ""}
            </button>
          ))}
        </div>
        {sources.length === 0 ? (
          <p className="d4-ag-err" role="alert">
            Escolha ao menos uma fonte.
          </p>
        ) : null}
      </fieldset>
      <div className="d4-ag-row">
        <button type="button" className="d4-btn d4-ag-hb d4-ag-pub d4-ag-run" disabled={!canStart} onClick={onStart}>
          {starting ? <IconLoader2 className="animate-spin" aria-hidden /> : <IconSparkles aria-hidden />}
          <span>Gerar relatório</span>
        </button>
        {sources.length > 0 ? (
          <p className="d4-ag-hint" role="status">
            {estimate}
          </p>
        ) : null}
      </div>
      {error ? (
        <p className="d4-ag-err" role="alert">
          {error}
        </p>
      ) : null}
    </CardD4>
  );
}

export function ReportListD4({ reports, currentId, onSelect }: { reports: Report[]; currentId: string | null; onSelect: (id: string) => void }) {
  return (
    <CardD4 wide title="Relatórios">
      <ul className="d4-ag-runs">
        {reports.slice(0, 5).map((r) => (
          <li key={r.id}>
            <button type="button" aria-current={r.id === currentId ? "true" : undefined} onClick={() => onSelect(r.id)}>
              <span className="d4-ag-runt">
                <span className="d4-ag-strong">{dateTime(r.createdAt)}</span>
                <span className="d4-ag-hint">
                  últimos {r.params.days} dias · {r.params.sources.map((s) => SOURCE_LABEL[s].toLowerCase()).join(", ")}
                </span>
              </span>
              {r.status === "running" ? <D4Badge tone="info">gerando</D4Badge> : null}
              {r.status === "error" ? <D4Badge tone="danger">parou</D4Badge> : null}
              {r.status === "canceled" ? <D4Badge>interrompido</D4Badge> : null}
              {r.status === "done" && r.stats ? (
                <span className="d4-ag-hint">
                  {r.stats.items} {r.stats.items === 1 ? "item" : "itens"}
                </span>
              ) : null}
            </button>
          </li>
        ))}
      </ul>
    </CardD4>
  );
}

export function ReportDetailD4({
  report,
  items,
  status,
  onStatus,
  canceling,
  onCancel,
  renderItem,
}: {
  report: Report;
  items: Item[];
  status: Item["status"];
  onStatus: (s: Item["status"]) => void;
  canceling: boolean;
  onCancel: () => void;
  renderItem: (it: Item) => React.ReactNode;
}) {
  const count = (s: Item["status"]) => items.filter((i) => i.status === s).length;
  const shown = items.filter((i) => i.status === status);
  const main = shown.filter((i) => !i.minor);
  const minor = shown.filter((i) => i.minor);
  return (
    <CardD4
      wide
      icon={IconClipboardList}
      title={`Relatório de ${dateTime(report.createdAt)}`}
      description={
        report.stats
          ? `${report.stats.turns.toLocaleString("pt-BR")} turnos analisados · ${report.stats.candidates} com sinal de problema${report.stats.sampled ? " (os mais graves)" : ""} · custo US$ ${report.costUsd.toFixed(3).replace(".", ",")}`
          : undefined
      }
    >
      {report.status === "running" ? (
        <>
          <ProgressD4 text={report.total > 0 ? "Analisando as conversas…" : "Lendo as conversas…"} done={report.done} total={report.total}>
            <button type="button" className="d4-btn" data-variant="ghost" disabled={canceling} onClick={onCancel}>
              <IconPlayerStop aria-hidden />
              Interromper
            </button>
          </ProgressD4>
          <p className="d4-ag-hint">Pode sair da tela: o relatório continua sendo gerado. US$ {report.costUsd.toFixed(3).replace(".", ",")} até agora.</p>
        </>
      ) : report.status === "error" ? (
        <p className="d4-ag-err" role="alert">
          {report.error ?? "O relatório falhou."}
        </p>
      ) : (
        <>
          <D4Seg
            label="Situação dos itens"
            value={status}
            onChange={onStatus}
            options={[
              { value: "open", label: `Abertos · ${count("open")}` },
              { value: "resolved", label: `Resolvidos · ${count("resolved")}` },
              { value: "ignored", label: `Ignorados · ${count("ignored")}` },
            ]}
          />
          {shown.length === 0 ? <p className="d4-ag-hint">Nada nesta situação.</p> : null}
          {(Object.keys(GROUPS) as Group[]).map((g) => {
            const list = main.filter((i) => (CATEGORY[i.category] ?? CATEGORY.motor).group === g);
            if (list.length === 0) return null;
            return (
              <section key={g} className="d4-ag-blk">
                <h4 className="d4-ag-label">
                  {GROUPS[g].label} <span className="d4-ag-hint">{list.length}</span>
                </h4>
                <ul className="d4-ag-pts">{list.map(renderItem)}</ul>
              </section>
            );
          })}
          {minor.length > 0 ? (
            <section className="d4-ag-blk">
              <details className="d4-ag-det d4-ag-more-d">
                <summary>Outros sinais ({minor.length}) — uma conversa só, gravidade baixa</summary>
                <ul className="d4-ag-pts">{minor.map(renderItem)}</ul>
              </details>
            </section>
          ) : null}
        </>
      )}
    </CardD4>
  );
}

export function FeedbackItemD4({
  item,
  busy,
  error,
  onStatus,
  onGo,
  onOpenMaterials,
  draft,
  copied,
  onCopy,
}: {
  item: Item;
  busy: boolean;
  error: string | null;
  onStatus: (s: Item["status"]) => void;
  onGo: () => void;
  onOpenMaterials: () => void;
  draft: { text: string | null; busy: boolean; error: string | null; run: () => void };
  copied: boolean;
  onCopy: (text: string) => void;
}) {
  const cat = CATEGORY[item.category] ?? CATEGORY.motor;
  const sev = severityPill(item.severity);
  const go = targetLabel(item.target);
  const rec = item.recommendation;
  const seen = [
    `${item.conversations} ${item.conversations === 1 ? "conversa" : "conversas"}`,
    item.evidenceCount > 0 ? `${item.evidenceCount} ${item.evidenceCount === 1 ? "evidência" : "evidências"}` : null,
  ];
  return (
    <li className="d4-ag-pt">
      <div className="d4-badges">
        <D4Badge>{cat.label}</D4Badge>
        <D4Badge tone={SEVERITY_TONE[sev.tone] ?? "neutral"}>{sev.label}</D4Badge>
        <span className="d4-ag-strong">{item.title}</span>
        <span className="d4-ag-hint">{seen.filter(Boolean).join(" · ")}</span>
      </div>
      {item.summary ? <p className="d4-ag-hint">{item.summary}</p> : null}
      {rec && rec.questions.length > 0 ? (
        <div>
          <p className="d4-ag-label">Perguntas dos clientes que isso precisa responder</p>
          <ul className="d4-ag-changes">
            {rec.questions.map((q) => (
              <li key={q}>{q}</li>
            ))}
          </ul>
        </div>
      ) : null}
      {rec && rec.triggers.length > 0 ? (
        <div className="d4-badges">
          <span className="d4-ag-hint">Palavras sugeridas:</span>
          {rec.triggers.map((t) => (
            <D4Badge key={t}>{t}</D4Badge>
          ))}
        </div>
      ) : null}
      {rec?.text ? <p className="d4-ag-bubble">{rec.text}</p> : null}
      <div className="d4-ag-row">
        {go ? (
          <button type="button" className="d4-btn d4-ag-pub" onClick={onGo}>
            {go}
            <IconArrowRight aria-hidden />
          </button>
        ) : null}
        {DRAFTABLE.has(item.category) ? (
          <button type="button" className="d4-btn d4-ag-add" disabled={draft.busy || !!draft.text} onClick={draft.run}>
            {draft.busy ? <IconLoader2 className="animate-spin" aria-hidden /> : <IconFileText aria-hidden />}
            {draft.busy ? "Escrevendo o rascunho…" : "Gerar rascunho do material"}
          </button>
        ) : null}
        {rec?.text ? (
          <button type="button" className="d4-btn" data-variant="ghost" onClick={() => onCopy(rec.text)}>
            <IconCopy aria-hidden />
            {copied ? "Copiado" : "Copiar texto"}
          </button>
        ) : null}
        <span className="d4-ag-push">
          {item.status === "open" ? (
            <>
              <button type="button" className="d4-btn" data-variant="ghost" disabled={busy} aria-label={`Resolvido: ${item.title}`} onClick={() => onStatus("resolved")}>
                <IconCheck aria-hidden />
                Resolvido
              </button>
              <button type="button" className="d4-btn" data-variant="ghost" disabled={busy} aria-label={`Ignorar: ${item.title}`} onClick={() => onStatus("ignored")}>
                Ignorar
              </button>
            </>
          ) : (
            <button type="button" className="d4-btn" data-variant="ghost" disabled={busy} aria-label={`Reabrir: ${item.title}`} onClick={() => onStatus("open")}>
              Reabrir
            </button>
          )}
        </span>
      </div>
      {(error ?? draft.error) ? (
        <p className="d4-ag-err" role="alert">
          {error ?? draft.error}
        </p>
      ) : null}
      {draft.text ? (
        <div className="d4-ag-sub">
          <p className="d4-ag-strong">Rascunho do material</p>
          <p className="d4-ag-hint">Feito a partir das perguntas e das respostas reais da equipe. Complete os trechos [preencher] antes de adicionar aos materiais.</p>
          <p className="d4-ag-bubble">{draft.text}</p>
          <div className="d4-ag-row">
            <button type="button" className="d4-btn d4-ag-add" onClick={() => onCopy(draft.text!)}>
              <IconCopy aria-hidden />
              {copied ? "Copiado" : "Copiar rascunho"}
            </button>
            <button type="button" className="d4-btn" data-variant="ghost" onClick={onOpenMaterials}>
              Abrir materiais
              <IconArrowRight aria-hidden />
            </button>
          </div>
        </div>
      ) : null}
      {item.evidences.length > 0 ? <EvidencesD4 list={item.evidences} /> : null}
    </li>
  );
}

function EvidencesD4({ list }: { list: Evidence[] }) {
  const [open, setOpen] = React.useState(false);
  return (
    <div className="d4-ag-evs">
      <button type="button" className="d4-btn" data-variant="ghost" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        <IconMessages aria-hidden />
        {open ? "Esconder evidências" : `Ver evidências (${list.length})`}
      </button>
      {open
        ? list.map((e) => (
            <div key={e.sourceId} className="d4-ag-sub">
              <div className="d4-badges">
                <D4Badge>{SOURCE_LABEL[e.sourceType]}</D4Badge>
                {e.pills.map((p) => (
                  <D4Badge key={p}>{p}</D4Badge>
                ))}
                <span className="d4-ag-hint">{dateTime(e.at)}</span>
              </div>
              <ol className="d4-ag-msgs">
                <MessageD4 from="client" who="Cliente" text={e.client} />
                <MessageD4 from="agent" who="Agente" text={e.agent} />
                {e.human ? <MessageD4 from="agent" who="Equipe" text={e.human} /> : null}
              </ol>
            </div>
          ))
        : null}
    </div>
  );
}

function MessageD4({ from, who, text }: { from: "client" | "agent"; who: string; text: string }) {
  return (
    <li className="d4-ag-msg" data-from={from}>
      <span className="d4-ag-hint">{who}</span>
      <p className="d4-ag-bub">{text}</p>
    </li>
  );
}
