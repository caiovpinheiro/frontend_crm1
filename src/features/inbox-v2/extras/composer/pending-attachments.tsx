import type { Dispatch, SetStateAction } from "react";
import { IconEye, IconFile, IconPaperclip, IconX } from "@tabler/icons-react";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";
import { resolveChatMediaUrl } from "@/lib/chat-media-url";
import { formatFileSize } from "./attachment-helpers";
import type { PendingFile, PendingMedia } from "./types";

/** Anexo(s) encostado(s) por um modelo/mensagem rápida — vão junto no envio. */
export function PendingMediaChips({
  pendingMediaList,
  setPendingMediaList,
}: {
  pendingMediaList: PendingMedia[];
  setPendingMediaList: Dispatch<SetStateAction<PendingMedia[]>>;
}) {
  const d4 = useUiD4Active();
  if (d4) {
    return (
      <div className="d4-jan-att">
        {pendingMediaList.map((media, i) => {
          const before = i > 0 ? media.messageBefore?.trim() : "";
          const gradeHref = media.kind === "grade" ? resolveChatMediaUrl(media.url) : null;
          const name = media.name?.trim() || "Anexo do modelo";
          return (
            <div key={`${media.url}-${i}`} className="d4-jan-achip">
              <IconPaperclip size={18} aria-hidden />
              <span className="d4-jan-row-t">
                <b>{name}</b>
                <span>{media.sendBeforeText ? "imagem com a mensagem (legenda)" : "será enviado junto"}</span>
                {before ? <span>Antes: “{before}”</span> : null}
              </span>
              {media.kind === "grade" && gradeHref ? (
                <a className="d4-btn" href={gradeHref} target="_blank" rel="noopener noreferrer" title="Abrir a grade para conferir antes de enviar">
                  <IconEye size={16} aria-hidden />
                  <span>Visualizar grade</span>
                </a>
              ) : null}
              <button type="button" className="d4-jan-icbtn" aria-label={`Remover ${name}`} onClick={() => setPendingMediaList((prev) => prev.filter((_, idx) => idx !== i))}>
                <IconX size={16} />
              </button>
            </div>
          );
        })}
      </div>
    );
  }
  return (
    <div className="mb-2 flex flex-col gap-1.5">
      {pendingMediaList.map((media, i) => {
        const before = i > 0 ? media.messageBefore?.trim() : "";
        const gradeHref = media.kind === "grade" ? resolveChatMediaUrl(media.url) : null;
        return (
          <div
            key={`${media.url}-${i}`}
            className="flex items-center gap-2 rounded-[var(--radius-md)] border border-[var(--glass-border)] bg-[var(--glass-bg-strong)] px-3 py-2 shadow-[var(--glass-shadow-sm)]"
          >
            <div className="flex shrink-0 items-center justify-center rounded-full bg-[var(--brand-primary)]/12 p-1.5 text-[var(--brand-primary)]">
              <IconPaperclip size={14} />
            </div>
            <div className="min-w-0 flex-1">
              <span className="block truncate font-body text-[12px] text-[var(--text-secondary)]">
                {media.name?.trim() || "Anexo do modelo"} ·{" "}
                {media.sendBeforeText
                  ? "imagem com a mensagem (legenda)"
                  : "será enviado junto"}
              </span>
              {before ? (
                <span className="block truncate font-body text-[11px] italic text-[var(--text-muted)]">
                  Antes: &ldquo;{before}&rdquo;
                </span>
              ) : null}
            </div>
            {media.kind === "grade" && gradeHref ? (
              // Só abre o arquivo (nova aba: o navegador exibe o PDF e permite baixar);
              // não envia nada nem tira o anexo da barra.
              <a
                href={gradeHref}
                target="_blank"
                rel="noopener noreferrer"
                title="Abrir a grade para conferir antes de enviar"
                className="inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-1 font-body text-[11.5px] text-[var(--text-secondary)] transition-colors hover:bg-[var(--glass-bg-overlay)] hover:text-[var(--brand-primary)]"
              >
                <IconEye size={14} />
                Visualizar grade
              </a>
            ) : null}
            <button
              type="button"
              onClick={() => setPendingMediaList((prev) => prev.filter((_, idx) => idx !== i))}
              aria-label="Remover anexo"
              className="shrink-0 rounded-full p-1 text-[var(--text-muted)] transition-colors hover:bg-[var(--glass-bg-overlay)] hover:text-[var(--text-primary)]"
            >
              <IconX size={14} />
            </button>
          </div>
        );
      })}
    </div>
  );
}

