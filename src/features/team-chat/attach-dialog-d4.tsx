"use client";

/**
 * Janela "Anexar arquivo" do Bwipo Chat na nova interface (protótipo `dlg-c2-anexar`, d4-c2.js).
 * Abre pelo ⋯ do campo de mensagem ("Arquivos desta conversa"); o clipe vai direto à escolha do arquivo.
 * "Escolher do computador" e arrastar põem os arquivos no composer, como o clipe da clássica.
 * "Arquivos desta conversa" lista os anexos já enviados na sala (dados das mensagens carregadas):
 * "Ver" abre o arquivo; "Anexar" de novo fica desligado (dado pendente: a API de envio só
 * aceita arquivo novo, enviado pelo upload).
 */
import { useRef, useState } from "react";
import {
  IconCloudUpload,
  IconEye,
  IconFile,
  IconFileTypePdf,
  IconMicrophone,
  IconMovie,
  IconPhoto,
} from "@tabler/icons-react";

import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import { formatClock, formatDayLabel } from "./helpers";
import type { TeamChatAttachment } from "./types";

export type ConversationFile = TeamChatAttachment & { createdAt: string; key: string };

const KIND_LABEL: Record<TeamChatAttachment["kind"], string> = {
  image: "Imagem",
  audio: "Áudio",
  video: "Vídeo",
  file: "Arquivo",
  sticker: "Figurinha",
};

function fileIcon(f: TeamChatAttachment) {
  if (f.kind === "image" || f.kind === "sticker") return IconPhoto;
  if (f.kind === "audio") return IconMicrophone;
  if (f.kind === "video") return IconMovie;
  if (f.mimeType === "application/pdf" || /\.pdf$/i.test(f.name)) return IconFileTypePdf;
  return IconFile;
}

function sizeText(size: number) {
  if (!size) return "";
  if (size < 1024 * 1024) return `${Math.max(1, Math.round(size / 1024))} KB`;
  return `${(size / (1024 * 1024)).toFixed(1).replace(".", ",")} MB`;
}

/** "PDF · 412 KB · hoje, 09:15" (protótipo). */
export function conversationFileMeta(f: ConversationFile): string {
  const kind = f.mimeType === "application/pdf" || /\.pdf$/i.test(f.name) ? "PDF" : KIND_LABEL[f.kind];
  const when = `${formatDayLabel(f.createdAt).toLowerCase()}, ${formatClock(f.createdAt)}`;
  return [kind, sizeText(f.size), when].filter(Boolean).join(" · ");
}

export function AttachDialogD4({
  open,
  onOpenChange,
  files,
  onFiles,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  files: ConversationFile[];
  onFiles: (files: File[]) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const list = files.filter((f) => f.url && f.kind !== "sticker");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="md" panelClassName="d4-chat-ax">
        <DialogHeader>
          <DialogTitle>Anexar arquivo</DialogTitle>
          <DialogDescription>Imagem, PDF, áudio, vídeo ou documento de até 16 MB.</DialogDescription>
        </DialogHeader>
        <DialogClose />
        <button
          type="button"
          className="d4-chat-ax-drop"
          data-over={over ? "" : undefined}
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setOver(false);
            const dropped = Array.from(e.dataTransfer.files ?? []);
            if (dropped.length) onFiles(dropped);
          }}
        >
          <IconCloudUpload aria-hidden />
          <strong>Escolher do computador</strong>
          <span>ou arraste o arquivo para cá</span>
        </button>
        <input
          ref={inputRef}
          type="file"
          multiple
          hidden
          aria-hidden="true"
          tabIndex={-1}
          onChange={(e) => {
            const picked = Array.from(e.target.files ?? []);
            e.target.value = "";
            if (picked.length) onFiles(picked);
          }}
        />
        <p className="d4-chat-ax-label" id="d4-chat-ax-files">
          Arquivos desta conversa
        </p>
        {list.length === 0 ? (
          <p className="d4-chat-ax-none">Nenhum arquivo enviado nesta conversa ainda.</p>
        ) : (
          <ul className="d4-chat-ax-list" aria-labelledby="d4-chat-ax-files">
            {list.map((f) => {
              const Icon = fileIcon(f);
              return (
                <li key={f.key} className="d4-chat-ax-file">
                  <span className="d4-tile" aria-hidden="true">
                    <Icon />
                  </span>
                  <span className="d4-chat-ax-tx">
                    <strong>{f.name || KIND_LABEL[f.kind]}</strong>
                    <span>{conversationFileMeta(f)}</span>
                  </span>
                  <span className="d4-chat-ax-acts">
                    <a className="d4-btn" href={f.url} target="_blank" rel="noopener noreferrer" aria-label={`Ver ${f.name || "arquivo"}`}>
                      <IconEye aria-hidden />
                      <span>Ver</span>
                    </a>
                    <button
                      type="button"
                      className="d4-btn d4-chat-ax-pick"
                      disabled
                      aria-label={`Anexar ${f.name || "arquivo"}`}
                      title="Dado pendente: ainda não dá para reenviar um arquivo da conversa; só um arquivo novo."
                    >
                      Anexar
                    </button>
                  </span>
                </li>
              );
            })}
          </ul>
        )}
        <DialogFooter>
          <button type="button" className="d4-btn d4-chat-ax-close" onClick={() => onOpenChange(false)}>
            Fechar
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
