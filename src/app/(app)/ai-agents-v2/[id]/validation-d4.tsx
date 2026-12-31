"use client";

/** Validação e Mapa de roteamento na nova interface (D4) — protótipo d4-ag.js `RENDER.validacao` e `routingMap`. */
import * as React from "react";
import { IconAlertTriangle, IconBan, IconCircleCheck, IconLoader2, IconRefresh } from "@tabler/icons-react";

import { D4Badge } from "@/components/crm/d4";
import { Skeleton } from "@/components/ui/skeleton";

import { FINDING_LABEL, pathTargetD4, type ValidationFinding, type ValidationSeverity, type ValidationTarget } from "./config-validation-target";
import { CardD4 } from "./form";
import { D4Seg } from "./ui";

/** Botão discreto do cabeçalho do cartão que busca os dados de novo. */
export function ReloadButtonD4({ label, busy, onClick }: { label: string; busy: boolean; onClick: () => void }) {
  return (
    <button type="button" className="d4-btn" data-variant="ghost" disabled={busy} onClick={onClick}>
      {busy ? <IconLoader2 className="animate-spin" aria-hidden /> : <IconRefresh aria-hidden />}
      {label}
    </button>
  );
}

/** Números do cartão: rótulo, valor e uma linha de apoio. */
export function TilesD4({ items }: { items: Array<{ label: string; value: React.ReactNode; detail?: React.ReactNode }> }) {
  return (
    <dl className="d4-ag-tiles">
      {items.map((t) => (
        <div key={t.label}>
          <dt>{t.label}</dt>
          <dd>{t.value}</dd>
          {t.detail ? <dd className="d4-ag-hint">{t.detail}</dd> : null}
        </div>
      ))}
    </dl>
  );
}

