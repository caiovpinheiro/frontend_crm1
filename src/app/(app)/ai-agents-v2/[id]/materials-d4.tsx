"use client";

/** Materiais na nova interface (D4) — protótipo d4-ag.js `SABE.materiais`, `add-file` e `add-text`. */
import * as React from "react";
import {
  IconAlertTriangle,
  IconDownload,
  IconFileImport,
  IconFileText,
  IconFileTypePdf,
  IconLoader2,
  IconPencil,
  IconRefresh,
  IconTrash,
} from "@tabler/icons-react";

import { D4Tip } from "@/components/crm/d4/d4-tip";
import { ButtonGlass } from "@/components/crm/button-glass";
import { D4Badge } from "@/components/crm/d4";
import { FormDialog, formDialogCancelClass, formDialogPrimaryClass } from "@/components/ui/form-dialog";

import { FieldD4, Input, Switch, Textarea } from "./form";
import { MaterialAttachments } from "./material-attachments";

export type MaterialRow = {
  id: string;
  title: string;
  /** Tamanho e data, já escritos. */
  meta: string;
  status: "PENDING" | "INDEXING" | "READY" | "FAILED";
  chunks: number;
  error?: string | null;
  /** Está nos materiais permitidos do agente. */
  allowed: boolean;
  /** Permitido no agente ou em algum assunto. */
  released: boolean;
  busy?: "retry" | "remove";
};

function StatusBadge({ row }: { row: MaterialRow }) {
  if (row.status === "READY") return <D4Badge tone="success">Pronto · {row.chunks} {row.chunks === 1 ? "trecho" : "trechos"}</D4Badge>;
  if (row.status === "FAILED") return <D4Badge tone="danger" icon={<IconAlertTriangle aria-hidden />}>Não foi lido</D4Badge>;
  return <D4Badge tone="info" icon={<IconLoader2 className="animate-spin" aria-hidden />}>Processando</D4Badge>;
}

