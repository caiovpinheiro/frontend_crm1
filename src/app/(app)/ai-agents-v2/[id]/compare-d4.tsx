"use client";

/** Testar › Comparar com a equipe na nova interface (D4) — protótipo d4-ag.js `TESTES.comparar` e `cmpDetail`. */
import * as React from "react";
import { IconAlertTriangle, IconChartArrowsVertical, IconCopy, IconLoader2, IconPlayerPlay, IconPlayerStop, IconRefresh, IconUpload, IconX } from "@tabler/icons-react";

import { D4Badge, type D4Tone } from "@/components/crm/d4";
import { formatWhatsapp } from "@/components/crm/message-bubble/media-helpers";

import {
  CAUSE,
  GOAL,
  HANDOFF_CAUSE,
  OUTCOME,
  OUTCOME_ORDER,
  SOURCE_OPTIONS,
  dateTime,
  moneyD4,
  pct,
  runSourceLabel,
  type Imported,
  type Item,
  type ModelOption,
  type Outcome,
  type Params,
  type Run,
  type Summary,
  type Verdict,
} from "./compare-model";
import { CardD4, FieldD4, SelectNative, Textarea } from "./form";
import { BarListD4, ProgressD4 } from "./report-d4";
import { SourcesD4 } from "./tests-d4";
import { D4Seg } from "./ui";
import { ReloadButtonD4, TilesD4 } from "./validation-d4";

const OUTCOME_TONE: Record<Outcome, D4Tone> = {
  igual: "success",
  parcial: "success",
  transferiu_certo: "success",
  inventou: "danger",
  incorreto: "danger",
  deveria_transferir: "warning",
  transferiu_sem_precisar: "warning",
  diferente: "warning",
};

const HOW = [
  { title: "Separa os pontos", text: "Cada vez que o cliente escreve e uma pessoa da equipe responde vira um ponto." },
  { title: "Simula o agente", text: "Com o mesmo histórico, o agente responde no lugar da pessoa. Nada é enviado ao cliente." },
  { title: "Avalia", text: "Um avaliador compara as duas respostas e diz se acertou (igual, em parte ou transferiu quando precisava) ou o motivo do erro." },
];

const note = (n: number | null) => (n === null ? "—" : `${String(n).replace(".", ",")}%`);
const version = (r: Run) => (r.params.config === "published" ? "versão publicada" : "rascunho salvo");

export function CancelD4({ busy, onClick }: { busy: boolean; onClick: () => void }) {
  return (
    <button type="button" className="d4-btn" data-variant="ghost" disabled={busy} onClick={onClick}>
      {busy ? <IconLoader2 className="animate-spin" aria-hidden /> : <IconPlayerStop aria-hidden />}
      Interromper
    </button>
  );
}

/* ── Cartão de início ────────────────────────────────────────────────────── */

