"use client";

/**
 * Aba "Publicação" na nova interface (D4, protótipo d4-ag.js RENDER.publicacao):
 * estado do agente, contas dos modelos, publicar a versão e histórico.
 */
import * as React from "react";
import { IconAlertTriangle, IconCheck, IconCircleCheck, IconLoader2, IconMinus, IconPlus, IconRocket } from "@tabler/icons-react";

import { ButtonGlass } from "@/components/crm/button-glass";
import { D4Badge } from "@/components/crm/d4";
import { FormDialog, formDialogCancelClass, formDialogPrimaryClass } from "@/components/ui/form-dialog";
import { formatDate } from "@/lib/utils";

import { Button, CardD4, FieldD4, Input, Switch } from "./form";
import { AgentFormContext } from "./form-context";
import type { DiffLine, DiffSection } from "./publish-diff";

export function AgentStateD4({
  name,
  onNameChange,
  active,
  onActiveChange,
  version,
  changed,
  realClients,
}: {
  name: string;
  onNameChange: (v: string) => void;
  active: boolean;
  onActiveChange: (v: boolean) => void;
  version: number;
  changed: boolean;
  /** Ligado, com número escolhido e sem números na fase de teste. */
  realClients: boolean;
}) {
  const state = !version
    ? "Ainda não publicado: ele só responde no teste."
    : active
      ? `Ligado com a versão ${version}${changed ? ". O que você mudou depois só vale no teste até publicar." : ""}`
      : "As conversas dos números escolhidos vão para a distribuição normal.";
  return (
    <CardD4 title="Estado do agente" description="Se ele está atendendo e qual versão o WhatsApp usa.">
      <FieldD4 label="Nome do agente">
        <Input value={name} onChange={(e) => onNameChange(e.target.value)} placeholder="Ex.: Atendimento" />
      </FieldD4>
      <div className="d4-ag-line">
        <div className="d4-ag-doct">
          <p className="d4-ag-label">Ligar ou desligar o agente</p>
          <p className="d4-ag-hint">{state}</p>
        </div>
        <Switch checked={active} onCheckedChange={onActiveChange} aria-label="Ligar ou desligar o agente" />
      </div>
      {realClients ? (
        <div className="d4-callout d4-ag-callout" data-d4-tone="warning">
          <IconAlertTriangle aria-hidden />
          <div className="d4-callout-text">
            <p className="d4-callout-title">Ele vai responder clientes reais.</p>
            <p>
              Está ligado, com número escolhido e sem números na fase de teste. Para testar só com alguns números, preencha a fase de teste em
              Canais e horários.
            </p>
          </div>
        </div>
      ) : null}
    </CardD4>
  );
}

type KeyRow = {
  id: "openai" | "anthropic";
  name: string;
  saved: boolean;
  hint: string | null;
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  required: boolean;
  /** Por que ainda não dá para preencher. */
  locked?: string;
  /** Aviso enquanto a chave digitada não parece válida. */
  problem?: string;
};

function KeyRowD4({ row }: { row: KeyRow }) {
  const [editing, setEditing] = React.useState(false);
  const toggle = React.useRef<HTMLButtonElement>(null);
  const input = React.useRef<HTMLInputElement>(null);
  const typed = Boolean(row.value.trim());
  const open = (editing || typed) && !row.locked;

  const start = () => {
    setEditing(true);
    requestAnimationFrame(() => input.current?.focus());
  };
  const cancel = () => {
    row.onChange("");
    setEditing(false);
    requestAnimationFrame(() => toggle.current?.focus());
  };

  return (
    <div className="d4-ag-stack">
      <div className="d4-ag-line">
        <div className="d4-ag-doct">
          <p className="d4-ag-label">{row.name}</p>
          <p className="d4-ag-hint d4-ag-keyh">
            {row.saved ? (
              <>
                <code>…{row.hint ?? "••••"}</code>
                <D4Badge tone="success" icon={<IconCircleCheck aria-hidden />}>
                  Cadastrada
                </D4Badge>
              </>
            ) : row.required ? (
              <D4Badge tone="danger">Obrigatória</D4Badge>
            ) : (
              "Sem chave"
            )}
          </p>
        </div>
        <button
          ref={toggle}
          type="button"
          className="d4-btn d4-ag-add"
          disabled={Boolean(row.locked)}
          aria-expanded={open}
          aria-label={open ? `Cancelar a troca da chave da ${row.name}` : `${row.saved ? "Trocar" : "Adicionar"} chave da ${row.name}`}
          onClick={open ? cancel : start}
        >
          {open ? "Cancelar" : row.saved ? "Trocar chave" : "Adicionar chave"}
        </button>
      </div>
      {row.locked ? <p className="d4-ag-hint">{row.locked}</p> : null}
      {open ? (
        <FieldD4 label={`Chave da ${row.name}`} hint={row.problem ? <span className="d4-ag-warn">{row.problem}</span> : "Salva sozinha, como o resto do rascunho."}>
          <Input
            ref={input}
            type="password"
            autoComplete="off"
            spellCheck={false}
            value={row.value}
            onChange={(e) => row.onChange(e.target.value)}
            placeholder={row.placeholder}
          />
        </FieldD4>
      ) : null}
    </div>
  );
}

