"use client";

/**
 * Editor de nota do Keeps na nova interface (D4) — protótipo d4-c2.js `nHtml` (janela `dlg-c2-nota`).
 * Faz tudo o que o `KeepEditorDialog` faz (título, texto rico, lista, cor, anexar, ver anexos, Salvar)
 * e o que o protótipo desenha e o CRM já tem (fixar, arquivar/restaurar, mover para a lixeira, criar
 * nota nova). A clássica continua com `KeepEditorDialog`.
 *
 * Diferenças por falta de dado (dado pendente, desligado): menção @, "Vinculada a", "Só eu/Equipe" e
 * remover um anexo já enviado. O protótipo salva sozinho; o CRM salva no Concluir (fechar com mudança
 * pergunta "Descartar alterações?").
 *
 * O TipTap usa a mesma configuração de `keep-editor.tsx` (links só http/https/mailto/tel via isSafeHref);
 * fica copiada aqui para não mexer naquele arquivo, que tem trabalho de outro lote.
 */
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { D4Tip } from "@/components/crm/d4/d4-tip";
import { EditorContent, useEditor, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import Link from "@tiptap/extension-link";
import Placeholder from "@tiptap/extension-placeholder";
import Image from "@tiptap/extension-image";
import TaskList from "@tiptap/extension-task-list";
import TaskItem from "@tiptap/extension-task-item";
import {
  IconAlertCircle,
  IconArchive,
  IconArrowBackUp,
  IconAt,
  IconBriefcase,
  IconCheck,
  IconCircleCheck,
  IconFile,
  IconFileTypePdf,
  IconLink,
  IconList,
  IconListCheck,
  IconListNumbers,
  IconLock,
  IconMicrophone,
  IconNote,
  IconPaperclip,
  IconPhoto,
  IconPin,
  IconPinFilled,
  IconPlus,
  IconTrash,
  IconUsers,
  IconX,
} from "@tabler/icons-react";

import { D4PendingBadge } from "@/components/crm/d4/d4-pending-badge";
import { D4Avatar, D4Select } from "@/components/crm/d4";
import { Dialog, DialogClose, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { isSafeHref } from "@/lib/safe-href";
import { checklistFromDoc, checklistToDoc, type KeepCheckItem } from "./keep-checklist";
import { KEEP_COLOR_LABELS, KEEP_NOTE_COLORS } from "./colors";
import { EMPTY_KEEP_DOC, type KeepAttachment, type KeepDoc, type KeepNote } from "./types";

/** Como a nota nova começa (protótipo `k-new` com data-kind). */
export type KeepNewKindD4 = "text" | "list" | "file";

export interface KeepEditorDialogD4Props {
  /** Nota aberta; `null` com `newKind` = nota nova. */
  note: KeepNote | null;
  newKind?: KeepNewKindD4 | null;
  /** Arquivo escolhido em "Nova nota com anexo". */
  newFile?: File | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  meName: string;
  /** Salvar título e texto (o mesmo patch da clássica). */
  onSave: (patch: { title: string; content: KeepDoc }) => Promise<void>;
  /** Criar a nota nova; cor, fixar e anexos vêm junto (a página aplica com as chamadas de sempre). */
  onCreate?: (input: { title: string; content: KeepDoc; color: string | null; pinned: boolean; files: File[] }) => Promise<void>;
  onAttach: (file: File) => Promise<void>;
  onColor?: (color: string | null) => void;
  onPin?: (pinned: boolean) => void;
  onArchive?: () => void;
  onRestore?: () => void;
  onTrash?: () => void;
  trashLabel?: string;
}

const linkExtension = Link.configure({
  openOnClick: false,
  autolink: true,
  defaultProtocol: "https",
  protocols: ["http", "https", "mailto", "tel"],
  isAllowedUri: (url, ctx) => !!url && ctx.defaultValidate(url) && isSafeHref(url),
});

const PLACEHOLDER = "Escreva a nota…";
const extensions = [
  StarterKit.configure({ heading: { levels: [1, 2, 3] }, codeBlock: false, code: false }),
  Underline,
  linkExtension,
  Image.configure({ inline: false, allowBase64: false }),
  TaskList,
  TaskItem.configure({ nested: true }),
  Placeholder.configure({ placeholder: PLACEHOLDER }),
];

const PENDING_MENTION = "Dado pendente: o Keeps ainda não avisa pessoas da equipe";
const PENDING_LINK = "Dado pendente: o CRM ainda não vincula notas a negócios ou contatos";
const PENDING_VIS = "Dado pendente: o CRM ainda não compartilha notas com a equipe";
const PENDING_ATT_RM = "Dado pendente: o CRM ainda não remove anexos de uma nota";

function newItem(): KeepCheckItem {
  return { id: `li-${Math.random().toString(36).slice(2, 9)}`, text: "", checked: false };
}

function fileIcon(mime: string, name: string) {
  if (mime.startsWith("image/")) return IconPhoto;
  if (mime.startsWith("audio/")) return IconMicrophone;
  if (mime === "application/pdf" || /\.pdf$/i.test(name)) return IconFileTypePdf;
  return IconFile;
}

function fileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "";
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace(".", ",")} MB`;
}

/** "agora", "há 5 min", "há 2 h", "há 3 dias", depois a data (igual ao cartão). */
function when(iso: string, now = Date.now()): string {
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return "";
  const min = Math.round((now - t) / 60000);
  if (min < 1) return "agora";
  if (min < 60) return `há ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `há ${h} h`;
  const d = Math.round(h / 24);
  if (d < 7) return `há ${d} ${d === 1 ? "dia" : "dias"}`;
  return new Date(t).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" });
}

