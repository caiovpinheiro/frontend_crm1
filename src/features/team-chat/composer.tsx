"use client";

import { useEffect, useId, useRef, useState, type ClipboardEvent, type DragEvent } from "react";
import {
  Bold,
  Calendar,
  CheckSquare,
  FileText,
  Highlighter,
  Image,
  Italic,
  Mic,
  Paperclip,
  Plus,
  Send,
  Smile,
  Sticker,
  Trash2,
  Reply,
  X,
} from "lucide-react";
import {
  IconBold,
  IconCalendarEvent,
  IconChecklist,
  IconFile,
  IconHighlight,
  IconItalic,
  IconMicrophone,
  IconMoodSmile,
  IconPaperclip,
  IconPhoto,
  IconPlayerStopFilled,
  IconPlus,
  IconSend,
  IconSticker,
  IconTrash,
  IconX,
} from "@tabler/icons-react";
import { toast } from "sonner";

import { D4Tip } from "@/components/crm/d4/d4-tip";
import { D4Menu, type D4MenuItem } from "@/components/crm/d4";
import { useToastClearanceMark } from "@/components/crm/d4/d4-toast-clearance";
import { D4Layer } from "@/components/crm/d4/d4-layer";
import { TooltipGlass } from "@/components/crm/tooltip-glass";
import { EmojiPicker } from "@/components/inbox/emoji-picker";
import { EmojiPickerD4 } from "./emoji-picker-d4";
import { formatFileSize } from "@/features/inbox-v2/extras/composer/attachment-helpers";
import { ReplyPreviewBar } from "@/features/inbox-v2/extras/composer/reply-preview-bar";
import { cn } from "@/lib/utils";

import { uploadTeamChatAttachment } from "./api";
import { AttachDialogD4, type ConversationFile } from "./attach-dialog-d4";
import type { TeamChatAttachment, TeamChatPerson } from "./types";

/** Emojis rápidos do protótipo (d4.html `emoji`: grade 4 × 2). */
const QUICK_EMOJIS = ["🙂", "👍", "🙏", "🎉", "❤️", "😅", "👋", "✅"] as const;

const MAX_FILES = 8;
const MAX_BYTES = 16 * 1024 * 1024;

const STICKERS = [
  "👍", "👎", "❤️", "🔥", "😂", "😍", "😮", "😢",
  "🙏", "👏", "🎉", "💯", "😎", "🤔", "😅", "🤝",
  "✅", "❌", "⭐", "🚀", "💪", "👀", "🤗", "🥳",
  "🤩", "😇", "😜", "🫡", "🫠", "😴", "🤯", "🫶",
] as const;

type Staged = {
  id: string;
  file: File;
  previewUrl: string | null;
  asSticker?: boolean;
};

type RecState = "idle" | "recording" | "preview";

function extFromMime(mime: string, fallback: string) {
  const map: Record<string, string> = {
    "image/png": "png",
    "image/jpeg": "jpg",
    "image/gif": "gif",
    "image/webp": "webp",
    "audio/webm": "webm",
    "audio/ogg": "ogg",
    "audio/mpeg": "mp3",
    "video/mp4": "mp4",
    "application/pdf": "pdf",
  };
  return map[mime] ?? fallback;
}

function fileSignature(file: File) {
  return `${file.name}:${file.size}:${file.type}`;
}

function collectClipboardFiles(e: ClipboardEvent): File[] {
  const out: File[] = [];
  const seen = new Set<string>();
  const add = (f: File) => {
    const key = fileSignature(f);
    if (seen.has(key)) return;
    seen.add(key);
    out.push(f);
  };
  const files = e.clipboardData?.files;
  if (files && files.length > 0) {
    for (const f of Array.from(files)) add(f);
    return out;
  }
  if (e.clipboardData?.items) {
    for (const item of Array.from(e.clipboardData.items)) {
      if (item.kind === "file") {
        const f = item.getAsFile();
        if (f) add(f);
      }
    }
  }
  return out;
}

function bestAudioMime() {
  for (const m of ["audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus", "audio/mp4"]) {
    if (typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(m)) return m;
  }
  return "audio/webm";
}

function audioFileName(ext: string) {
  return `audio-${Date.now()}.${ext}`;
}

