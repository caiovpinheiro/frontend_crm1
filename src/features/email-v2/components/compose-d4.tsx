"use client";

/**
 * Janelas de e-mail da nova interface (D4) — protótipo d4-c2.js:
 * - `ComposeDialogD4` (`dlg-c2-email`): Novo e-mail / Responder / Encaminhar;
 * - `AttachDialogD4` (`dlg-c2-anexar`): zona de soltar + escolher do computador + anexos;
 * - `FilePreviewDialogD4` (`dlg-c2-arquivo`): prévia do arquivo com baixar e zoom.
 *
 * Só apresentação: estado e envio vêm de `useComposeState` (compose-view.tsx), o mesmo da
 * clássica. Sem dado na API (desligados, "dado pendente"): rascunho automático, minimizar,
 * Cc/Cco, Modelo, assinatura, Agendar envio, sugestão de contato no Para e os arquivos
 * da conversa no Anexar.
 */
import * as React from "react";
import {
  IconArrowsMaximize,
  IconArrowsMinimize,
  IconCalendarTime,
  IconChevronDown,
  IconChevronLeft,
  IconChevronRight,
  IconChevronUp,
  IconCloudUpload,
  IconDownload,
  IconEye,
  IconFile,
  IconFileTypePdf,
  IconLoader2,
  IconMessageCircle,
  IconMinus,
  IconPaperclip,
  IconPhoto,
  IconPlus,
  IconSend,
  IconTrash,
  IconX,
} from "@tabler/icons-react";

import { D4Tip } from "@/components/crm/d4/d4-tip";
import { D4Select, D4Switch, D4State } from "@/components/crm/d4";
import { D4PendingBadge } from "@/components/crm/d4/d4-pending-badge";
import { FormDialog } from "@/components/ui/form-dialog";
import { cn } from "@/lib/utils";

import type { EmailAccount } from "../api/types";
import { parseEmailAddresses } from "../lib/parse-addresses";
import type { ComposeDraft } from "../utils/compose-draft";
import { EMAIL_ATTACHMENTS_MAX_FILES, EMAIL_ATTACHMENTS_MAX_TOTAL_BYTES, formatBytes } from "./compose-attachments";
import { useComposeState } from "./compose-view";
import { EmailRichEditor } from "./email-rich-editor";

export const EMAIL_PENDING = "Dado pendente: esta opção ainda não está disponível.";

const D4_TITLES = { new: "Novo e-mail", reply: "Responder e-mail", forward: "Encaminhar e-mail" } as const;

/* ───────────── Para: destinatários em chips ───────────── */

function RecipientsD4({ value, onChange, invalid, describedBy }: { value: string; onChange: (v: string) => void; invalid: boolean; describedBy?: string }) {
  const list = React.useMemo(() => value.split(/[,;]+/).map((x) => x.trim()).filter(Boolean), [value]);
  const [text, setText] = React.useState("");
  const commit = (raw: string) => {
    const add = raw.split(/[,;\s]+/).map((x) => x.trim()).filter(Boolean);
    if (!add.length) return;
    onChange([...list, ...add].join(", "));
    setText("");
  };
  return (
    <div className="d4-em-rcp" data-invalid={invalid ? "" : undefined}>
      {list.map((r, i) => (
        <span key={`${r}-${i}`} className="d4-em-rchip" data-invalid={parseEmailAddresses(r).length ? undefined : ""}>
          <span>{r}</span>
          <button type="button" aria-label={`Remover ${r}`} onClick={() => onChange(list.filter((_, j) => j !== i).join(", "))}>
            <IconX aria-hidden />
          </button>
        </span>
      ))}
      <input
        id="d4-em-to"
        type="text"
        value={text}
        placeholder={list.length ? "" : "Nome ou e-mail"}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        autoComplete="off"
        onChange={(e) => {
          const v = e.target.value;
          if (/[,;]$/.test(v)) commit(v.slice(0, -1));
          else setText(v);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" && text.trim()) {
            e.preventDefault();
            commit(text);
          } else if (e.key === "Backspace" && !text && list.length) {
            onChange(list.slice(0, -1).join(", "));
          }
        }}
        onBlur={() => commit(text)}
      />
    </div>
  );
}

/* ───────────── Novo / Responder / Encaminhar ───────────── */