type Fmt = { label: string; icon?: typeof IconList; text?: string; active: (e: Editor) => boolean; run: (e: Editor) => void };

const FMT_TEXT: Fmt[] = [
  { label: "Negrito", text: "N", active: (e) => e.isActive("bold"), run: (e) => e.chain().focus().toggleBold().run() },
  { label: "Itálico", text: "I", active: (e) => e.isActive("italic"), run: (e) => e.chain().focus().toggleItalic().run() },
  { label: "Sublinhado", text: "S", active: (e) => e.isActive("underline"), run: (e) => e.chain().focus().toggleUnderline().run() },
];
const FMT_LIST: Fmt[] = [
  { label: "Lista com marcadores", icon: IconList, active: (e) => e.isActive("bulletList"), run: (e) => e.chain().focus().toggleBulletList().run() },
  { label: "Lista numerada", icon: IconListNumbers, active: (e) => e.isActive("orderedList"), run: (e) => e.chain().focus().toggleOrderedList().run() },
];

export function KeepEditorDialogD4(p: KeepEditorDialogD4Props) {
  const isNew = !p.note && !!p.newKind;
  const open = p.open && (!!p.note || isNew);
  // "Há mudança não salva" fica aqui: a janela pergunta "Descartar alterações?" ao fechar pelo X, Esc ou fundo.
  const [dirty, setDirty] = useState(false);
  const change = (next: boolean) => {
    if (!next) setDirty(false);
    p.onOpenChange(next);
  };
  return (
    <Dialog open={open} onOpenChange={change} dirty={dirty}>
      {open ? (
        <EditorBody key={p.note?.id ?? `new-${p.newKind}`} {...p} onOpenChange={change} isNew={isNew} dirty={dirty} setDirty={setDirty} />
      ) : null}
    </Dialog>
  );
}