/** Overlay de drop — arquivo do SO sendo arrastado sobre a página. */
export function FileDropOverlay() {
  const d4 = useUiD4Active();
  if (d4) {
    return (
      <div aria-hidden className="d4-jan-drop">
        <div>
          <IconPaperclip size={24} />
          <p className="d4-jan-label">Solte para anexar à conversa</p>
          <p>O arquivo fica no campo de mensagem; você escreve a legenda e envia.</p>
        </div>
      </div>
    );
  }
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 z-[90] flex items-center justify-center bg-[var(--brand-primary)]/10 backdrop-blur-[2px]"
    >
      <div className="flex items-center gap-3 rounded-[var(--radius-2xl)] border-2 border-dashed border-[var(--brand-primary)] bg-[var(--glass-bg-strong)] px-6 py-4 shadow-[var(--glass-shadow-lg)]">
        <IconPaperclip size={22} className="text-[var(--brand-primary)]" />
        <div className="font-body">
          <p className="text-[14px] font-semibold text-[var(--text-primary)]">
            Solte para anexar à conversa
          </p>
          <p className="text-[12px] text-[var(--text-secondary)]">
            O arquivo fica no composer; você escreve a legenda e envia.
          </p>
        </div>
      </div>
    </div>
  );
}

/** Arquivos encostados (colados, arrastados ou anexados) — enviados no próximo envio. */
export function PendingFileChips({
  pendingFiles,
  removePendingFile,
}: {
  pendingFiles: PendingFile[];
  removePendingFile: (id: string) => void;
}) {
  const d4 = useUiD4Active();
  if (d4) {
    return (
      <div className="d4-jan-att">
        {pendingFiles.map((f) => (
          <div key={f.id} className="d4-jan-achip">
            {f.previewUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={f.previewUrl} alt={f.name} />
            ) : (
              <IconFile size={20} aria-hidden />
            )}
            <span className="d4-jan-row-t">
              <b>{f.name}</b>
              <span>{formatFileSize(f.file.size)}</span>
            </span>
            <button type="button" className="d4-jan-icbtn" aria-label={`Remover ${f.name}`} onClick={() => removePendingFile(f.id)}>
              <IconX size={16} />
            </button>
          </div>
        ))}
      </div>
    );
  }
  return (
    <div className="mb-2 flex flex-wrap gap-2">
      {pendingFiles.map((f) => (
        <div
          key={f.id}
          className="flex items-center gap-2 rounded-[var(--radius-md)] border border-[var(--glass-border)] bg-[var(--glass-bg-strong)] px-2 py-1.5 shadow-[var(--glass-shadow-sm)]"
        >
          {f.previewUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={f.previewUrl}
              alt={f.name}
              className="h-16 w-16 shrink-0 rounded-[var(--radius-sm)] object-cover"
            />
          ) : (
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--radius-sm)] bg-[var(--brand-primary)]/10 text-[var(--brand-primary)]">
              <IconFile size={18} />
            </span>
          )}
          <span className="flex min-w-0 flex-col">
            <span className="max-w-[160px] truncate font-body text-[12px] text-[var(--text-primary)]">
              {f.name}
            </span>
            <span className="font-body text-[10.5px] text-[var(--text-muted)]">
              {formatFileSize(f.file.size)}
            </span>
          </span>
          <button
            type="button"
            onClick={() => removePendingFile(f.id)}
            aria-label="Remover anexo"
            className="shrink-0 rounded-full p-1 text-[var(--text-muted)] transition-colors hover:bg-[var(--glass-bg-overlay)] hover:text-[var(--text-primary)]"
          >
            <IconX size={14} />
          </button>
        </div>
      ))}
    </div>
  );
}