function formatClock(s: number) {
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export function Composer({
  roomId,
  placeholder,
  quote,
  onSend,
  onTyping,
  onClearQuote,
  onCreateWorkItem,
  mentionPeople = [],
  variant,
  label,
  conversationFiles = [],
}: {
  roomId: string;
  placeholder: string;
  quote?: { author: string; text: string } | null;
  onSend: (input: { content: string; attachments: TeamChatAttachment[] }) => Promise<void> | void;
  onTyping?: () => void;
  onClearQuote?: () => void;
  onCreateWorkItem?: (type: "checklist" | "meeting") => void;
  mentionPeople?: TeamChatPerson[];
  /** Nova interface: a mesma barra de escrever da Inbox (`.d4-cp` em d4-pieces.css). Mesma lógica. */
  variant?: "d4";
  /** D4: nome acessível do campo ("Mensagem para #canal"). */
  label?: string;
  /** D4: arquivos já enviados nesta conversa (janela "Anexar arquivo"). */
  conversationFiles?: ConversationFile[];
}) {
  const d4 = variant === "d4";
  const fieldId = useId();
  const emojiRef = useRef<HTMLButtonElement>(null);
  const [attachOpen, setAttachOpen] = useState(false);
  const [value, setValue] = useState("");
  const [pending, setPending] = useState<Staged[]>([]);
  const [busy, setBusy] = useState(false);
  const [plusOpen, setPlusOpen] = useState(false);
  const [picker, setPicker] = useState<"emoji" | "sticker" | "all" | null>(null);
  const [hasSelection, setHasSelection] = useState(false);
  const [rec, setRec] = useState<RecState>("idle");
  const [seconds, setSeconds] = useState(0);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const imageRef = useRef<HTMLInputElement>(null);
  const stickerFileRef = useRef<HTMLInputElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  // Os avisos da nova interface sobem para cima do campo de mensagem.
  useToastClearanceMark(rootRef, d4);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const blobRef = useRef<Blob | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const mimeRef = useRef("audio/webm");
  const pasteLockRef = useRef(false);
  const pasteTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      pending.forEach((p) => p.previewUrl && URL.revokeObjectURL(p.previewUrl));
      streamRef.current?.getTracks().forEach((t) => t.stop());
      if (timerRef.current) clearInterval(timerRef.current);
      if (pasteTimerRef.current) clearTimeout(pasteTimerRef.current);
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!quote) return;
    textareaRef.current?.focus();
  }, [quote]);

  useEffect(() => {
    if (!plusOpen && !picker) return;
    function onDoc(e: MouseEvent) {
      const node = e.target as Node | null;
      if (!node) return;
      if (rootRef.current?.contains(node)) return;
      const el = node instanceof Element ? node : node.parentElement;
      if (el?.closest("[data-orbita-picker], [data-radix-popper-content-wrapper]")) return;
      setPlusOpen(false);
      setPicker(null);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setPlusOpen(false);
        setPicker(null);
      }
    }
    const id = window.setTimeout(() => document.addEventListener("mousedown", onDoc), 0);
    document.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(id);
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [plusOpen, picker]);

  // D4: altura como na Inbox. Vazio = 1 linha de 44 px; com texto cresce até 140 px.
  // Refaz ao sair da gravação, porque o campo volta do zero com o rascunho dentro.
  const composing = rec === "idle";
  useEffect(() => {
    const el = textareaRef.current;
    if (!d4 || !composing || !el) return;
    if (!value.trim() && !value.includes("\n")) {
      el.style.height = "44px";
      return;
    }
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
  }, [d4, value, composing]);

  function resize() {
    const el = textareaRef.current;
    if (d4 || !el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(Math.max(el.scrollHeight, 48), 160)}px`;
  }

  function stageFiles(files: File[], asSticker = false) {
    if (files.length === 0) return;
    const oversized = files.filter((file) => file.size > MAX_BYTES);
    for (const file of oversized) {
      toast.error(`${file.name || "Arquivo"} passa de 16 MB.`);
    }
    const accepted = files.filter((file) => file.size <= MAX_BYTES);
    if (accepted.length === 0) return;

    setPending((prev) => {
      const room = MAX_FILES - prev.length;
      if (room <= 0) {
        queueMicrotask(() => toast.error(`Máximo de ${MAX_FILES} anexos por mensagem.`));
        return prev;
      }
      const existing = new Set(prev.map((p) => fileSignature(p.file)));
      const now = Date.now();
      const next: Staged[] = [];
      for (const file of accepted) {
        if (next.length >= room) break;
        const key = fileSignature(file);
        if (existing.has(key)) continue;
        existing.add(key);
        const isImage = file.type.startsWith("image/");
        next.push({
          id: `${now}-${next.length}-${file.name}`,
          file,
          previewUrl: isImage ? URL.createObjectURL(file) : null,
          asSticker: asSticker && isImage,
        });
      }
      return next.length ? [...prev, ...next] : prev;
    });
  }

  function removeStaged(id: string) {
    setPending((prev) => {
      const hit = prev.find((p) => p.id === id);
      if (hit?.previewUrl) URL.revokeObjectURL(hit.previewUrl);
      return prev.filter((p) => p.id !== id);
    });
  }

  function handlePaste(e: ClipboardEvent<HTMLElement>) {
    const files = collectClipboardFiles(e);
    if (files.length === 0) return;
    e.preventDefault();
    e.stopPropagation();
    if (pasteLockRef.current) return;
    pasteLockRef.current = true;
    if (pasteTimerRef.current) clearTimeout(pasteTimerRef.current);
    pasteTimerRef.current = setTimeout(() => {
      pasteLockRef.current = false;
      pasteTimerRef.current = null;
    }, 400);
    stageFiles(files);
  }

  function handleDrop(e: DragEvent) {
    e.preventDefault();
    setDragging(false);
    const files = Array.from(e.dataTransfer.files ?? []);
    if (files.length) stageFiles(files);
  }

  function insertEmoji(emoji: string) {
    const el = textareaRef.current;
    if (!el) {
      setValue((v) => v + emoji);
      return;
    }
    const start = el.selectionStart ?? value.length;
    const end = el.selectionEnd ?? value.length;
    const next = value.slice(0, start) + emoji + value.slice(end);
    setValue(next);
    requestAnimationFrame(() => {
      el.focus();
      const pos = start + emoji.length;
      el.setSelectionRange(pos, pos);
      resize();
    });
  }

  async function submitText() {
    const text = value.trim();
    if (!text && pending.length === 0) return;
    setBusy(true);
    try {
      const attachments: TeamChatAttachment[] = [];
      for (const item of pending) {
        const opts = {
          fileName: item.file.name || `arquivo.${extFromMime(item.file.type, "bin")}`,
          asSticker: item.asSticker,
        };
        attachments.push(await uploadTeamChatAttachment(roomId, item.file, opts));
      }
      const body = quote
        ? `> ${quote.author}: ${quote.text.replace(/\n/g, " ").slice(0, 180)}\n\n${text}`.trim()
        : text;
      await onSend({ content: body, attachments });
      pending.forEach((p) => p.previewUrl && URL.revokeObjectURL(p.previewUrl));
      setPending([]);
      setValue("");
      setPicker(null);
      onClearQuote?.();
      requestAnimationFrame(() => {
        if (textareaRef.current) {
          if (!d4) textareaRef.current.style.height = "auto";
          textareaRef.current.focus();
        }
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível enviar.");
    } finally {
      setBusy(false);
    }
  }

  async function sendSticker(emoji: string) {
    setBusy(true);
    setPicker(null);
    try {
      await onSend({
        content: "",
        attachments: [{ url: "", name: emoji, mimeType: "text/plain", size: 0, kind: "sticker", emoji }],
      });
      requestAnimationFrame(() => textareaRef.current?.focus());
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível enviar a figurinha.");
    } finally {
      setBusy(false);
    }
  }

  function stopTracks() {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }

  function discardAudio() {
    try {
      recorderRef.current?.stop();
    } catch {
      /* already stopped */
    }
    recorderRef.current = null;
    stopTracks();
    chunksRef.current = [];
    blobRef.current = null;
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    setAudioUrl(null);
    setSeconds(0);
    setRec("idle");
  }

  async function startRecording() {
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      toast.error("Gravação não suportada neste navegador.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];
      const mime = bestAudioMime();
      mimeRef.current = mime;
      const recorder = new MediaRecorder(stream, { mimeType: mime });
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        stopTracks();
        const blob = new Blob(chunksRef.current, { type: mimeRef.current });
        if (blob.size === 0) {
          setRec("idle");
          return;
        }
        blobRef.current = blob;
        if (audioUrl) URL.revokeObjectURL(audioUrl);
        const url = URL.createObjectURL(blob);
        setAudioUrl(url);
        setRec("preview");
      };
      recorderRef.current = recorder;
      recorder.start(100);
      setSeconds(0);
      timerRef.current = setInterval(() => setSeconds((s) => s + 1), 1000);
      setRec("recording");
      setPlusOpen(false);
      setPicker(null);
    } catch {
      toast.error("Não foi possível acessar o microfone.");
    }
  }

  function stopRecording() {
    const recoder = recorderRef.current;
    if (!recoder) return;
    recorderRef.current = null;
    try {
      recoder.requestData?.();
    } catch {
      /* noop */
    }
    try {
      recoder.stop();
    } catch {
      /* already stopped */
    }
  }

  async function sendAudio() {
    const blob = blobRef.current;
    if (!blob || blob.size === 0) return;
    setBusy(true);
    try {
      const ext = extFromMime(blob.type.split(";")[0], "webm");
      const fileName = audioFileName(ext);
      const attachment = await uploadTeamChatAttachment(roomId, blob, { fileName });
      await onSend({ content: "", attachments: [attachment] });
      requestAnimationFrame(() => textareaRef.current?.focus());
      discardAudio();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível enviar o áudio.");
    } finally {
      setBusy(false);
    }
  }

  function syncSelection() {
    const el = textareaRef.current;
    setHasSelection(!!el && el.selectionStart !== el.selectionEnd);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "b") {
      e.preventDefault();
      wrapSelection("*");
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "i") {
      e.preventDefault();
      wrapSelection("_");
      return;
    }
    if (e.key === "Enter" && !e.shiftKey) {
      if (e.nativeEvent.isComposing || e.keyCode === 229) return;
      e.preventDefault();
      void submitText();
    }
  }

  const mentionMatch = value.match(/(^|\s)@([^\s@]*)$/);
  const mentionQuery = mentionMatch ? mentionMatch[2].toLowerCase() : null;
  const mentionHits =
    mentionQuery === null
      ? []
      : [
          { id: "all", name: "all" },
          ...mentionPeople,
        ].filter((p) => p.name.toLowerCase().includes(mentionQuery)).slice(0, 6);

  function insertMention(name: string) {
    setValue((prev) => prev.replace(/(^|\s)@([^\s@]*)$/, `$1@${name} `));
    requestAnimationFrame(() => textareaRef.current?.focus());
  }

  const canSend = value.trim().length > 0 || pending.length > 0;
  const recording = rec !== "idle";

  function wrapSelection(before: string, after = before) {
    const el = textareaRef.current;
    if (!el) {
      setValue((v) => before + v + after);
      return;
    }
    const start = el.selectionStart ?? 0;
    const end = el.selectionEnd ?? 0;
    const selected = value.slice(start, end) || "texto";
    const next = value.slice(0, start) + before + selected + after + value.slice(end);
    setValue(next);
    requestAnimationFrame(() => {
      el.focus();
      const from = start + before.length;
      el.setSelectionRange(from, from + selected.length);
      resize();
      syncSelection();
    });
  }

  if (d4) {
    const moreItems: D4MenuItem[] = [
      { label: "Enviar imagem", icon: IconPhoto, onSelect: () => imageRef.current?.click() },
      { label: "Arquivos desta conversa", icon: IconFile, onSelect: () => setAttachOpen(true) },
      { label: "Figurinha", icon: IconSticker, onSelect: () => setPicker("sticker") },
      { label: "Gravar áudio", icon: IconMicrophone, onSelect: () => void startRecording() },
      { label: "Negrito", icon: IconBold, separated: true, shortcut: "⌘B", onSelect: () => wrapSelection("*") },
      { label: "Itálico", icon: IconItalic, shortcut: "⌘I", onSelect: () => wrapSelection("_") },
      { label: "Destacar texto", icon: IconHighlight, onSelect: () => wrapSelection("==") },
      ...(onCreateWorkItem
        ? [
            { label: "Checklist", icon: IconChecklist, separated: true, onSelect: () => onCreateWorkItem("checklist") },
            { label: "Reunião", icon: IconCalendarEvent, onSelect: () => onCreateWorkItem("meeting") },
          ]
        : []),
    ];
    const pickerOpen = picker !== null;
    return (
      <div
        ref={rootRef}
        className="d4-cp d4-chat-cp"
        data-drag={dragging ? "" : undefined}
        onPaste={handlePaste}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
      >
        {composing && quote ? (
          <ReplyPreviewBar
            replyTo={{ id: roomId, preview: quote.text, senderName: quote.author }}
            onCancelReply={() => onClearQuote?.()}
          />
        ) : null}
        {pending.length > 0 ? (
          <ul className="d4-jan-att" aria-label="Anexos desta mensagem">
            {pending.map((item) => (
              <li key={item.id} className="d4-jan-achip">
                {item.previewUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={item.previewUrl} alt="" />
                ) : (
                  <IconFile size={20} aria-hidden />
                )}
                <span className="d4-jan-row-t">
                  <b>{item.file.name || "Arquivo"}</b>
                  <span>{item.asSticker ? "Figurinha" : formatFileSize(item.file.size)}</span>
                </span>
                <D4Tip>
                  <button
                    type="button"
                    className="d4-jan-icbtn"
                    onClick={() => removeStaged(item.id)}
                    aria-label={`Remover ${item.file.name || "anexo"}`}
                    title={`Remover ${item.file.name || "anexo"}`}
                  >
                    <IconX size={16} aria-hidden />
                  </button>
                </D4Tip>
              </li>
            ))}
          </ul>
        ) : null}

        <div className="d4-cp-row">
          {rec === "recording" ? (
            <div className="d4-cp-field d4-chat-rec" role="status">
              <D4Tip>
                <button type="button" data-kind="danger" onClick={discardAudio} aria-label="Descartar gravação" title="Descartar gravação">
                  <IconTrash aria-hidden />
                </button>
              </D4Tip>
              <span className="d4-chat-rec-dot" aria-hidden="true" />
              <span className="d4-chat-rec-t">{formatClock(seconds)}</span>
              <span className="d4-chat-rec-l">Gravando…</span>
              <D4Tip>
                <button type="button" onClick={stopRecording} aria-label="Parar gravação" title="Parar gravação">
                  <IconPlayerStopFilled aria-hidden />
                </button>
              </D4Tip>
            </div>
          ) : null}

          {rec === "preview" ? (
            <>
              <div className="d4-cp-field d4-chat-rec">
                <D4Tip>
                  <button type="button" data-kind="danger" onClick={discardAudio} aria-label="Descartar áudio" title="Descartar áudio">
                    <IconTrash aria-hidden />
                  </button>
                </D4Tip>
                {audioUrl ? <audio src={audioUrl} controls aria-label="Áudio gravado" /> : null}
              </div>
              <D4Tip>
                <button type="button" className="d4-cp-send" onClick={() => void sendAudio()} disabled={busy} aria-label="Enviar áudio" title="Enviar áudio">
                  <IconSend aria-hidden />
                </button>
              </D4Tip>
            </>
          ) : null}

          {composing ? (
            <>
              {hasSelection ? (
                <div className="d4-chat-fmt" role="toolbar" aria-label="Formatar texto">
                  <D4Tip>
                    <button type="button" className="d4-btn" data-variant="icon" onMouseDown={(e) => { e.preventDefault(); wrapSelection("*"); }} aria-label="Negrito" title="Negrito (*texto*)">
                      <IconBold aria-hidden />
                    </button>
                  </D4Tip>
                  <D4Tip>
                    <button type="button" className="d4-btn" data-variant="icon" onMouseDown={(e) => { e.preventDefault(); wrapSelection("_"); }} aria-label="Itálico" title="Itálico (_texto_)">
                      <IconItalic aria-hidden />
                    </button>
                  </D4Tip>
                  <D4Tip>
                    <button type="button" className="d4-btn" data-variant="icon" onMouseDown={(e) => { e.preventDefault(); wrapSelection("=="); }} aria-label="Destacar texto" title="Destacar (==texto==)">
                      <IconHighlight aria-hidden />
                    </button>
                  </D4Tip>
                </div>
              ) : null}
              {mentionHits.length > 0 ? (
                <div className="d4-chat-mention" role="listbox" aria-label="Menções">
                  {mentionHits.map((person) => (
                    <button
                      key={person.id}
                      type="button"
                      role="option"
                      aria-selected={false}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => insertMention(person.name)}
                    >
                      @{person.name}
                    </button>
                  ))}
                </div>
              ) : null}
              <div className="d4-cp-field">
                <label className="d4-sr" htmlFor={fieldId}>
                  {label ?? placeholder}
                </label>
                <textarea
                  id={fieldId}
                  ref={textareaRef}
                  value={value}
                  rows={1}
                  data-d4-cp-text=""
                  className="resize-none overflow-y-auto border-none bg-transparent outline-none placeholder:truncate"
                  onChange={(e) => {
                    setValue(e.target.value);
                    syncSelection();
                    if (e.target.value.trim()) onTyping?.();
                  }}
                  onKeyDown={handleKeyDown}
                  onKeyUp={syncSelection}
                  onMouseUp={syncSelection}
                  onSelect={syncSelection}
                  placeholder={placeholder}
                  disabled={busy}
                />
                <D4Tip>
                  <button
                    ref={emojiRef}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => setPicker((v) => (v ? null : "emoji"))}
                    aria-label="Inserir emoji"
                    title="Inserir emoji"
                    aria-haspopup="dialog"
                    aria-expanded={pickerOpen}
                  >
                    <IconMoodSmile aria-hidden />
                  </button>
                </D4Tip>
                <D4Tip>
                  <button type="button" onClick={() => fileRef.current?.click()} aria-label="Anexar arquivo" title="Anexar arquivo">
                    <IconPaperclip aria-hidden />
                  </button>
                </D4Tip>
                <D4Menu label="Mais opções" tip menuLabel="Mais opções" icon={IconPlus} items={moreItems} />
              </div>
              <D4Tip>
                <button
                  type="button"
                  className="d4-cp-send"
                  onClick={() => void submitText()}
                  disabled={busy || !canSend}
                  aria-label="Enviar mensagem"
                  title="Enviar mensagem"
                >
                  <IconSend aria-hidden />
                </button>
              </D4Tip>
            </>
          ) : null}
        </div>

        <D4Layer
          open={pickerOpen}
          anchor={emojiRef}
          side="top"
          align="start"
          sheet={false}
          onClose={() => setPicker(null)}
          className="d4-chat-emo-pop"
          role="dialog"
          aria-label={picker === "sticker" ? "Figurinhas" : "Emojis"}
          data-orbita-picker=""
        >
          {picker === "all" ? (
            <EmojiPickerD4 onPick={(emoji) => insertEmoji(emoji)} />
          ) : picker === "sticker" ? (
            <div className="d4-chat-emo-grid" data-kind="sticker">
              {STICKERS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  className="d4-chat-emo"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => void sendSticker(emoji)}
                  disabled={busy}
                  aria-label={`Enviar figurinha ${emoji}`}
                >
                  {emoji}
                </button>
              ))}
              <button type="button" className="d4-chat-emo" data-own="" onClick={() => stickerFileRef.current?.click()} aria-label="Enviar figurinha própria">
                <IconPlus aria-hidden />
              </button>
            </div>
          ) : (
            <div className="d4-chat-emo-grid">
              {QUICK_EMOJIS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  className="d4-chat-emo"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    insertEmoji(emoji);
                    setPicker(null);
                  }}
                  aria-label={`Inserir ${emoji}`}
                >
                  {emoji}
                </button>
              ))}
            </div>
          )}
          {picker !== "all" ? (
            <div className="d4-chat-emo-tabs">
              <button type="button" className="d4-btn" onClick={() => setPicker("all")}>
                Mais emojis
              </button>
              <button type="button" className="d4-btn" aria-pressed={picker === "sticker"} onClick={() => setPicker(picker === "sticker" ? "emoji" : "sticker")}>
                Figurinhas
              </button>
            </div>
          ) : null}
        </D4Layer>

        <AttachDialogD4
          open={attachOpen}
          onOpenChange={setAttachOpen}
          files={conversationFiles}
          onFiles={(files) => {
            stageFiles(files);
            setAttachOpen(false);
            requestAnimationFrame(() => textareaRef.current?.focus());
          }}
        />
        <input
          ref={fileRef}
          type="file"
          multiple
          hidden
          aria-hidden="true"
          tabIndex={-1}
          onChange={(e) => {
            stageFiles(Array.from(e.target.files ?? []));
            e.target.value = "";
          }}
        />
        <input
          ref={imageRef}
          type="file"
          accept="image/*"
          multiple
          hidden
          aria-hidden="true"
          tabIndex={-1}
          onChange={(e) => {
            stageFiles(Array.from(e.target.files ?? []));
            e.target.value = "";
          }}
        />
        <input
          ref={stickerFileRef}
          type="file"
          accept="image/png,image/webp,image/gif,image/jpeg"
          hidden
          aria-hidden="true"
          tabIndex={-1}
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            setPicker(null);
            if (!file) return;
            void (async () => {
              setBusy(true);
              try {
                const attachment = await uploadTeamChatAttachment(roomId, file, { fileName: file.name, asSticker: true });
                await onSend({ content: "", attachments: [attachment] });
                requestAnimationFrame(() => textareaRef.current?.focus());
              } catch (err) {
                toast.error(err instanceof Error ? err.message : "Não foi possível enviar a figurinha.");
              } finally {
                setBusy(false);
              }
            })();
          }}
        />
      </div>
    );
  }

  const iconBtn =
    "grid h-11 w-11 shrink-0 place-items-center rounded-full text-[var(--orbita-text-secondary)] transition-colors hover:bg-[var(--orbita-field)] hover:text-[var(--orbita-text)]";

  const formatBtn =
    "grid h-7 w-7 place-items-center rounded-full text-muted-foreground hover:bg-[var(--orbita-block-soft)] hover:text-foreground";

  return (
    <div className="relative px-2 py-2" ref={rootRef} onPaste={handlePaste}>
      <div className="w-full">
        {pending.length > 0 && (
          <div className="mb-1.5 flex flex-wrap gap-1.5">
            {pending.map((item) => (
              <div
                key={item.id}
                className="relative flex items-center gap-2 rounded-[var(--orbita-radius-inner)] bg-[var(--orbita-block-soft)] px-2 py-1"
              >
                {item.previewUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={item.previewUrl} alt="" className="h-8 w-8 rounded object-cover" />
                ) : (
                  <FileText className="h-4 w-4 text-muted-foreground" />
                )}
                <div className="min-w-0">
                  <span className="block max-w-[140px] truncate text-[12px] text-foreground">
                    {item.file.name || "Arquivo"}
                  </span>
                  {item.asSticker && (
                    <span className="text-[10px] font-medium text-[var(--orbita-text-secondary)]">Figurinha</span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => removeStaged(item.id)}
                  aria-label="Remover anexo"
                  className="grid h-6 w-6 place-items-center rounded-full text-muted-foreground hover:bg-muted"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        {picker && (
          <div
            data-orbita-picker
            onMouseDown={(e) => e.stopPropagation()}
            className="absolute inset-x-2 bottom-full z-50 mb-1 overflow-hidden rounded-[var(--orbita-radius-block)] bg-[var(--orbita-block)] shadow-lg ring-1 ring-black/5"
          >
            <div className="flex bg-[var(--orbita-block-soft)]">
              <button
                type="button"
                onClick={() => setPicker("emoji")}
                className={cn(
                  "flex-1 px-3 py-1.5 text-[12px] font-semibold",
                  picker === "emoji" ? "bg-[var(--orbita-block)] text-foreground" : "text-muted-foreground",
                )}
              >
                Emojis
              </button>
              <button
                type="button"
                onClick={() => setPicker("sticker")}
                className={cn(
                  "flex-1 px-3 py-1.5 text-[12px] font-semibold",
                  picker === "sticker" ? "bg-[var(--orbita-block)] text-foreground" : "text-muted-foreground",
                )}
              >
                Figurinhas
              </button>
            </div>
            {picker === "emoji" ? (
              <EmojiPicker
                open
                compact
                onPick={(emoji) => insertEmoji(emoji)}
                className="border-0 bg-transparent shadow-none"
              />
            ) : (
              <div className="grid max-h-[200px] grid-cols-8 gap-1 overflow-y-auto p-2">
                {STICKERS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => void sendSticker(emoji)}
                    disabled={busy}
                    className="grid h-12 place-items-center rounded-[var(--orbita-radius-inner)] text-[28px] hover:bg-[var(--orbita-block-soft)]"
                  >
                    {emoji}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => stickerFileRef.current?.click()}
                  className="grid h-12 place-items-center rounded-[var(--orbita-radius-inner)] border border-dashed border-muted-foreground/30 text-muted-foreground hover:bg-[var(--orbita-block-soft)]"
                  aria-label="Enviar figurinha própria"
                >
                  <Plus className="h-5 w-5" />
                </button>
              </div>
            )}
          </div>
        )}

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
        >
          {rec === "recording" && (
            <div className="flex min-w-0 items-center gap-2 rounded-[var(--orbita-radius-inner)] bg-[var(--orbita-block-soft)] px-2 py-1">
              <button type="button" onClick={discardAudio} aria-label="Descartar" className="grid h-9 w-9 place-items-center rounded-[11px] text-destructive hover:bg-destructive/10">
                <Trash2 className="h-4 w-4" />
              </button>
              <span className="h-2 w-2 animate-pulse rounded-full bg-destructive" />
              <span className="font-mono text-[13px] tabular-nums text-foreground">{formatClock(seconds)}</span>
              <span className="flex-1 text-[13px] text-muted-foreground">Gravando…</span>
              <button type="button" onClick={stopRecording} aria-label="Parar" className="grid h-9 w-9 place-items-center rounded-[11px] text-[var(--orbita-selected)]">
                <span className="h-2.5 w-2.5 rounded-sm bg-current" />
              </button>
            </div>
          )}

          {rec === "preview" && (
            <div className="flex min-w-0 items-center gap-2 rounded-[var(--orbita-radius-inner)] bg-[var(--orbita-block-soft)] px-2 py-1">
              <button type="button" onClick={discardAudio} aria-label="Descartar áudio" className="grid h-9 w-9 place-items-center rounded-[11px] text-destructive hover:bg-destructive/10">
                <Trash2 className="h-4 w-4" />
              </button>
              {audioUrl ? (
                // eslint-disable-next-line jsx-a11y/media-has-caption
                <audio src={audioUrl} controls className="h-8 min-w-0 flex-1" />
              ) : null}
              <button
                type="button"
                onClick={() => void sendAudio()}
                disabled={busy}
                aria-label="Enviar áudio"
                className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[var(--orbita-selected)] text-white disabled:opacity-60"
              >
                <Send className="h-5 w-5" />
              </button>
            </div>
          )}

          {!recording && (
            <div className="flex flex-col">
              {quote && (
                <div className="mb-1 flex items-start gap-2 rounded-[var(--orbita-radius-inner)] bg-[var(--orbita-field)] px-3 py-2">
                  <Reply className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--orbita-selected)]" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[12px] font-semibold text-[var(--orbita-selected)]">{quote.author}</p>
                    <p className="truncate text-[12px] text-[var(--orbita-text-secondary)]">{quote.text}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onClearQuote?.()}
                    aria-label="Cancelar resposta"
                    className="grid h-6 w-6 place-items-center rounded-full text-muted-foreground hover:bg-white/50"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            <div className="flex items-center gap-1">
              <div className="relative shrink-0">
              <TooltipGlass label="Mais opções" side="top">
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    setPlusOpen((v) => !v);
                    setPicker(null);
                  }}
                  aria-label="Mais opções"
                  className={cn(iconBtn, plusOpen && "bg-[var(--orbita-block-soft)] text-foreground")}
                >
                  <Plus className="h-[22px] w-[22px]" />
                </button>
              </TooltipGlass>
                {plusOpen && (
                  <div className="absolute bottom-full left-0 z-50 mb-1 w-48 overflow-hidden rounded-[var(--orbita-radius-inner)] bg-[var(--orbita-block)] py-1 shadow-lg">
                    <button
                      type="button"
                      onClick={() => {
                        setPlusOpen(false);
                        fileRef.current?.click();
                      }}
                      className="flex w-full items-center gap-2 px-3 py-2 text-left text-[13px] text-foreground hover:bg-[var(--orbita-block-soft)]"
                    >
                      <Paperclip className="h-4 w-4 text-muted-foreground" /> Anexar arquivo
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPlusOpen(false);
                        setPicker("sticker");
                      }}
                      className="flex w-full items-center gap-2 px-3 py-2 text-left text-[13px] text-foreground hover:bg-[var(--orbita-block-soft)]"
                    >
                      <Sticker className="h-4 w-4 text-muted-foreground" /> Figurinha
                    </button>
                    <button
                      type="button"
                      onClick={() => void startRecording()}
                      className="flex w-full items-center gap-2 px-3 py-2 text-left text-[13px] text-foreground hover:bg-[var(--orbita-block-soft)]"
                    >
                      <Mic className="h-4 w-4 text-muted-foreground" /> Gravar áudio
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPlusOpen(false);
                        wrapSelection("*");
                      }}
                      className="flex w-full items-center gap-2 px-3 py-2 text-left text-[13px] text-foreground hover:bg-[var(--orbita-block-soft)]"
                    >
                      <Bold className="h-4 w-4 text-muted-foreground" /> Negrito
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPlusOpen(false);
                        wrapSelection("==");
                      }}
                      className="flex w-full items-center gap-2 px-3 py-2 text-left text-[13px] text-foreground hover:bg-[var(--orbita-block-soft)]"
                    >
                      <Highlighter className="h-4 w-4 text-muted-foreground" /> Destacar texto
                    </button>
                    {onCreateWorkItem && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setPlusOpen(false);
                            onCreateWorkItem("checklist");
                          }}
                          className="flex w-full items-center gap-2 px-3 py-2 text-left text-[13px] text-foreground hover:bg-[var(--orbita-block-soft)]"
                        >
                          <CheckSquare className="h-4 w-4 text-muted-foreground" /> Checklist
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setPlusOpen(false);
                            onCreateWorkItem("meeting");
                          }}
                          className="flex w-full items-center gap-2 px-3 py-2 text-left text-[13px] text-foreground hover:bg-[var(--orbita-block-soft)]"
                        >
                          <Calendar className="h-4 w-4 text-muted-foreground" /> Reunião
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>
              {picker ? (
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    setPlusOpen(false);
                    setPicker((v) => (v === "emoji" ? null : "emoji"));
                  }}
                  aria-label="Emojis e figurinhas"
                  className={cn(iconBtn, "bg-[var(--orbita-block-soft)] text-foreground")}
                >
                  <Smile className="h-[22px] w-[22px]" />
                </button>
              ) : (
                <TooltipGlass label="Emojis e figurinhas" side="top">
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      setPlusOpen(false);
                      setPicker("emoji");
                    }}
                    aria-label="Emojis e figurinhas"
                    className={iconBtn}
                  >
                    <Smile className="h-[22px] w-[22px]" />
                  </button>
                </TooltipGlass>
              )}
              <div
                className={cn(
                  "relative flex min-h-12 min-w-0 flex-1 items-center rounded-[20px] bg-transparent px-2",
                  dragging && "ring-2 ring-[var(--orbita-selected)]/40",
                )}
              >
                {hasSelection && (
                  <div className="absolute bottom-full left-0 z-20 mb-1 flex items-center gap-0.5 rounded-full bg-[var(--orbita-block)] p-0.5 shadow-lg">
                    <TooltipGlass label="Negrito (*texto*)" side="top">
                      <button
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          wrapSelection("*");
                        }}
                        aria-label="Negrito"
                        className={formatBtn}
                      >
                        <Bold className="h-3.5 w-3.5" />
                      </button>
                    </TooltipGlass>
                    <TooltipGlass label="Itálico (_texto_)" side="top">
                      <button
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          wrapSelection("_");
                        }}
                        aria-label="Itálico"
                        className={formatBtn}
                      >
                        <Italic className="h-3.5 w-3.5" />
                      </button>
                    </TooltipGlass>
                    <TooltipGlass label="Destacar (==texto==)" side="top">
                      <button
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          wrapSelection("==");
                        }}
                        aria-label="Destacar texto"
                        className={formatBtn}
                      >
                        <Highlighter className="h-3.5 w-3.5" />
                      </button>
                    </TooltipGlass>
                  </div>
                )}
                {mentionHits.length > 0 && (
                  <div
                    role="listbox"
                    aria-label="Menções"
                    className="absolute bottom-full left-12 z-30 mb-1 min-w-[12rem] overflow-hidden rounded-xl border border-border bg-[var(--orbita-block)] py-1 shadow-lg"
                  >
                    {mentionHits.map((person) => (
                      <button
                        key={person.id}
                        type="button"
                        role="option"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => insertMention(person.name)}
                        className="flex w-full px-3 py-1.5 text-left text-[13px] hover:bg-[var(--orbita-field)]"
                      >
                        @{person.name}
                      </button>
                    ))}
                  </div>
                )}
                <textarea
                  ref={textareaRef}
                  value={value}
                  rows={1}
                  onChange={(e) => {
                    setValue(e.target.value);
                    resize();
                    syncSelection();
                    if (e.target.value.trim()) onTyping?.();
                  }}
                  onKeyDown={handleKeyDown}
                  onKeyUp={syncSelection}
                  onMouseUp={syncSelection}
                  onSelect={syncSelection}
                  placeholder={placeholder}
                  disabled={busy}
                  className="max-h-40 min-h-12 min-w-0 flex-1 resize-none bg-transparent py-3 text-[16px] leading-snug text-[var(--orbita-text)] outline-none placeholder:text-[var(--orbita-text-tertiary)]"
                />
              </div>
              <TooltipGlass label="Imagem" side="top">
                <button
                  type="button"
                  onClick={() => imageRef.current?.click()}
                  aria-label="Enviar imagem"
                  className={iconBtn}
                >
                  <Image className="h-[20px] w-[20px]" />
                </button>
              </TooltipGlass>
              <TooltipGlass label="Documento" side="top">
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  aria-label="Anexar documento"
                  className={iconBtn}
                >
                  <Paperclip className="h-[20px] w-[20px]" />
                </button>
              </TooltipGlass>
              {canSend ? (
                <TooltipGlass label="Enviar" side="top">
                  <button
                    type="button"
                    onClick={() => void submitText()}
                    disabled={busy}
                    aria-label="Enviar mensagem"
                    className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[var(--orbita-selected)] text-white disabled:opacity-60"
                  >
                    <Send className="h-5 w-5" />
                  </button>
                </TooltipGlass>
              ) : (
                <TooltipGlass label="Gravar áudio" side="top">
                  <button
                    type="button"
                    onClick={() => void startRecording()}
                    aria-label="Gravar áudio"
                    className={iconBtn}
                  >
                    <Mic className="h-[22px] w-[22px]" />
                  </button>
                </TooltipGlass>
              )}
            </div>
            </div>
          )}
        </div>

        <input
          ref={fileRef}
          type="file"
          multiple
          className="hidden"
          onChange={(e) => {
            stageFiles(Array.from(e.target.files ?? []));
            e.target.value = "";
          }}
        />
        <input
          ref={imageRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => {
            stageFiles(Array.from(e.target.files ?? []));
            e.target.value = "";
          }}
        />
        <input
          ref={stickerFileRef}
          type="file"
          accept="image/png,image/webp,image/gif,image/jpeg"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            setPicker(null);
            if (!file) return;
            void (async () => {
              setBusy(true);
              try {
                const attachment = await uploadTeamChatAttachment(roomId, file, {
                  fileName: file.name,
                  asSticker: true,
                });
                await onSend({ content: "", attachments: [attachment] });
                requestAnimationFrame(() => textareaRef.current?.focus());
              } catch (err) {
                toast.error(err instanceof Error ? err.message : "Não foi possível enviar a figurinha.");
              } finally {
                setBusy(false);
              }
            })();
          }}
        />
      </div>
    </div>
  );
}