export function ComposeDialogD4({
  open,
  accounts,
  draft,
  onClose,
  onSent,
}: {
  open: boolean;
  accounts: EmailAccount[];
  draft: ComposeDraft;
  onClose: () => void;
  onSent: (id: string) => void;
}) {
  const { editorRef, ...c } = useComposeState({ accounts, draft, onSent });
  const [full, setFull] = React.useState(false);
  const [attachOpen, setAttachOpen] = React.useState(false);
  const [preview, setPreview] = React.useState<number | null>(null);
  const dirty = Boolean(parseEmailAddresses(c.to).length || c.subject.trim() !== (draft.subject ?? "").trim() || c.attachmentFiles.length);

  return (
    <>
      <FormDialog
        open={open}
        onOpenChange={(o) => !o && onClose()}
        title={D4_TITLES[draft.mode]}
        description={(
          <span className="d4-em-save">
            Rascunho automático <D4PendingBadge title="Ainda não dá para guardar rascunho: o que você escrever some se fechar a janela." />
          </span>
        )}
        size="2xl"
        busy={c.loading}
        dirty={dirty}
        mobileFullScreen
        className={cn("d4-em-dlg", full && "d4-em-dlg-full")}
        bodyClassName="d4-em-dbody"
        headerAccessory={
          <span className="d4-em-hbtns">
            <D4Tip>
              <button type="button" className="d4-em-hbtn" disabled aria-label="Minimizar para o canto da tela" title="Dado pendente: ainda não dá para minimizar a janela do e-mail.">
                <IconMinus aria-hidden />
              </button>
            </D4Tip>
            <button type="button" className="d4-em-hbtn d4-em-wide" aria-pressed={full} aria-label="Tela cheia" onClick={() => setFull((f) => !f)}>
              {full ? <IconArrowsMinimize aria-hidden /> : <IconArrowsMaximize aria-hidden />}
            </button>
          </span>
        }
        footer={
          <div className="d4-em-foot">
            <button type="button" className="d4-btn d4-em-discard" onClick={onClose} disabled={c.loading}>
              <IconTrash aria-hidden />
              Descartar
            </button>
            <span className="d4-em-foot-sp" />
            <span className="d4-em-later">
              <D4PendingBadge title="Ainda não dá para agendar: o e-mail sai na hora, em Enviar." />
              <button type="button" className="d4-btn d4-em-sec" disabled>
                <IconCalendarTime aria-hidden />
                Agendar envio
              </button>
            </span>
            <button type="button" className="d4-btn d4-em-primary" onClick={() => void c.handleSend()} disabled={c.loading}>
              {c.loading ? <IconLoader2 aria-hidden className="animate-spin" /> : <IconSend aria-hidden />}
              {c.loading ? "Enviando…" : "Enviar"}
            </button>
          </div>
        }
      >
        <div
          className="d4-em-form"
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
              e.preventDefault();
              void c.handleSend();
            }
          }}
        >
          <label className="d4-em-lbl" htmlFor="d4-em-from">
            De
          </label>
          <div title={accounts.length === 1 ? "Só há uma conta de e-mail conectada. Conecte outra para escolher." : accounts.length === 0 ? "Nenhuma conta de e-mail conectada." : undefined}>
            <D4Select
              id="d4-em-from"
              className="d4-em-ctl"
              aria-label="De"
              value={c.accountId}
              onValueChange={c.setAccountId}
              disabled={accounts.length < 2}
              options={accounts.map((a) => ({ value: a.id, label: a.email }))}
              placeholder="Escolha a conta"
            />
          </div>
          {c.errors.accountId ? <p className="d4-em-err d4-em-full">{c.errors.accountId}</p> : null}

          <label className="d4-em-lbl" htmlFor="d4-em-to">
            Para
          </label>
          <div className="d4-em-torow">
            <RecipientsD4
              value={c.to}
              invalid={Boolean(c.errors.to)}
              describedBy={c.errors.to ? "d4-em-to-err" : undefined}
              onChange={(v) => {
                c.setTo(v);
                if (c.errors.to)
                  c.setErrors((p) => {
                    const next = { ...p };
                    delete next.to;
                    return next;
                  });
              }}
            />
            <span className="d4-em-ccs">
              <button type="button" className="d4-btn d4-em-ghost" aria-expanded={false} disabled>
                Cc
              </button>
              <button type="button" className="d4-btn d4-em-ghost" aria-expanded={false} disabled>
                Cco
              </button>
              <D4PendingBadge title="Ainda não dá para mandar cópia (Cc) nem cópia oculta (Cco). Para mais gente, ponha os endereços em Para." />
            </span>
          </div>
          {c.errors.to ? (
            <p id="d4-em-to-err" className="d4-em-err d4-em-full">
              {c.errors.to}
            </p>
          ) : null}

          <label className="d4-em-lbl" htmlFor="d4-em-subject">
            Assunto
          </label>
          <input id="d4-em-subject" type="text" className="d4-fld-ctl d4-em-ctl" value={c.subject} onChange={(e) => c.setSubject(e.target.value)} />

          <label className="d4-em-lbl" htmlFor="d4-em-tpl">
            Modelo
          </label>
          <div className="d4-em-tplrow">
            <D4Select id="d4-em-tpl" className="d4-em-ctl" aria-label="Modelo" value="" disabled onValueChange={() => undefined} options={[{ value: "", label: "Em branco" }]} />
            <D4PendingBadge title="Ainda não há modelos de e-mail para escolher." />
          </div>
        </div>

        <EmailRichEditor
          ref={editorRef}
          key={c.editorKey}
          variant="d4"
          ariaLabel="Mensagem"
          content={c.bodyHtml}
          onChange={(html, text) => {
            c.setBodyHtml(html);
            c.setBodyText(text);
          }}
          placeholder="Escreva a mensagem…"
          minHeight="176px"
          toolbarEnd={
            <button type="button" className="d4-em-tb-btn" aria-label="Anexar arquivo" title="Anexar arquivo" disabled={c.loading} onClick={() => setAttachOpen(true)}>
              <IconPaperclip aria-hidden />
              {c.attachmentFiles.length ? <span className="d4-count d4-em-tb-count">{c.attachmentFiles.length}</span> : null}
            </button>
          }
        />

        {c.attachmentFiles.length ? (
          <ul className="d4-em-files" aria-label="Anexos">
            {c.attachmentFiles.map((f, i) => (
              <li key={`${f.name}-${i}`} className="d4-em-fchip">
                <button type="button" className="d4-em-fopen" onClick={() => setPreview(i)}>
                  <IconPaperclip aria-hidden />
                  <span>{f.name}</span>
                  <span className="d4-em-meta">{formatBytes(f.size)}</span>
                </button>
                <button type="button" className="d4-em-fx" aria-label={`Remover ${f.name}`} disabled={c.loading} onClick={() => c.removeAttachment(i)}>
                  <IconX aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        ) : null}

        <div className="d4-em-switch">
          <D4Switch checked={false} disabled title={EMAIL_PENDING} label={
              <>
                Incluir assinatura <D4PendingBadge title="Ainda não dá para cadastrar a assinatura do e-mail." />
              </>
            } onCheckedChange={() => undefined} />
        </div>

        {c.errors.send || c.attachmentsError ? (
          <p className="d4-em-err" role="alert">
            {c.errors.send ?? c.attachmentsError}
          </p>
        ) : null}
        {c.attachmentsInput}
      </FormDialog>

      <AttachDialogD4
        open={attachOpen}
        onOpenChange={setAttachOpen}
        files={c.attachmentFiles}
        error={c.attachmentsError}
        onPick={c.openAttachments}
        onDropFiles={c.addAttachments}
        onRemove={c.removeAttachment}
        onView={(i) => setPreview(i)}
      />
      <FilePreviewDialogD4 files={c.attachmentFiles} index={preview} onIndex={setPreview} />
    </>
  );
}

/* ───────────── Anexar arquivo ───────────── */

function fileKind(f: File): { Icon: typeof IconFile; label: string } {
  if (f.type.startsWith("image/")) return { Icon: IconPhoto, label: "Imagem" };
  if (f.type === "application/pdf") return { Icon: IconFileTypePdf, label: "PDF" };
  return { Icon: IconFile, label: "Arquivo" };
}

export function AttachDialogD4({
  open,
  onOpenChange,
  files,
  error,
  onPick,
  onDropFiles,
  onRemove,
  onView,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  files: File[];
  error: string | null;
  onPick: () => void;
  onDropFiles: (list: FileList | File[] | null) => void;
  onRemove: (i: number) => void;
  onView: (i: number) => void;
}) {
  const [over, setOver] = React.useState(false);
  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Anexar arquivo"
      description={`Até ${EMAIL_ATTACHMENTS_MAX_FILES} arquivos, ${formatBytes(EMAIL_ATTACHMENTS_MAX_TOTAL_BYTES)} no total.`}
      size="md"
      className="d4-em-ax"
      footer={
        <button type="button" className="d4-btn d4-em-ghost" onClick={() => onOpenChange(false)}>
          Fechar
        </button>
      }
    >
      <button
        type="button"
        className="d4-em-drop"
        data-over={over ? "" : undefined}
        onClick={onPick}
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          onDropFiles(e.dataTransfer.files);
        }}
      >
        <IconCloudUpload aria-hidden />
        <strong>Escolher do computador</strong>
        <span className="d4-em-meta">ou arraste o arquivo para cá</span>
      </button>
      {error ? (
        <p className="d4-em-err" role="alert">
          {error}
        </p>
      ) : null}
      <p className="d4-em-label">Anexados neste e-mail</p>
      {files.length ? (
        <ul className="d4-em-axlist">
          {files.map((f, i) => {
            const k = fileKind(f);
            return (
              <li key={`${f.name}-${i}`} className="d4-em-axfile">
                <span className="d4-em-tile">
                  <k.Icon aria-hidden />
                </span>
                <span className="d4-em-axmain">
                  <strong>{f.name}</strong>
                  <span className="d4-em-meta">
                    {k.label} · {formatBytes(f.size)}
                  </span>
                </span>
                <span className="d4-em-axacts">
                  <button type="button" className="d4-btn d4-em-ghost d4-em-sm" aria-label={`Ver ${f.name}`} onClick={() => onView(i)}>
                    <IconEye aria-hidden />
                    Ver
                  </button>
                  <button type="button" className="d4-btn d4-em-sec d4-em-sm" aria-label={`Remover ${f.name}`} onClick={() => onRemove(i)}>
                    Remover
                  </button>
                </span>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="d4-em-meta">Nenhum arquivo anexado. Os arquivos desta conversa ainda não aparecem aqui.</p>
      )}
    </FormDialog>
  );
}

/* ───────────── Prévia de arquivo ───────────── */

export function FilePreviewDialogD4({ files, index, onIndex }: { files: File[]; index: number | null; onIndex: (i: number | null) => void }) {
  const file = index != null ? files[index] : undefined;
  const url = React.useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  React.useEffect(() => () => {
    if (url) URL.revokeObjectURL(url);
  }, [url]);
  const [zoom, setZoom] = React.useState(100);
  const isImage = Boolean(file?.type.startsWith("image/"));
  const k = file ? fileKind(file) : null;
  const go = (d: number) => {
    if (index == null || !files.length) return;
    setZoom(100);
    onIndex((index + d + files.length) % files.length);
  };
  return (
    <FormDialog
      open={Boolean(file)}
      onOpenChange={(o) => !o && onIndex(null)}
      title={file?.name ?? "Prévia"}
      description={file ? `${formatBytes(file.size)} · ${k?.label}` : undefined}
      icon={
        k ? (
          <span className="d4-em-tile">
            <k.Icon aria-hidden />
          </span>
        ) : undefined
      }
      size="2xl"
      mobileFullScreen
      className="d4-em-lb"
      bodyClassName="d4-em-lbbody"
      headerAccessory={
        <span className="d4-em-lbacts">
          {url && file ? (
            <a className="d4-btn d4-em-sec d4-em-sm" href={url} download={file.name}>
              <IconDownload aria-hidden />
              Baixar
            </a>
          ) : null}
          <button type="button" className="d4-btn d4-em-sec d4-em-sm" disabled title={EMAIL_PENDING}>
            <IconMessageCircle aria-hidden />
            Abrir na conversa
          </button>
        </span>
      }
      footer={
        <span className="d4-em-meta d4-em-num" role="status">
          {index != null ? `${index + 1} de ${files.length}` : ""}
        </span>
      }
    >
      <div className="d4-em-lbstage">
        <button type="button" className="d4-btn d4-em-sec d4-em-nav" aria-label="Arquivo anterior" disabled={files.length < 2} onClick={() => go(-1)}>
          <IconChevronLeft aria-hidden />
        </button>
        <div className="d4-em-paper" tabIndex={0} role="region" aria-label={`Prévia de ${file?.name ?? "arquivo"}`}>
          {isImage && url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={url} alt={`Prévia de ${file?.name}`} style={{ width: `${zoom}%` }} />
          ) : (
            <D4State kind="error" title="Não foi possível carregar a prévia" text="Este tipo de arquivo não abre aqui. Baixe o arquivo para ver." />
          )}
        </div>
        <button type="button" className="d4-btn d4-em-sec d4-em-nav" aria-label="Próximo arquivo" disabled={files.length < 2} onClick={() => go(1)}>
          <IconChevronRight aria-hidden />
        </button>
        <div className="d4-em-lbtools" role="group" aria-label="Página e zoom">
          <button type="button" className="d4-btn d4-em-ib" aria-label="Página anterior" disabled>
            <IconChevronUp aria-hidden />
          </button>
          <span className="d4-em-meta d4-em-num">Página 1 de 1</span>
          <button type="button" className="d4-btn d4-em-ib" aria-label="Próxima página" disabled>
            <IconChevronDown aria-hidden />
          </button>
          <span className="d4-em-tb-sep" aria-hidden />
          <button type="button" className="d4-btn d4-em-ib" aria-label="Diminuir zoom" disabled={!isImage || zoom <= 50} onClick={() => setZoom((z) => z - 25)}>
            <IconMinus aria-hidden />
          </button>
          <span className="d4-em-meta d4-em-num">{zoom}%</span>
          <button type="button" className="d4-btn d4-em-ib" aria-label="Aumentar zoom" disabled={!isImage || zoom >= 200} onClick={() => setZoom((z) => z + 25)}>
            <IconPlus aria-hidden />
          </button>
        </div>
      </div>
    </FormDialog>
  );
}