function EditorBody(p: KeepEditorDialogD4Props & { isNew: boolean; dirty: boolean; setDirty: (v: boolean) => void }) {
  const { note, isNew } = p;
  const initialDoc = note?.content ?? EMPTY_KEEP_DOC;
  const initialList = note ? checklistFromDoc(initialDoc) : p.newKind === "list" ? [newItem()] : null;
  const [title, setTitle] = useState(note?.title ?? "");
  const [content, setContent] = useState<KeepDoc>(initialDoc);
  const [list, setList] = useState<KeepCheckItem[] | null>(initialList);
  const [color, setColor] = useState<string | null>(note?.color ?? null);
  const [pinned, setPinned] = useState<boolean>(note?.pinned ?? false);
  const [pending, setPending] = useState<File[]>(p.newFile ? [p.newFile] : []);
  const { dirty, setDirty } = p;
  const [state, setState] = useState<"idle" | "saving" | "error">("idle");
  const [uploading, setUploading] = useState(false);
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkValue, setLinkValue] = useState("");
  const [linkError, setLinkError] = useState("");
  const [hint, setHint] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const itemRefs = useRef<Array<HTMLInputElement | null>>([]);
  const [focusItem, setFocusItem] = useState<number | null>(p.newKind === "list" ? 0 : null);
  const ids = { title: useId(), link: useId(), cl: useId() };

  const editor = useEditor({
    immediatelyRender: false,
    extensions,
    // Como no protótipo: nota que já existe abre com o cursor no fim do texto; nota nova, no título.
    autofocus: isNew ? false : "end",
    content: initialDoc?.type === "doc" ? initialDoc : EMPTY_KEEP_DOC,
    onUpdate: ({ editor: ed }) => {
      setContent(ed.getJSON() as KeepDoc);
      setDirty(true);
    },
    editorProps: {
      attributes: {
        class: "keep-editor d4-kn-rich",
        role: "textbox",
        "aria-multiline": "true",
        "aria-label": "Texto da nota",
        ...(isNew ? {} : { "data-autofocus": "" }),
      },
    },
  });

  useEffect(() => {
    if (focusItem == null) return;
    itemRefs.current[focusItem]?.focus();
  }, [focusItem, list?.length]);

  const canColor = !note?.categoryId && !note?.trashed;
  const colorId = color && (KEEP_NOTE_COLORS as readonly string[]).includes(color) ? color : undefined;
  const done = list?.filter((i) => i.checked).length ?? 0;
  const edited = note ? new Date(note.updatedAt).getTime() - new Date(note.createdAt).getTime() > 60000 : false;

  const empty = !title.trim() && !(list ? list.some((i) => i.text.trim()) : editor && !editor.isEmpty) && pending.length === 0;

  async function finish() {
    if (!isNew && !dirty) {
      p.onOpenChange(false);
      return;
    }
    if (isNew && empty) {
      p.onOpenChange(false);
      return;
    }
    setState("saving");
    try {
      const cleaned = list ? checklistToDoc(list.filter((i) => i.text.trim())) : content;
      if (isNew) await p.onCreate?.({ title, content: cleaned, color, pinned, files: pending });
      else await p.onSave({ title, content: cleaned });
      setDirty(false);
      setState("idle");
      p.onOpenChange(false);
    } catch {
      setState("error");
    }
  }

  function patchItem(i: number, next: Partial<KeepCheckItem>) {
    setList((prev) => (prev ? prev.map((it, k) => (k === i ? { ...it, ...next } : it)) : prev));
    setDirty(true);
  }
  function addItem(at?: number) {
    const base = list ?? [];
    const idx = at ?? base.length;
    const next = [...base];
    next.splice(idx, 0, newItem());
    setList(next);
    setFocusItem(idx);
    setDirty(true);
  }
  function removeItem(i: number) {
    if (!list) return;
    const next = list.filter((_, k) => k !== i);
    setList(next.length ? next : [newItem()]);
    setFocusItem(Math.max(0, i - 1));
    setDirty(true);
  }

  function toggleTaskMode() {
    if (list) return;
    // Sem texto ainda: vira a lista do protótipo (.c2-cl). Com texto: lista de tarefas dentro do texto, como na clássica.
    if (!editor || editor.isEmpty) {
      setList([newItem()]);
      setFocusItem(0);
      setDirty(true);
      return;
    }
    editor.chain().focus().toggleTaskList().run();
  }

  function applyLink() {
    if (!editor) return;
    const href = linkValue.trim();
    if (!href) {
      editor.chain().focus().unsetLink().run();
      setLinkOpen(false);
      return;
    }
    if (!isSafeHref(href)) {
      setLinkError("Use um endereço http(s), de e-mail (mailto:) ou de telefone (tel:).");
      return;
    }
    editor.chain().focus().setLink({ href }).run();
    setLinkOpen(false);
  }

  async function pickFile(file: File) {
    if (isNew) {
      setPending((prev) => [...prev, file]);
      setDirty(true);
      return;
    }
    setUploading(true);
    try {
      await p.onAttach(file);
      setHint("");
    } catch {
      setHint("Não foi possível anexar o arquivo. Tente de novo.");
    } finally {
      setUploading(false);
    }
  }

  const status = useMemo(() => {
    if (state === "saving") return { icon: IconCircleCheck, text: "Salvando…" };
    if (dirty) return { icon: IconCircleCheck, text: "Alterações ainda não salvas · Concluir salva" };
    if (isNew) return { icon: IconCircleCheck, text: "Concluir salva a nota" };
    return { icon: IconCircleCheck, text: `Salva · você editou ${note ? when(note.updatedAt) : ""}` };
  }, [state, dirty, isNew, note]);

  const tb = (f: Fmt) => (
    <button
      key={f.label}
      type="button"
      className="d4-kn-tb-btn"
      aria-label={f.label}
      title={f.label}
      aria-pressed={editor && !list ? f.active(editor) : false}
      disabled={!editor || !!list}
      onMouseDown={(e) => e.preventDefault()}
      onClick={() => editor && f.run(editor)}
    >
      {f.icon ? <f.icon aria-hidden /> : <span aria-hidden data-fmt={f.text}>{f.text}</span>}
    </button>
  );

  const attachments: KeepAttachment[] = note?.attachments ?? [];

  return (
    <DialogContent size="lg" panelClassName={colorId ? `d4-kn d4-kn-c-${colorId}` : "d4-kn"}>
      <DialogHeader className="d4-kn-head">
        <div className="d4-kn-ctx">
          <span className="d4-kn-tile" aria-hidden>
            {list ? <IconListCheck /> : <IconNote />}
          </span>
          <div className="d4-kn-ctx-t">
            <DialogTitle>{isNew ? "Nova nota" : "Editar nota"}</DialogTitle>
            <DialogDescription className="d4-kn-save" role="status" data-state={state}>
              {state === "error" ? (
                <>
                  <span className="d4-kn-save-err">
                    <IconAlertCircle aria-hidden />
                    Não foi possível salvar. O texto continua aqui.
                  </span>{" "}
                  <button type="button" className="d4-kn-linkbtn" onClick={() => void finish()}>
                    Tentar de novo
                  </button>
                </>
              ) : (
                <>
                  <status.icon aria-hidden />
                  {status.text}
                </>
              )}
            </DialogDescription>
          </div>
        </div>
      </DialogHeader>
      {!note?.trashed ? (
        <D4Tip>
          <button
            type="button"
            className="d4-kn-pin"
            aria-pressed={pinned}
            aria-label="Fixar no topo"
            title="Fixar no topo"
            onClick={() => {
              const next = !pinned;
              setPinned(next);
              setHint(next ? "Fixada: fica no topo dos Keeps." : "");
              if (!isNew) p.onPin?.(next);
            }}
          >
            {pinned ? <IconPinFilled aria-hidden /> : <IconPin aria-hidden />}
          </button>
        </D4Tip>
      ) : null}
      <DialogClose className="d4-kn-x">
        <IconX aria-hidden />
      </DialogClose>

      <div className="d4-kn-body">
        <label className="sr-only" htmlFor={ids.title}>
          Título
        </label>
        <input
          id={ids.title}
          className="d4-kn-title"
          type="text"
          placeholder="Título"
          value={title}
          autoComplete="off"
          // A janela da D4 abre no campo marcado; em tela de toque, no painel (não sobe o teclado).
          data-autofocus={isNew && p.newKind !== "list" ? "" : undefined}
          onChange={(e) => {
            setTitle(e.target.value);
            setDirty(true);
          }}
        />
        <div className="d4-kn-tb" role="toolbar" aria-label="Formatação">
          {FMT_TEXT.map(tb)}
          <span className="d4-kn-tb-sep" aria-hidden />
          {FMT_LIST.map(tb)}
          <D4Tip>
            <button
              type="button"
              className="d4-kn-tb-btn"
              aria-label="Lista de tarefas"
              title="Lista de tarefas"
              aria-pressed={list ? true : editor ? editor.isActive("taskList") : false}
              disabled={!editor && !list}
              onMouseDown={(e) => e.preventDefault()}
              onClick={toggleTaskMode}
            >
              <IconListCheck aria-hidden />
            </button>
          </D4Tip>
          <D4Tip>
            <button
              type="button"
              className="d4-kn-tb-btn"
              aria-label="Inserir link"
              title="Inserir link"
              aria-expanded={linkOpen}
              aria-pressed={editor && !list ? editor.isActive("link") : false}
              disabled={!editor || !!list}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                setLinkValue((editor?.getAttributes("link").href as string | undefined) ?? "");
                setLinkError("");
                setLinkOpen((v) => !v);
              }}
            >
              <IconLink aria-hidden />
            </button>
          </D4Tip>
          <D4Tip>
            <button type="button" className="d4-kn-tb-btn" aria-label="Mencionar alguém da equipe" title={PENDING_MENTION} disabled>
              <IconAt aria-hidden />
            </button>
          </D4Tip>
          <D4Tip>
            <button
              type="button"
              className="d4-kn-tb-btn"
              aria-label="Anexar arquivo"
              title="Anexar arquivo"
              aria-busy={uploading || undefined}
              disabled={uploading}
              onClick={() => fileRef.current?.click()}
            >
              <IconPaperclip aria-hidden />
            </button>
          </D4Tip>
          <input
            ref={fileRef}
            type="file"
            hidden
            tabIndex={-1}
            aria-hidden
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) void pickFile(file);
            }}
          />
        </div>

        {linkOpen ? (
          <div className="d4-kn-linkrow">
            <label className="sr-only" htmlFor={ids.link}>
              Endereço do link
            </label>
            <input
              id={ids.link}
              type="url"
              className="d4-kn-linkin"
              placeholder="https://"
              value={linkValue}
              autoFocus
              aria-invalid={linkError ? true : undefined}
              aria-describedby={linkError ? `${ids.link}-e` : undefined}
              onChange={(e) => {
                setLinkValue(e.target.value);
                setLinkError("");
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  applyLink();
                }
                if (e.key === "Escape") {
                  e.preventDefault();
                  e.stopPropagation();
                  setLinkOpen(false);
                }
              }}
            />
            <button type="button" className="d4-btn" onClick={applyLink}>
              <span>Aplicar</span>
            </button>
            {editor?.isActive("link") ? (
              <button
                type="button"
                className="d4-btn"
                data-variant="ghost"
                onClick={() => {
                  editor.chain().focus().unsetLink().run();
                  setLinkOpen(false);
                }}
              >
                <span>Tirar link</span>
              </button>
            ) : null}
            {linkError ? (
              <p className="d4-kn-hint d4-kn-hint-err" id={`${ids.link}-e`} role="alert">
                {linkError}
              </p>
            ) : null}
          </div>
        ) : null}

        {list ? null : <EditorContent editor={editor} className="d4-kn-ed" />}
        {hint ? (
          <p className="d4-kn-hint" role="status">
            {hint}
          </p>
        ) : null}

        {list ? (
          <div className="d4-kn-cl">
            <div className="d4-kn-cl-head">
              <span className="d4-kn-lbl" id={ids.cl}>
                <IconListCheck aria-hidden />
                Lista de tarefas
              </span>
              <span className="d4-kn-meta">
                {done} de {list.length} concluídos
              </span>
              <span className="d4-kn-meter" aria-hidden="true">
                <span style={{ width: `${list.length ? Math.round((done / list.length) * 100) : 0}%` }} />
              </span>
            </div>
            <ul aria-labelledby={ids.cl}>
              {list.map((it, i) => (
                <li key={it.id} className="d4-kn-cl-item" data-done={it.checked ? "" : undefined}>
                  <input
                    type="checkbox"
                    className="d4-kn-check"
                    checked={it.checked}
                    aria-label={`Concluir: ${it.text || `item ${i + 1}`}`}
                    onChange={(e) => patchItem(i, { checked: e.target.checked })}
                  />
                  <input
                    ref={(el) => {
                      itemRefs.current[i] = el;
                    }}
                    type="text"
                    className="d4-kn-cl-in"
                    value={it.text}
                    placeholder="Item da lista"
                    aria-label={`Item ${i + 1}`}
                    autoComplete="off"
                    onChange={(e) => patchItem(i, { text: e.target.value })}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addItem(i + 1);
                      }
                      if (e.key === "Backspace" && it.text === "") {
                        e.preventDefault();
                        removeItem(i);
                      }
                    }}
                  />
                  <button type="button" className="d4-kn-x-sm" aria-label={`Remover item ${i + 1}`} onClick={() => removeItem(i)}>
                    <IconX aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
            <button type="button" className="d4-btn d4-kn-cl-add" data-variant="ghost" onClick={() => addItem()}>
              <IconPlus aria-hidden />
              <span>Adicionar item</span>
            </button>
          </div>
        ) : null}

        {attachments.length || pending.length ? (
          <div className="d4-kn-att" aria-live="polite">
            {attachments.map((a) => {
              const Ic = fileIcon(a.mimeType, a.fileName);
              const href = isSafeHref(a.url) ? a.url : undefined;
              return (
                <span key={a.id} className="d4-kn-achip">
                  <span className="d4-kn-tile d4-kn-tile-sm" aria-hidden>
                    <Ic />
                  </span>
                  <span className="d4-kn-achip-t">
                    {href ? (
                      <a href={href} target="_blank" rel="noreferrer" className="d4-kn-achip-n">
                        {a.fileName}
                      </a>
                    ) : (
                      <strong className="d4-kn-achip-n">{a.fileName}</strong>
                    )}
                    <span className="d4-kn-meta">{fileSize(a.fileSize)}</span>
                  </span>
                  <D4Tip>
                    <button type="button" className="d4-kn-x-sm" aria-label={`Remover ${a.fileName}`} title={PENDING_ATT_RM} disabled>
                      <IconX aria-hidden />
                    </button>
                  </D4Tip>
                </span>
              );
            })}
            {pending.map((f, i) => {
              const Ic = fileIcon(f.type, f.name);
              return (
                <span key={`${f.name}-${i}`} className="d4-kn-achip">
                  <span className="d4-kn-tile d4-kn-tile-sm" aria-hidden>
                    <Ic />
                  </span>
                  <span className="d4-kn-achip-t">
                    <strong className="d4-kn-achip-n">{f.name}</strong>
                    <span className="d4-kn-meta">{fileSize(f.size)} · enviado ao concluir</span>
                  </span>
                  <button
                    type="button"
                    className="d4-kn-x-sm"
                    aria-label={`Remover ${f.name}`}
                    onClick={() => setPending((prev) => prev.filter((_, k) => k !== i))}
                  >
                    <IconX aria-hidden />
                  </button>
                </span>
              );
            })}
          </div>
        ) : null}

        {isNew && empty && !list ? (
          <div className="d4-kn-start">
            <p>Folha em branco. Comece do jeito que preferir:</p>
            <div>
              <button type="button" className="d4-kn-chip" onClick={toggleTaskMode}>
                <IconListCheck aria-hidden />
                Lista de tarefas
              </button>
              <button type="button" className="d4-kn-chip" disabled title={PENDING_MENTION}>
                <IconAt aria-hidden />
                Mencionar alguém <D4PendingBadge title={PENDING_MENTION} />
              </button>
              <button type="button" className="d4-kn-chip" disabled title={PENDING_LINK}>
                <IconBriefcase aria-hidden />
                Vincular a um negócio <D4PendingBadge title={PENDING_LINK} />
              </button>
            </div>
          </div>
        ) : null}

        <div className="d4-kn-metarow">
          <div className="d4-kn-field">
            <label className="d4-kn-lbl" htmlFor={`${ids.title}-v`}>
              <IconLink aria-hidden />
              Vinculada a
            </label>
            <D4Select
              id={`${ids.title}-v`}
              className="d4-kn-select"
              disabled
              title={PENDING_LINK}
              value=""
              options={[{ value: "", label: "Sem vínculo" }]}
              placeholder="Sem vínculo"
            />
          </div>
          <div className="d4-kn-by">
            <D4Avatar name={p.meName || "Você"} size="sm" srLabel={false} />
            <span>
              <strong>Você</strong>
              <span className="d4-kn-meta">{isNew ? "criando agora" : `${note ? when(note.updatedAt) : ""}${edited ? " · editada" : ""}`}</span>
            </span>
          </div>
        </div>
      </div>

      <DialogFooter className="d4-kn-foot">
        {canColor ? (
          <div className="d4-kn-sws" role="radiogroup" aria-label="Cor da nota">
            {[null, ...KEEP_NOTE_COLORS].map((c) => {
              const checked = (color ?? null) === c;
              const label = KEEP_COLOR_LABELS[(c ?? "none") as keyof typeof KEEP_COLOR_LABELS];
              return (
                <D4Tip key={c ?? "none"}>
                  <button
                    type="button"
                    role="radio"
                    className="d4-kn-sw"
                    data-kp-color={c ?? undefined}
                    aria-checked={checked}
                    aria-label={`Cor: ${label}`}
                    title={label}
                    onClick={() => {
                      setColor(c);
                      if (!isNew) p.onColor?.(c);
                    }}
                  >
                    <IconCheck aria-hidden />
                  </button>
                </D4Tip>
              );
            })}
          </div>
        ) : null}
        <div className="d4-seg d4-kn-seg" role="group" aria-label="Quem pode ver">
          <button type="button" className="d4-seg-item" aria-pressed="true" disabled title="Só você vê suas notas">
            <IconLock aria-hidden />
            <span>Só eu</span>
          </button>
          <button type="button" className="d4-seg-item" aria-pressed="false" disabled title={PENDING_VIS}>
            <IconUsers aria-hidden />
            <span>Equipe</span>
          </button>
        </div>
        <span className="d4-kn-gap" />
        {!isNew && (p.onRestore || p.onArchive) ? (
          <D4Tip>
            <button
              type="button"
              className="d4-btn"
              data-variant="icon"
              aria-label={p.onRestore ? "Restaurar nota" : "Arquivar nota"}
              title={p.onRestore ? "Restaurar" : "Arquivar"}
              onClick={() => {
                (p.onRestore ?? p.onArchive)?.();
                p.onOpenChange(false);
              }}
            >
              {p.onRestore ? <IconArrowBackUp aria-hidden /> : <IconArchive aria-hidden />}
            </button>
          </D4Tip>
        ) : null}
        {isNew || p.onTrash ? (
          <D4Tip>
            <button
              type="button"
              className="d4-btn"
              data-variant="icon"
              aria-label={isNew ? "Descartar nota" : (p.trashLabel ?? "Excluir nota")}
              title={isNew ? "Descartar" : (p.trashLabel ?? "Excluir")}
              onClick={() => {
                if (!isNew) p.onTrash?.();
                p.onOpenChange(false);
              }}
            >
              <IconTrash aria-hidden />
            </button>
          </D4Tip>
        ) : null}
        <button type="button" className="d4-btn d4-btn-primary" disabled={state === "saving"} onClick={() => void finish()}>
          <IconCheck aria-hidden />
          <span>Concluir</span>
        </button>
      </DialogFooter>
    </DialogContent>
  );
}