export function ModelKeysD4({
  rows,
  check,
}: {
  rows: KeyRow[];
  check: { run: () => void; pending: boolean; ready: boolean; ok: boolean | null; message: string; missing: string | null };
}) {
  return (
    <CardD4
      title="Contas dos modelos"
      description="As chaves ficam guardadas com segurança e só o final aparece aqui. A da OpenAI é sempre necessária (busca nos materiais e áudios); a da Anthropic, para os modelos Claude."
    >
      {rows.map((row) => (
        <KeyRowD4 key={row.id} row={row} />
      ))}
      <div className="d4-ag-row">
        <Button onClick={check.run} disabled={check.pending || !check.ready}>
          {check.pending ? <IconLoader2 className="animate-spin" aria-hidden /> : <IconCheck aria-hidden />}
          Testar chave
        </Button>
        <span role="status" className={check.ok === false || check.missing ? "d4-ag-err" : "d4-ag-hint"}>
          {check.missing ?? (check.ok === false ? check.message || "Não funcionou. Confira a chave." : check.ok ? check.message || "Chave funcionando." : "")}
        </span>
      </div>
    </CardD4>
  );
}

export function PublishCardD4({ version, changed, publishing, onPublish }: { version: number; changed: boolean; publishing: boolean; onPublish: () => void }) {
  const next = version + 1;
  return (
    <CardD4
      wide
      title={`Publicar a versão ${next}`}
      description={
        !version
          ? "Ainda não publicado: ele só responde no teste."
          : changed
            ? "O que você mudou depois da última publicação só vale no teste até publicar."
            : "Nada mudou desde a última publicação."
      }
    >
      <button type="button" className="d4-btn d4-ag-hb d4-ag-pub" disabled={publishing} onClick={onPublish}>
        {publishing ? <IconLoader2 className="animate-spin" aria-hidden /> : <IconRocket aria-hidden />}
        <span>Publicar versão {next}</span>
      </button>
    </CardD4>
  );
}