export function CompareStartD4({
  source,
  onSource,
  params,
  onParams,
  models,
  modelName,
  refs,
  onRefs,
  importPanel,
  estimate,
  estimateWarn,
  canStart,
  starting,
  onStart,
  error,
  runningCancel,
}: {
  source: "crm" | "crm_ids" | "import";
  onSource: (s: "crm" | "crm_ids" | "import") => void;
  params: Params;
  onParams: (p: Partial<Params>) => void;
  models: ModelOption[];
  modelName: string | null;
  refs: string;
  onRefs: (v: string) => void;
  importPanel: React.ReactNode;
  estimate: React.ReactNode;
  estimateWarn: boolean;
  canStart: boolean;
  starting: boolean;
  onStart: () => void;
  error: string | null;
  /** Botão de interromper a comparação que já está rodando. */
  runningCancel: React.ReactNode;
}) {
  return (
    <CardD4 wide title="Comparar com a equipe" description="Mede o quanto o agente já atende como a sua equipe, usando conversas reais. Nada é enviado ao cliente.">
      <ol className="d4-ag-how">
        {HOW.map((s) => (
          <li key={s.title}>
            <strong>{s.title}</strong>
            <span className="d4-ag-hint">{s.text}</span>
          </li>
        ))}
      </ol>
      <p className="d4-ag-hint">Pontos em que a pessoa respondeu só com áudio ou arquivo ficam de fora. Documentos, e-mails e senhas aparecem mascarados.</p>
      <D4Seg label="De onde vêm as conversas" value={source} onChange={onSource} options={SOURCE_OPTIONS} />
      {source === "crm" ? (
        <div className="d4-ag-g2">
          <FieldD4 label="Período">
            <SelectNative value={String(params.days)} onChange={(e) => onParams({ days: Number(e.target.value) })}>
              <option value="1">Último dia</option>
              {[3, 7, 15, 30].map((d) => (
                <option key={d} value={d}>
                  Últimos {d} dias
                </option>
              ))}
            </SelectNative>
          </FieldD4>
          <FieldD4 label="Conversas na amostra">
            <SelectNative value={String(params.conversations)} onChange={(e) => onParams({ conversations: Number(e.target.value) })}>
              {[10, 30, 50, 100].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </SelectNative>
          </FieldD4>
        </div>
      ) : null}
      {source === "crm_ids" ? (
        <FieldD4 label="Links das conversas" hint="Usa a conversa inteira, como está no CRM. Áudios são transcritos para entrar na comparação.">
          <Textarea
            rows={3}
            value={refs}
            onChange={(e) => onRefs(e.target.value)}
            placeholder={"Cole o link da conversa (abra a conversa na caixa de entrada e copie o endereço), um por linha.\nTambém aceita o número do atendimento (#1234)."}
          />
        </FieldD4>
      ) : null}
      {source === "import" ? importPanel : null}
      <div className="d4-ag-g2">
        <FieldD4 label="Versão do agente">
          <SelectNative value={params.config} onChange={(e) => onParams({ config: e.target.value as Params["config"] })}>
            <option value="draft">Rascunho salvo (ainda não publicado)</option>
            <option value="published">Publicada (a que atende hoje)</option>
          </SelectNative>
        </FieldD4>
        <FieldD4
          label="Modelo testado"
          hint={modelName ? `O agente responde com ${modelName}; o avaliador é o mesmo de sempre, para comparar com as outras rodadas.` : undefined}
        >
          <SelectNative value={params.model ?? ""} onChange={(e) => onParams({ model: e.target.value || undefined })}>
            <option value="">O do agente</option>
            {models.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </SelectNative>
        </FieldD4>
      </div>
      <div className="d4-ag-row">
        <button type="button" className="d4-btn d4-ag-hb d4-ag-pub d4-ag-run" disabled={!canStart} onClick={onStart}>
          {starting ? <IconLoader2 className="animate-spin" aria-hidden /> : <IconPlayerPlay aria-hidden />}
          <span>Comparar</span>
        </button>
        <p className={estimateWarn ? "d4-ag-warn" : "d4-ag-hint"} role="status">
          {estimate}
        </p>
      </div>
      {error ? (
        <p className="d4-ag-err" role="alert">
          {error}
        </p>
      ) : null}
      {runningCancel ? (
        <div className="d4-ag-row">
          <p className="d4-ag-hint">Uma comparação está em andamento. Espere terminar ou interrompa para iniciar outra.</p>
          {runningCancel}
        </div>
      ) : null}
    </CardD4>
  );
}

/** Anexar ou colar conversas e marcar quem é da equipe em cada uma. */
export function ImportD4({
  items,
  busy,
  error,
  pasted,
  onPasted,
  onFiles,
  onPaste,
  onToggleTeam,
  onRemove,
}: {
  items: Imported[];
  busy: boolean;
  error: string | null;
  pasted: string;
  onPasted: (v: string) => void;
  onFiles: (f: File[]) => void;
  onPaste: () => void;
  onToggleTeam: (index: number, name: string) => void;
  onRemove: (index: number) => void;
}) {
  const file = React.useRef<HTMLInputElement>(null);
  return (
    <div className="d4-ag-stack">
      <input
        ref={file}
        type="file"
        accept=".txt,.zip,text/plain,application/zip"
        multiple
        hidden
        aria-label="Arquivos de conversa"
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          if (files.length) onFiles(files);
          e.target.value = "";
        }}
      />
      <div className="d4-ag-row">
        <button type="button" className="d4-btn d4-ag-hb d4-ag-add" disabled={busy} onClick={() => file.current?.click()}>
          {busy ? <IconLoader2 className="animate-spin" aria-hidden /> : <IconUpload aria-hidden />}
          <span>Anexar conversas</span>
        </button>
        <p className="d4-ag-hint">Exportação do WhatsApp (“Exportar conversa”, .txt ou .zip). Até 20 conversas.</p>
      </div>
      <FieldD4 label="Ou cole uma conversa" hint="Uma mensagem por linha, com o nome de quem escreveu na frente.">
        <Textarea rows={4} value={pasted} onChange={(e) => onPasted(e.target.value)} placeholder={"Cliente: quero a segunda via\nAna: Claro! Você emite pela área do cliente…"} />
      </FieldD4>
      <button type="button" className="d4-btn d4-ag-add" disabled={!pasted.trim() || busy} onClick={onPaste}>
        Adicionar conversa colada
      </button>
      {error ? (
        <p className="d4-ag-err" role="alert">
          {error}
        </p>
      ) : null}
      {items.length > 0 ? (
        <>
          <p className="d4-ag-hint">Clique nos nomes para marcar quem é da equipe. Os demais contam como cliente.</p>
          <ul className="d4-ag-pts">
            {items.map((t, i) => (
              <li key={`${t.name}-${i}`} className="d4-ag-sub">
                <div className="d4-ag-line">
                  <p className="d4-ag-keyh">
                    <span className="d4-ag-strong">{t.name}</span>
                    {t.error ? null : <span className="d4-ag-hint">{t.messages} mensagens</span>}
                  </p>
                  <button type="button" className="d4-btn" data-variant="ghost" aria-label={`Remover ${t.name}`} onClick={() => onRemove(i)}>
                    Remover
                  </button>
                </div>
                {t.error ? (
                  <p className="d4-ag-err">{t.error} Se a conversa está no CRM, use “Conversas escolhidas” e cole o link.</p>
                ) : (
                  <div className="d4-ag-chips" role="group" aria-label={`Quem é da equipe em ${t.name}`}>
                    {t.participants.map((p) => {
                      const team = t.team.includes(p.name);
                      return (
                        <button key={p.name} type="button" className="d4-tchip" aria-pressed={team} onClick={() => onToggleTeam(i, p.name)}>
                          {p.name} · {team ? "equipe" : "cliente"} ({p.messages})
                        </button>
                      );
                    })}
                  </div>
                )}
                {!t.error && t.team.length === 0 ? <p className="d4-ag-warn">Marque quem é da equipe.</p> : null}
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </div>
  );
}

/* ── Comparações feitas ──────────────────────────────────────────────────── */

export function RunListD4({ runs, currentId, onSelect, modelName }: { runs: Run[]; currentId: string | null; onSelect: (id: string) => void; modelName: (id?: string) => string | null }) {
  const [all, setAll] = React.useState(false);
  return (
    <CardD4 wide title="Comparações feitas">
      <ul className="d4-ag-runs">
        {(all ? runs : runs.slice(0, 4)).map((r) => {
          const n = r.summary?.notas;
          const g = r.summary?.geral;
          return (
            <li key={r.id}>
              <button type="button" aria-current={r.id === currentId ? "true" : undefined} onClick={() => onSelect(r.id)}>
                <span className="d4-ag-runt">
                  <span className="d4-ag-strong">{dateTime(r.createdAt)}</span>
                  <span className="d4-ag-hint">
                    {[runSourceLabel(r, runs), version(r), modelName(r.params.model), r.status === "done" ? `${r.total} ${r.total === 1 ? "ponto" : "pontos"}` : null].filter(Boolean).join(" · ")}
                  </span>
                </span>
                {r.status === "running" ? <D4Badge tone="info">{r.total ? `${r.done} de ${r.total}` : "começando"}</D4Badge> : null}
                {r.status === "error" ? <D4Badge tone="danger">parou</D4Badge> : null}
                {r.status === "canceled" ? <D4Badge>interrompida</D4Badge> : null}
                {n && n.avaliados > 0 ? (
                  <span className="d4-ag-hint">
                    Atende como a equipe {note(n.atendimento)} · Só com os materiais {note(n.soMateriais)}
                  </span>
                ) : g && g.avaliados > 0 ? (
                  <span className="d4-ag-hint">Acertou {pct(g.resolveuComoHumano, g.avaliados)} dos pontos</span>
                ) : null}
              </button>
            </li>
          );
        })}
      </ul>
      {runs.length > 4 ? (
        <button type="button" className="d4-btn d4-ag-add" onClick={() => setAll((v) => !v)}>
          {all ? "Mostrar menos" : `Ver todas (${runs.length})`}
        </button>
      ) : null}
    </CardD4>
  );
}

/* ── Uma comparação ──────────────────────────────────────────────────────── */

/** "+3 vs referência": quanto mudou desde a execução de onde vieram os pontos. */
function delta(now: number | null, before: number | null | undefined, unit = ""): string | null {
  if (now === null || before === null || before === undefined) return null;
  const d = Math.round((now - before) * 10) / 10;
  return d === 0 ? "igual à referência" : `${d > 0 ? "+" : ""}${String(d).replace(".", ",")}${unit} contra a referência`;
}

function scoreTiles(n: NonNullable<Summary["notas"]>, base: Summary["notas"] | null) {
  const tile = (label: string, value: string, goal: string, diff: string | null, text: string) => ({
    label,
    value,
    detail: (
      <>
        <span className="d4-ag-target">{[goal, diff].filter(Boolean).join(" · ")}</span>
        {text}
      </>
    ),
  });
  return [
    tile(
      "Atende como a equipe",
      note(n.atendimento),
      `Meta: ${GOAL.score}%`,
      delta(n.atendimento, base?.atendimento),
      "Mesmo desfecho da pessoa vale 1; parcial 0,5; transferir sem precisar 0,25; inventar, errar ou não transferir quando precisava 0. Tom inadequado tira 0,2.",
    ),
    tile(
      "Só com os materiais",
      note(n.soMateriais),
      `Meta: ${GOAL.score}%`,
      delta(n.soMateriais, base?.soMateriais),
      "Pontos em que ele não afirmou nada (número, prazo, regra, link, passo) que não esteja nos materiais ou na conversa.",
    ),
    tile(
      "Tempo de resposta",
      n.tempoP90s === null ? "—" : `${String(n.tempoP90s).replace(".", ",")} s`,
      `Meta: até ${GOAL.seconds} s`,
      delta(n.tempoP90s, base?.tempoP90s, " s"),
      "9 em cada 10 respostas ficam prontas em até este tempo (sem contar o “digitando…”).",
    ),
  ];
}

export function RunDetailD4<F extends string>({
  run,
  runs,
  summary,
  causes,
  filter,
  filters,
  onFilter,
  theme,
  onTheme,
  points,
  reload,
  cancel,
  rerun,
  renderPoint,
}: {
  run: Run;
  runs: Run[];
  summary: Summary;
  causes: Array<[Verdict["causa"], number]>;
  filter: F;
  filters: Array<{ value: F; label: string; count: number }>;
  onFilter: (f: F) => void;
  theme: string | null;
  onTheme: (t: string | null) => void;
  points: Item[];
  reload: { busy: boolean; run: () => void };
  cancel: React.ReactNode;
  rerun: React.ReactNode;
  renderPoint: (it: Item) => React.ReactNode;
}) {
  const g = summary.geral;
  const base = run.params.source === "rerun" ? (runs.find((x) => x.id === run.params.baseRunId)?.summary?.notas ?? null) : null;
  const line = [
    g.avaliados > 0
      ? `Acertou como a pessoa em ${g.resolveuComoHumano} de ${g.avaliados} pontos (${pct(g.resolveuComoHumano, g.avaliados)})${run.status === "running" ? " até agora" : ""}`
      : "Nenhum ponto avaliado ainda",
    summary.naoAvaliaveis > 0 ? `${summary.naoAvaliaveis} fora da conta` : null,
    summary.erros > 0 ? `${summary.erros} com falha técnica` : null,
    run.status !== "running" ? `custo ${moneyD4(run.costUsd, 3)}` : null,
  ];
  return (
    <CardD4
      wide
      icon={IconChartArrowsVertical}
      title={`Comparação de ${dateTime(run.createdAt)}`}
      description={`${runSourceLabel(run, runs)} · ${version(run)}`}
      action={<ReloadButtonD4 label="Atualizar" busy={reload.busy} onClick={reload.run} />}
    >
      {run.status === "running" ? (
        <>
          <ProgressD4 text={run.total > 0 ? "Comparando os pontos…" : "Separando as conversas…"} done={run.done} total={run.total}>
            {cancel}
          </ProgressD4>
          <p className="d4-ag-hint">
            Cada ponto leva de 10 a 40 segundos. Pode sair da tela: a comparação continua. O placar abaixo é parcial. {moneyD4(run.costUsd, 3)} até agora.
          </p>
        </>
      ) : null}
      {run.status === "error" ? (
        <div className="d4-callout d4-ag-callout" data-d4-tone="danger" role="alert">
          <IconAlertTriangle aria-hidden />
          <p className="d4-callout-text">{run.error === "NO_OPENAI_KEY" ? "Configure a chave do modelo para comparar." : (run.error ?? "A comparação parou.")}</p>
        </div>
      ) : null}
      {run.status === "canceled" ? (
        <p className="d4-ag-hint">
          Comparação interrompida em {run.done} de {run.total} pontos. O placar mostra só o que foi comparado.
        </p>
      ) : null}
      <p className="d4-ag-hint">{line.filter(Boolean).join(" · ")}</p>
      {summary.notas && summary.notas.avaliados > 0 ? <TilesD4 items={scoreTiles(summary.notas, base)} /> : null}
      {g.avaliados > 0 ? (
        <section className="d4-ag-blk">
          <h4 className="d4-ag-label">Resultado dos pontos</h4>
          <BarListD4
            items={OUTCOME_ORDER.map((o) => ({
              id: o,
              label: OUTCOME[o].label,
              title: OUTCOME[o].hint,
              count: g.resultados?.[o] ?? 0,
              share: pct(g.resultados?.[o] ?? 0, g.avaliados),
              tone: OUTCOME_TONE[o],
            }))}
          />
        </section>
      ) : null}
      {causes.length > 0 ? (
        <section className="d4-ag-blk">
          <h4 className="d4-ag-label">O que falta para acertar mais</h4>
          <ul className="d4-ag-audit">
            {causes.map(([c, n]) => (
              <li key={c}>
                <span>
                  <span className="d4-ag-strong">{CAUSE[c]?.label ?? c}</span>
                  <span className="d4-ag-hint">{CAUSE[c]?.hint}</span>
                </span>
                <span>
                  {n} {n === 1 ? "ponto" : "pontos"}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {summary.porAssunto.length > 0 ? (
        <section className="d4-ag-blk">
          <h4 className="d4-ag-label">Por assunto</h4>
          <p className="d4-ag-hint">Clique num assunto para ver só os pontos dele.</p>
          <div className="d4-stbl-wrap" tabIndex={0} role="region" aria-label="Por assunto">
            <table className="d4-stbl d4-ag-tbl">
              <thead>
                <tr>
                  <th scope="col">Assunto</th>
                  <th scope="col">Pontos</th>
                  <th scope="col">Acertos</th>
                  <th scope="col">Erro mais comum</th>
                </tr>
              </thead>
              <tbody>
                {summary.porAssunto.map((a) => {
                  const worst = OUTCOME_ORDER.filter((o) => !OUTCOME[o].hit && a.resultados?.[o]).sort((x, y) => (a.resultados[y] ?? 0) - (a.resultados[x] ?? 0))[0];
                  return (
                    <tr key={a.assunto}>
                      <th scope="row">
                        <button type="button" className="d4-btn" data-variant="ghost" aria-pressed={theme === a.assunto} onClick={() => onTheme(theme === a.assunto ? null : a.assunto)}>
                          {a.assunto}
                        </button>
                      </th>
                      <td data-label="Pontos">{a.avaliados}</td>
                      <td data-label="Acertos">
                        {a.resolveuComoHumano} <span className="d4-ag-hint">({pct(a.resolveuComoHumano, a.avaliados)})</span>
                      </td>
                      <td data-label="Erro mais comum">{worst ? OUTCOME[worst].label : "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
      <section className="d4-ag-blk">
        <D4Seg label="Quais pontos mostrar" value={filter} onChange={onFilter} options={filters.map((f) => ({ value: f.value, label: `${f.label} · ${f.count}` }))} />
        {theme ? (
          <div className="d4-ag-row">
            <D4Badge>{theme}</D4Badge>
            <button type="button" className="d4-btn" data-variant="ghost" onClick={() => onTheme(null)}>
              <IconX aria-hidden />
              Todos os assuntos
            </button>
          </div>
        ) : null}
        {points.length === 0 ? <p className="d4-ag-hint">Nenhum ponto com esse filtro.</p> : <ul className="d4-ag-pts">{points.map(renderPoint)}</ul>}
      </section>
      {rerun}
    </CardD4>
  );
}

/** Roda os mesmos pontos com outra versão do agente. */
export function RerunD4({
  config,
  onConfig,
  estimate,
  busy,
  disabled,
  error,
  onStart,
}: {
  config: Params["config"];
  onConfig: (c: Params["config"]) => void;
  estimate: string | null;
  busy: boolean;
  disabled: boolean;
  error: string | null;
  onStart: () => void;
}) {
  return (
    <section className="d4-ag-blk">
      <h4 className="d4-ag-label">Rodar de novo com os mesmos pontos</h4>
      <p className="d4-ag-hint">
        Compara versões sem trocar a amostra: a diferença de nota é da mudança, não das conversas sorteadas.{estimate ? ` ${estimate}` : ""}
      </p>
      <div className="d4-ag-row2">
        <FieldD4 label="Versão do agente">
          <SelectNative value={config} onChange={(e) => onConfig(e.target.value as Params["config"])}>
            <option value="draft">Rascunho salvo</option>
            <option value="published">Versão publicada</option>
          </SelectNative>
        </FieldD4>
        <button type="button" className="d4-btn d4-ag-hb d4-ag-add d4-ag-run" disabled={disabled} onClick={onStart}>
          {busy ? <IconLoader2 className="animate-spin" aria-hidden /> : <IconRefresh aria-hidden />}
          <span>Rodar de novo</span>
        </button>
      </div>
      {error ? (
        <p className="d4-ag-err" role="alert">
          {error}
        </p>
      ) : null}
    </section>
  );
}

/* ── Um ponto ────────────────────────────────────────────────────────────── */

export function PointD4({ item, copied, onCopy }: { item: Item; copied: boolean; onCopy: () => void }) {
  const v = item.verdict;
  const o = item.outcome ? OUTCOME[item.outcome] : null;
  const why = item.error ? null : item.why;
  return (
    <li className="d4-ag-pt">
      <div className="d4-ag-line">
        <div className="d4-badges">
          <D4Badge>{item.themeName || v?.assunto || "Sem assunto"}</D4Badge>
          {item.error ? (
            <D4Badge tone="warning">Falha técnica</D4Badge>
          ) : item.skipReason ? (
            <D4Badge>Fora da conta</D4Badge>
          ) : o && item.outcome ? (
            <span title={o.hint}>
              <D4Badge tone={OUTCOME_TONE[item.outcome]}>{o.label}</D4Badge>
            </span>
          ) : null}
          {v && o && !o.hit && v.causa !== "ok" && CAUSE[v.causa] ? (
            <span title={CAUSE[v.causa].hint}>
              <D4Badge>{CAUSE[v.causa].label}</D4Badge>
            </span>
          ) : null}
          {v?.tom === "inadequado" ? <D4Badge tone="warning">Tom inadequado</D4Badge> : null}
          {item.at ? <span className="d4-ag-hint">{dateTime(item.at)}</span> : null}
        </div>
        <button type="button" className="d4-btn" data-variant="ghost" onClick={onCopy}>
          <IconCopy aria-hidden />
          {copied ? "Copiado" : "Copiar como cenário"}
        </button>
      </div>
      {item.skipReason ? <p className="d4-ag-hint">{item.skipReason}</p> : null}
      <dl className="d4-ag-mark">
        <dt>Cliente</dt>
        <dd>{item.clientText}</dd>
        <dt>Pessoa da equipe</dt>
        <dd>{item.humanText}</dd>
        <dt>{item.agentHandoff ? "Agente (transferiu)" : "Agente"}</dt>
        <dd>{item.error ? item.error : item.agentText ? formatWhatsapp(item.agentText) : item.skipReason ? "(não simulado)" : "(sem texto)"}</dd>
        {!item.error && (v?.explicacao || (o && !o.hit)) ? (
          <>
            <dt>Avaliador:</dt>
            <dd>{v?.explicacao || o?.hint}</dd>
          </>
        ) : null}
        {v?.inventou && v.invencao ? (
          <>
            <dt>Inventado:</dt>
            <dd>{v.invencao}</dd>
          </>
        ) : null}
        {why?.forwardedTo ? (
          <>
            <dt>Passou para o agente de IA:</dt>
            <dd>{why.forwardedTo} — a resposta acima inclui a dele.</dd>
          </>
        ) : null}
        {item.agentHandoff && why?.cause ? (
          <>
            <dt>Por que transferiu:</dt>
            <dd>{HANDOFF_CAUSE[why.cause] ?? why.cause}</dd>
          </>
        ) : null}
        {why?.reason ? (
          <>
            <dt>Decisão do agente:</dt>
            <dd>{why.reason}</dd>
          </>
        ) : null}
      </dl>
      {why && why.steps.length > 0 ? (
        <details className="d4-ag-det d4-ag-more-d">
          <summary>Passos ({why.steps.length})</summary>
          <ol className="d4-ag-notes d4-ag-sub">
            {why.steps.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ol>
        </details>
      ) : null}
      {item.history && item.history.length > 0 ? (
        <details className="d4-ag-det d4-ag-more-d">
          <summary>Conversa até aqui ({item.history.length})</summary>
          <ol className="d4-ag-msgs">
            {item.history.map((h, i) => (
              <li key={i} className="d4-ag-msg" data-from={h.role === "user" ? "client" : "agent"}>
                <span className="d4-sr">{h.role === "user" ? "Cliente: " : "Atendimento: "}</span>
                <p className="d4-ag-bub">{h.content}</p>
              </li>
            ))}
          </ol>
        </details>
      ) : null}
      <SourcesD4 sources={item.sources} summary="Trechos que o agente leu" />
    </li>
  );
}