export function FindingListD4({
  findings,
  config,
  onGoTo,
}: {
  findings: ValidationFinding[];
  config: Record<string, unknown> | null | undefined;
  onGoTo?: (t: ValidationTarget) => void;
}) {
  return (
    <ul className="d4-ag-issues">
      {findings.map((f, i) => {
        const target = pathTargetD4(f.path, config);
        const name = FINDING_LABEL[f.code] ?? f.code;
        return (
          <li key={`${f.path}-${f.code}-${i}`} className="d4-ag-issue">
            {f.severity === "bloqueia" ? (
              <D4Badge tone="danger" icon={<IconBan aria-hidden />}>
                Bloqueia
              </D4Badge>
            ) : (
              <D4Badge tone="warning" icon={<IconAlertTriangle aria-hidden />}>
                Aviso
              </D4Badge>
            )}
            <D4Badge>{name}</D4Badge>
            <div className="d4-ag-doct">
              <p>{f.message}</p>
              <p className="d4-ag-hint">
                {target.label} · <code>{f.path}</code>
                {f.evidence ? ` · ${f.evidence}` : ""}
              </p>
            </div>
            {onGoTo ? (
              <button type="button" className="d4-btn" data-variant="ghost" aria-label={`Corrigir “${name}” em ${target.label}`} onClick={() => onGoTo(target)}>
                Corrigir
              </button>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

export function ConfigValidationD4({
  findings,
  error,
  busy,
  config,
  onReload,
  onGoTo,
}: {
  /** `null` enquanto a primeira conferência não volta. */
  findings: ValidationFinding[] | null;
  error: string | null;
  busy: boolean;
  config: Record<string, unknown> | null;
  onReload: () => void;
  onGoTo: (t: ValidationTarget) => void;
}) {
  const [only, setOnly] = React.useState<ValidationSeverity | "all">("all");
  const all = findings ?? [];
  const blocking = all.filter((f) => f.severity === "bloqueia").length;
  const warnings = all.length - blocking;
  const shown = all.filter((f) => only === "all" || f.severity === only);
  return (
    <CardD4
      wide
      title="Validação da configuração"
      description="Conferida a cada salvamento, sem IA: para quem ele transfere, gatilhos dos assuntos, calendário, campos nas mensagens, tabulação e fluxos de automação no encerramento. O que bloqueia impede publicar (dá para publicar mesmo assim)."
      action={<ReloadButtonD4 label="Conferir agora" busy={busy} onClick={onReload} />}
    >
      {error ? (
        <p className="d4-ag-err" role="alert">
          {error}
        </p>
      ) : null}
      {!findings && !error ? <Skeleton className="h-24 w-full" /> : null}
      {findings ? (
        <>
          <TilesD4
            items={[
              { label: "Bloqueiam a publicação", value: blocking },
              { label: "Avisos", value: warnings },
              {
                label: "Resultado",
                value: blocking ? (
                  <D4Badge tone="danger" icon={<IconBan aria-hidden />}>
                    Bloqueia
                  </D4Badge>
                ) : warnings ? (
                  <D4Badge tone="warning" icon={<IconAlertTriangle aria-hidden />}>
                    Com avisos
                  </D4Badge>
                ) : (
                  <D4Badge tone="success" icon={<IconCircleCheck aria-hidden />}>
                    Tudo certo
                  </D4Badge>
                ),
              },
            ]}
          />
          <D4Seg
            label="Filtrar problemas"
            value={only}
            onChange={setOnly}
            options={[
              { value: "all", label: "Todos" },
              { value: "bloqueia", label: "Bloqueiam" },
              { value: "avisa", label: "Avisos" },
            ]}
          />
          {shown.length > 0 ? (
            <FindingListD4 findings={shown} config={config} onGoTo={onGoTo} />
          ) : (
            <p className="d4-ag-ok d4-ag-hint">
              <IconCircleCheck aria-hidden />
              Nada para corrigir aqui.
            </p>
          )}
        </>
      ) : null}
    </CardD4>
  );
}

export type RouteRowD4 = { kind: string; name: string; direct: boolean; to: string; toKind: string; problems: string[] };
export type RouteAgentD4 = {
  id: string;
  name: string;
  current: boolean;
  off: boolean;
  firstAttendance: boolean;
  channels: number;
  from: string[];
  rows: RouteRowD4[];
};

export function RoutingMapD4({ agents, error, busy, onReload }: { agents: RouteAgentD4[] | null; error: string | null; busy: boolean; onReload: () => void }) {
  return (
    <CardD4
      wide
      title="Mapa de roteamento"
      description="Para onde cada agente da organização manda a conversa, por assunto e atalho, e quem recebe conversa nova. Vale a versão publicada de cada agente."
      action={<ReloadButtonD4 label="Atualizar" busy={busy} onClick={onReload} />}
    >
      {error ? (
        <p className="d4-ag-err" role="alert">
          {error}
        </p>
      ) : null}
      {!agents && !error ? <Skeleton className="h-24 w-full" /> : null}
      {agents?.length === 0 ? <p className="d4-ag-hint">Nenhum agente publicado na organização.</p> : null}
      {agents?.map((a) => (
        <section key={a.id} className="d4-ag-blk">
          <div className="d4-ag-row">
            <h4 className="d4-ag-strong">{a.name}</h4>
            {a.current ? <D4Badge tone="info">Este agente</D4Badge> : null}
            {a.off ? <D4Badge>Desligado</D4Badge> : null}
            {a.firstAttendance ? <D4Badge tone="success">Recebe conversa nova</D4Badge> : null}
          </div>
          <p className="d4-ag-hint">
            Conversa nova: {a.channels === 0 ? "nenhum número" : `${a.channels} ${a.channels === 1 ? "número" : "números"}`}
            {a.from.length > 0 ? `. Também recebe de ${a.from.join(", ")}.` : ""}
          </p>
          {a.rows.length === 0 ? (
            <p className="d4-ag-hint">Nenhuma transferência configurada.</p>
          ) : (
            <div className="d4-stbl-wrap" tabIndex={0} role="region" aria-label={`Transferências de ${a.name}`}>
              <table className="d4-stbl d4-ag-tbl">
                <thead>
                  <tr>
                    <th scope="col">Por</th>
                    <th scope="col">Nome</th>
                    <th scope="col">Quem recebe</th>
                  </tr>
                </thead>
                <tbody>
                  {a.rows.map((r, i) => (
                    <tr key={i}>
                      <td>{r.kind}</td>
                      <th scope="row" data-label="Nome">
                        {r.name}
                        {r.direct ? <span className="d4-ag-hint"> · passa direto</span> : null}
                      </th>
                      <td data-label="Quem recebe">
                        <span className="d4-ag-keyh">
                          {r.to}
                          {r.toKind ? <span className="d4-ag-hint">{r.toKind}</span> : null}
                          {r.problems.map((p) => (
                            <D4Badge key={p} tone="danger">
                              {p}
                            </D4Badge>
                          ))}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ))}
    </CardD4>
  );
}