export function VersionListD4({
  versions,
  current,
  canRestoreCurrent,
  busy,
  onRestore,
}: {
  versions: Array<{ versionNumber: number; createdAt: string; comment?: string | null; createdByName?: string | null }>;
  current?: number;
  /** Com mudanças no rascunho, a versão em uso também pode voltar para ele. */
  canRestoreCurrent: boolean;
  busy: boolean;
  onRestore: (n: number) => void;
}) {
  if (versions.length === 0) return <p className="d4-ag-hint">Nenhuma versão publicada ainda.</p>;
  return (
    <ul className="d4-ag-vers">
      {versions.map((v) => {
        const inUse = v.versionNumber === current;
        return (
          <li key={v.versionNumber} className="d4-ag-line">
            <div className="d4-ag-doct">
              <p className="d4-ag-strong d4-ag-keyh">
                v{v.versionNumber}
                {inUse ? <D4Badge tone="success">no WhatsApp</D4Badge> : null}
              </p>
              <p className="d4-ag-hint">{[formatDate(v.createdAt), v.createdByName, v.comment].filter(Boolean).join(" · ")}</p>
            </div>
            {inUse && !canRestoreCurrent ? null : (
              <button
                type="button"
                className="d4-btn"
                data-variant="ghost"
                disabled={busy}
                aria-label={`Trazer a versão ${v.versionNumber} para o rascunho`}
                onClick={() => onRestore(v.versionNumber)}
              >
                Trazer para o rascunho
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/* ── Janela de publicar ──────────────────────────────────────────────────── */

function ChangedItemsD4({ added = [], removed = [] }: { added?: string[]; removed?: string[] }) {
  return (
    <span className="d4-ag-keyh">
      {added.map((n, i) => (
        <D4Badge key={`a${i}`} tone="success" icon={<IconPlus aria-hidden />}>
          <span className="d4-sr">Entrou: </span>
          {n}
        </D4Badge>
      ))}
      {removed.map((n, i) => (
        <D4Badge key={`r${i}`} tone="danger" icon={<IconMinus aria-hidden />}>
          <span className="d4-sr">Saiu: </span>
          {n}
        </D4Badge>
      ))}
    </span>
  );
}

const TAKES_ALL = "passa a assumir tudo e pode trocar um dono humano";

function ChangeLinesD4({ lines }: { lines: DiffLine[] }) {
  return (
    <dl className="d4-ag-changes">
      {lines.map((l, i) => (
        <div key={i}>
          <dt>{l.label}</dt>
          <dd>
            {l.warn ? <p className="d4-ag-warn">Atenção: {TAKES_ALL}</p> : null}
            {l.from !== undefined && l.to !== undefined ? (
              <>
                <p>
                  <span className="d4-ag-hint">De </span>
                  <del>{l.from}</del>
                </p>
                <p>
                  <span className="d4-ag-hint">Para </span>
                  {l.to}
                </p>
              </>
            ) : l.added || l.removed ? (
              <ChangedItemsD4 added={l.added} removed={l.removed} />
            ) : (
              <span className="d4-ag-hint">{l.note}</span>
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function ChangeListD4({ changes }: { changes: DiffSection[] }) {
  return (
    <>
      {changes.map((c) => (
        <section key={c.section} className="d4-ag-sub">
          <h4 className="d4-ag-strong">{c.section}</h4>
          {c.lines.length > 0 ? <ChangeLinesD4 lines={c.lines} /> : null}
          {c.groups.map((g) => (
            <div key={g.label} className="d4-ag-stack">
              <p className="d4-ag-label">{g.label}</p>
              {g.added.length > 0 || g.removed.length > 0 ? <ChangedItemsD4 added={g.added} removed={g.removed} /> : null}
              {g.warnAdded?.length ? (
                <p className="d4-ag-warn">
                  Atenção: {g.warnAdded.join(", ")} {TAKES_ALL}
                </p>
              ) : null}
              {g.changed.map((item) => (
                <div key={item.name} className="d4-ag-indent">
                  <p className="d4-ag-strong">{item.name}</p>
                  <ChangeLinesD4 lines={item.lines} />
                </div>
              ))}
              {g.reordered ? <p className="d4-ag-hint">Só a ordem mudou.</p> : null}
            </div>
          ))}
        </section>
      ))}
    </>
  );
}

export function PublishDialogD4({
  open,
  nextVersion,
  firstPublish,
  agentActive,
  changes,
  realClients,
  publishing,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  nextVersion: number;
  firstPublish: boolean;
  agentActive: boolean;
  changes: DiffSection[];
  realClients: boolean;
  publishing: boolean;
  onCancel: () => void;
  onConfirm: (comment: string) => void;
}) {
  // Montado só enquanto aberto: o comentário começa vazio a cada publicação.
  const [comment, setComment] = React.useState("");
  return (
    <FormDialog
      open={open}
      onOpenChange={(o) => !o && onCancel()}
      busy={publishing}
      size="xl"
      className="d4-ag-dlg"
      title={`Publicar a versão ${nextVersion}?`}
      description={
        !agentActive
          ? "A versão fica publicada, mas ele continua desligado. Ligue no topo da tela quando quiser que ele comece a atender."
          : firstPublish
            ? "Ele passa a atender no WhatsApp com esta configuração."
            : "O WhatsApp passa a usar esta configuração agora. Conversas em andamento continuam normalmente."
      }
      footer={
        <>
          <ButtonGlass type="button" variant="glass" className={formDialogCancelClass} onClick={onCancel} disabled={publishing}>
            Cancelar
          </ButtonGlass>
          <ButtonGlass type="button" variant="primary" className={formDialogPrimaryClass} onClick={() => onConfirm(comment.trim())} disabled={publishing}>
            {publishing ? "Publicando…" : `Publicar versão ${nextVersion}`}
          </ButtonGlass>
        </>
      }
    >
      <AgentFormContext.Provider value>
        <div className="d4-ag-flow" data-cols="1">
          {firstPublish ? null : (
            <div className="d4-ag-stack">
              <p className="d4-ag-label">O que muda desde a versão {nextVersion - 1}</p>
              {changes.length === 0 ? <p className="d4-ag-hint">Nada mudou desde a última publicação.</p> : <ChangeListD4 changes={changes} />}
            </div>
          )}
          {realClients ? (
            <div className="d4-callout d4-ag-callout" data-d4-tone="warning">
              <IconAlertTriangle aria-hidden />
              <div className="d4-callout-text">
                <p className="d4-callout-title">Ele vai responder clientes reais.</p>
                <p>Não há números na fase de teste. Para testar só com alguns números, preencha antes a fase de teste em Canais e horários.</p>
              </div>
            </div>
          ) : null}
          <FieldD4 label="O que mudou (opcional)" hint="Aparece no histórico de versões.">
            <Input value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Ex.: novo assunto de agendamento" />
          </FieldD4>
        </div>
      </AgentFormContext.Provider>
    </FormDialog>
  );
}