export function MaterialRowsD4({
  rows,
  onAllow,
  onRetry,
  onEdit,
  onDownload,
  onReplace,
  onRemove,
}: {
  rows: MaterialRow[];
  onAllow: (id: string, on: boolean) => void;
  onRetry: (id: string) => void;
  onEdit: (id: string) => void;
  onDownload: (id: string) => void;
  onReplace: (id: string) => void;
  onRemove: (id: string) => void;
}) {
  if (rows.length === 0) return <p className="d4-ag-hint">Nenhum material enviado. Sem materiais, ele responde só com as regras e os dados do cliente.</p>;
  return (
    <ul className="d4-ag-docs">
      {rows.map((d) => {
        const Glyph = /\.pdf$/i.test(d.title) ? IconFileTypePdf : IconFileText;
        return (
          <li key={d.id} className="d4-ag-doc">
            <label className="d4-ag-tick">
              <Switch
                checked={d.allowed}
                disabled={d.status === "FAILED" && !d.allowed}
                onCheckedChange={(v) => onAllow(d.id, v)}
                aria-label={`Pode consultar: ${d.title}`}
              />
            </label>
            <div className="d4-ag-doct">
              <p className="d4-ag-strong">
                <Glyph aria-hidden />
                <span>{d.title}</span>
              </p>
              <p className="d4-ag-hint">{d.meta}</p>
              {d.status === "FAILED" && d.error ? (
                <p className="d4-ag-warn">{d.error}</p>
              ) : !d.released && d.status === "READY" ? (
                <p className="d4-ag-hint">Não está nos materiais permitidos nem em nenhum assunto: o agente não consulta.</p>
              ) : null}
            </div>
            <StatusBadge row={d} />
            <div className="d4-ag-acts">
              {d.status === "FAILED" ? (
                <D4Tip>
                  <button type="button" className="d4-btn" data-variant="icon" aria-label={`Tentar processar ${d.title} de novo`} title="Tentar de novo" disabled={d.busy === "retry"} onClick={() => onRetry(d.id)}>
                    <IconRefresh aria-hidden />
                  </button>
                </D4Tip>
              ) : null}
              <D4Tip>
                <button type="button" className="d4-btn" data-variant="icon" aria-label={`Editar ${d.title}`} title="Editar" onClick={() => onEdit(d.id)}>
                  <IconPencil aria-hidden />
                </button>
              </D4Tip>
              <D4Tip>
                <button type="button" className="d4-btn" data-variant="icon" aria-label={`Baixar ${d.title}`} title="Baixar" onClick={() => onDownload(d.id)}>
                  <IconDownload aria-hidden />
                </button>
              </D4Tip>
              <D4Tip>
                <button type="button" className="d4-btn" data-variant="icon" aria-label={`Trocar o conteúdo de ${d.title} por um arquivo`} title="Trocar o conteúdo por um arquivo" onClick={() => onReplace(d.id)}>
                  <IconFileImport aria-hidden />
                </button>
              </D4Tip>
              <D4Tip>
                <button type="button" className="d4-btn" data-variant="icon" aria-label={`Remover material: ${d.title}`} title="Remover" disabled={d.busy === "remove"} onClick={() => onRemove(d.id)}>
                  <IconTrash aria-hidden />
                </button>
              </D4Tip>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/** O <dialog> põe o foco no botão de fechar; aqui ele começa no primeiro campo. No toque fica na janela: o teclado não abre sozinho. */
function useFirstField(open: boolean) {
  const ref = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    if (!open || window.matchMedia?.("(pointer: coarse)").matches) return;
    const t = window.setTimeout(() => ref.current?.querySelector<HTMLElement>("input, textarea")?.focus(), 0);
    return () => window.clearTimeout(t);
  }, [open]);
  return ref;
}

type DialogShell = { open: boolean; onClose: () => void; pending: boolean; error: string | null };

function MaterialDialog({
  open,
  onClose,
  pending,
  error,
  title,
  description,
  confirm,
  ready,
  onConfirm,
  wide,
  softCancel,
  children,
}: DialogShell & {
  title: string;
  description: string;
  confirm: string;
  ready: boolean;
  onConfirm: () => void;
  wide?: boolean;
  /** Cancelar cinza, como o protótipo em "Adicionar arquivo" e "Adicionar texto". */
  softCancel?: boolean;
  children: React.ReactNode;
}) {
  const ref = useFirstField(open);
  return (
    <FormDialog
      open={open}
      onOpenChange={(v) => !v && onClose()}
      busy={pending}
      title={title}
      description={description}
      size={wide ? "xl" : "md"}
      className="d4-ag-dlg"
      footer={
        <>
          <ButtonGlass type="button" variant="glass" data-d4-role={softCancel ? "cancel-soft" : undefined} className={formDialogCancelClass} onClick={onClose} disabled={pending}>
            Cancelar
          </ButtonGlass>
          <ButtonGlass type="button" variant="primary" className={formDialogPrimaryClass} onClick={onConfirm} disabled={!ready || pending}>
            {pending ? "Salvando…" : confirm}
          </ButtonGlass>
        </>
      }
    >
      <div ref={ref} className="d4-ag-flow" data-cols="1">
        {children}
        {error ? (
          <p className="d4-ag-err" role="alert">
            {error}
          </p>
        ) : null}
      </div>
    </FormDialog>
  );
}

export function AddFileDialogD4({ file, onFile, onAdd, ...shell }: DialogShell & { file: File | null; onFile: (f: File | null) => void; onAdd: () => void }) {
  return (
    <MaterialDialog
      {...shell}
      softCancel
      title="Adicionar arquivo"
      description="O sistema lê o texto do arquivo e divide em trechos. PDF escaneado (foto) não é lido."
      confirm="Adicionar"
      ready={Boolean(file)}
      onConfirm={onAdd}
    >
      <FieldD4 label="Arquivo" hint="Formatos aceitos: .txt, .md, .csv, .tsv, .docx e .pdf. Tamanho máximo 10 MB. PDFs escaneados não são lidos.">
        <Input type="file" accept=".txt,.md,.csv,.tsv,.doc,.docx,.pdf" onChange={(e) => onFile(e.target.files?.[0] ?? null)} />
      </FieldD4>
    </MaterialDialog>
  );
}

export function AddTextDialogD4({
  title,
  content,
  onTitle,
  onContent,
  onAdd,
  ...shell
}: DialogShell & { title: string; content: string; onTitle: (v: string) => void; onContent: (v: string) => void; onAdd: () => void }) {
  return (
    <MaterialDialog
      {...shell}
      softCancel
      title="Adicionar texto"
      description="Cole um texto ou uma lista de perguntas e respostas. O sistema divide em trechos para ele consultar."
      confirm="Adicionar"
      ready={Boolean(title.trim() && content.trim())}
      onConfirm={onAdd}
    >
      <FieldD4 label="Título">
        <Input value={title} placeholder="Ex.: Perguntas frequentes sobre entrega" onChange={(e) => onTitle(e.target.value)} />
      </FieldD4>
      <FieldD4 label="Conteúdo" hint="Texto puro ou Markdown.">
        <Textarea rows={7} value={content} placeholder="Cole ou importe o conteúdo do material…" onChange={(e) => onContent(e.target.value)} />
      </FieldD4>
    </MaterialDialog>
  );
}

export function EditMaterialDialogD4({
  agentId,
  docId,
  docTitle,
  loading,
  title,
  content,
  onTitle,
  onContent,
  onSave,
  ...shell
}: DialogShell & {
  agentId: string;
  docId: string | null;
  docTitle: string;
  loading: boolean;
  title: string;
  content: string;
  onTitle: (v: string) => void;
  onContent: (v: string) => void;
  onSave: () => void;
}) {
  return (
    <MaterialDialog
      {...shell}
      wide
      title={docTitle || "Material"}
      description="Edite o título e o conteúdo do material. Ao salvar, o agente lê o texto de novo. Os anexos abaixo são salvos na hora."
      confirm="Salvar"
      ready={!loading && Boolean(title.trim()) && content.trim().length >= 10}
      onConfirm={onSave}
    >
      {loading ? (
        <p className="d4-ag-hint" role="status">
          Carregando conteúdo…
        </p>
      ) : null}
      <FieldD4 label="Título">
        <Input value={title} placeholder="Título do material" onChange={(e) => onTitle(e.target.value)} />
      </FieldD4>
      <FieldD4 label="Conteúdo" hint={`${content.length.toLocaleString("pt-BR")} caracteres`}>
        <Textarea rows={12} value={content} placeholder="Cole ou importe o conteúdo do material…" onChange={(e) => onContent(e.target.value)} />
      </FieldD4>
      {docId ? <MaterialAttachments agentId={agentId} docId={docId} /> : null}
    </MaterialDialog>
  );
}
