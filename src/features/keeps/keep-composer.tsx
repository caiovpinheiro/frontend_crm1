"use client";

import { useEffect, useRef, useState } from "react";
import { Folder, ListChecks, Paperclip } from "lucide-react";
import { D4Tip } from "@/components/crm/d4/d4-tip";
import { IconBulb, IconListCheck, IconPaperclip } from "@tabler/icons-react";

import { CARD_SURFACE_CLASS } from "@/components/crm/sortable-header";
import { TooltipGlass } from "@/components/crm/tooltip-glass";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import {
  checklistToDoc,
  KeepChecklist,
  type KeepCheckItem,
} from "./keep-checklist";
import { KeepRichEditor } from "./keep-editor";
import { EMPTY_KEEP_DOC, type KeepCategory, type KeepDoc } from "./types";
import { registerKeepsComposerTourBridge } from "@/features/product-tour/keeps-tour-bridge";

function emptyItems(): KeepCheckItem[] {
  return [{ id: `li-${Math.random().toString(36).slice(2, 9)}`, text: "", checked: false }];
}

export function KeepComposer({
  onCreate,
  pending,
  categories,
  variant,
  onOpenEditor,
}: {
  /** Nova interface (D4): barra "Anotar alguma coisa…" do protótipo (d4-c2 .c2-quick). */
  variant?: "d4";
  /** Só D4: os botões da barra abrem a janela de nota do protótipo em vez de abrir a barra. */
  onOpenEditor?: (kind: "text" | "list" | "file", file?: File) => void;
  onCreate: (input: {
    title: string;
    content: KeepDoc;
    file?: File;
    categoryId?: string | null;
  }) => Promise<void>;
  pending?: boolean;
  /** Quando informado (modo Categorias), mostra o seletor no rodapé do composer. */
  categories?: KeepCategory[];
}) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState<KeepDoc>(EMPTY_KEEP_DOC);
  const [checklist, setChecklist] = useState(false);
  const [items, setItems] = useState<KeepCheckItem[]>(emptyItems);
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const fileHold = useRef<File | null>(null);

  useEffect(() => {
    registerKeepsComposerTourBridge((mode) => {
      if (mode === "closed") {
        setTitle("");
        setContent(EMPTY_KEEP_DOC);
        setItems(emptyItems());
        setChecklist(false);
        setCategoryId(null);
        setOpen(false);
        return;
      }
      setChecklist(mode === "checklist");
      setOpen(true);
    });
    return () => registerKeepsComposerTourBridge(null);
  }, []);

  const showCategoryPicker = categories !== undefined;
  const selectedCategory = categories?.find((c) => c.id === categoryId) ?? null;

  function reset() {
    setTitle("");
    setContent(EMPTY_KEEP_DOC);
    setItems(emptyItems());
    fileHold.current = null;
    setChecklist(false);
    setCategoryId(null);
    setOpen(false);
  }

  async function submit() {
    const doc = checklist ? checklistToDoc(items) : content;
    await onCreate({
      title,
      content: doc,
      file: fileHold.current ?? undefined,
      ...(showCategoryPicker ? { categoryId } : {}),
    });
    reset();
  }

  const d4 = variant === "d4";
  const startList = () => {
    setItems(emptyItems());
    setChecklist(true);
    setOpen(true);
  };

  return (
    <div
      data-tour="keeps-composer"
      role={d4 && !open ? "group" : undefined}
      aria-label={d4 && !open ? "Criar nota" : undefined}
      className={
        d4
          ? cn("d4-kp-quick", open && "d4-kp-quick-open")
          : cn(CARD_SURFACE_CLASS, "keep-note-card mx-auto w-full max-w-xl p-3 shadow-none")
      }
      data-keep-color={selectedCategory?.color || undefined}
    >
      <input
        ref={fileRef}
        type="file"
        className="hidden"
        onChange={(e) => {
          const picked = e.target.files?.[0] ?? null;
          e.target.value = "";
          if (d4 && onOpenEditor && !open) {
            if (picked) onOpenEditor("file", picked);
            return;
          }
          fileHold.current = picked;
          setOpen(true);
        }}
      />
      {!open && d4 ? (
        <>
          <button type="button" className="d4-kp-quick-main" data-d4-kp-new="" onClick={() => (onOpenEditor ? onOpenEditor("text") : setOpen(true))}>
            <IconBulb aria-hidden />
            <span>Anotar alguma coisa…</span>
          </button>
          <D4Tip>
            <button
              type="button"
              className="d4-btn d4-kp-quick-tool"
              data-variant="icon"
              aria-label="Nova lista de tarefas"
              title="Nova lista"
              data-tour="keeps-composer-list"
              onClick={() => (onOpenEditor ? onOpenEditor("list") : startList())}
            >
              <IconListCheck aria-hidden />
            </button>
          </D4Tip>
          <D4Tip>
            <button
              type="button"
              className="d4-btn d4-kp-quick-tool"
              data-variant="icon"
              aria-label="Nova nota com anexo"
              title="Nota com anexo"
              data-tour="keeps-composer-attach"
              onClick={() => fileRef.current?.click()}
            >
              <IconPaperclip aria-hidden />
            </button>
          </D4Tip>
        </>
      ) : !open ? (
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="min-w-0 flex-1 rounded-xl px-3 py-2 text-left text-sm text-muted-foreground"
          >
            Criar uma nota...
          </button>
          <TooltipGlass label="Lista" side="bottom">
            <button
              type="button"
              className="rounded-lg p-2 text-muted-foreground hover:bg-secondary hover:text-foreground"
              aria-label="Lista"
              data-tour="keeps-composer-list"
              onClick={() => {
                setItems(emptyItems());
                setChecklist(true);
                setOpen(true);
              }}
            >
              <ListChecks className="size-4" />
            </button>
          </TooltipGlass>
          <TooltipGlass label="Imagem" side="bottom">
            <button
              type="button"
              className="rounded-lg p-2 text-muted-foreground hover:bg-secondary hover:text-foreground"
              aria-label="Imagem"
              data-tour="keeps-composer-attach"
              onClick={() => fileRef.current?.click()}
            >
              <Paperclip className="size-4" />
            </button>
          </TooltipGlass>
        </div>
      ) : (
        <div className="space-y-2" data-tour="keeps-composer-open">
          <input
            autoFocus={!checklist}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Título"
            data-tour="keeps-composer-title"
            className="w-full bg-transparent pb-2 text-sm font-semibold text-foreground outline-none"
          />
          <div className="border-t border-border" aria-hidden />
          {checklist ? (
            <KeepChecklist items={items} onChange={setItems} autoFocus />
          ) : (
            <KeepRichEditor
              content={content}
              onChange={setContent}
              compact
              placeholder="Criar uma nota..."
            />
          )}
          <div className="flex items-center gap-2">
            {showCategoryPicker ? (
              <DropdownMenu>
                <DropdownMenuTrigger
                  aria-label="Categoria"
                  className={cn(
                    "inline-flex max-w-[12rem] items-center gap-1.5 rounded-full px-2.5 py-1.5 text-sm",
                    selectedCategory
                      ? "bg-secondary font-semibold text-foreground"
                      : "text-muted-foreground hover:bg-secondary hover:text-foreground",
                  )}
                >
                  <Folder className="size-3.5 shrink-0" />
                  <span className="truncate">{selectedCategory?.name ?? "Categoria"}</span>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="min-w-[10rem]">
                  <DropdownMenuItem onClick={() => setCategoryId(null)}>
                    Sem categoria
                  </DropdownMenuItem>
                  {(categories ?? []).map((cat) => (
                    <DropdownMenuItem
                      key={cat.id}
                      className="flex items-center"
                      onClick={() => setCategoryId(cat.id)}
                    >
                      <span
                        data-keep-color={cat.color}
                        className="keep-color-dot mr-2 size-3 rounded-full border border-border/60"
                        aria-hidden
                      />
                      {cat.name}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            ) : null}
            <div className="ml-auto flex gap-2" data-tour="keeps-composer-save">
              <button
                type="button"
                className="rounded-full px-3 py-1.5 text-sm text-muted-foreground hover:text-foreground"
                onClick={reset}
              >
                Fechar
              </button>
              <button
                type="button"
                disabled={pending}
                onClick={() => void submit()}
                className="rounded-full bg-primary px-3 py-1.5 text-sm font-semibold text-primary-foreground"
              >
                Salvar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
