"use client";

import { useMemo, useState } from "react";
import { ChevronDown, Copy, Lightbulb, Star } from "lucide-react";
import { toast } from "sonner";

import { D4Tip } from "@/components/crm/d4/d4-tip";
import { HeaderPillToggle } from "@/components/crm/section-header";
import { SearchFilterBar } from "@/components/crm/search-filter-bar";
import { AppLoading } from "@/components/crm/app-loading";
import { CARD_SURFACE_CLASS } from "@/components/crm/sortable-header";
import { ButtonGlass } from "@/components/crm/button-glass";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { formDialogCancelClass } from "@/components/ui/form-dialog";
import { D4FootButtons } from "@/components/crm/janelas-d4/foot";
import { D4PickSearch } from "@/components/crm/janelas-d4/pick-list";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";
import { cn } from "@/lib/utils";
import { useKeepCategories, useKeepMutations, useKeepNotes } from "./hooks";
import type { KeepNote, KeepViewMode } from "./types";
import { keepPreviewText } from "./preview";

async function copyKeepPlainText(note: KeepNote) {
  const text = keepPreviewText(note).trim();
  try {
    await navigator.clipboard.writeText(text || " ");
    toast.success("Texto copiado");
  } catch {
    toast.error("Não foi possível copiar.");
  }
}

function KeepPeekCard({
  note,
  onOpen,
  onFavorite,
}: {
  note: KeepNote;
  onOpen: (note: KeepNote) => void;
  onFavorite: (note: KeepNote) => void;
}) {
  const d4 = useUiD4Active();
  if (d4) {
    const favLabel = note.favorite ? "Remover dos favoritos" : "Favoritar";
    return (
      <div className="d4-jan-item d4-jan-note" data-keep-color={note.color || undefined} data-tour="keeps-peek-card">
        <button type="button" className="d4-jan-notebtn" onClick={() => onOpen(note)}>
          <b>{note.title.trim() || "Sem título"}</b>
          <span>{keepPreviewText(note).trim() || "Nota vazia"}</span>
        </button>
        <D4Tip>
          <button type="button" className="d4-jan-icbtn" aria-label={favLabel} title={favLabel} aria-pressed={note.favorite} onClick={() => onFavorite(note)}>
            <Star className={cn("size-4", note.favorite && "fill-current")} aria-hidden />
          </button>
        </D4Tip>
        <D4Tip>
          <button type="button" className="d4-jan-icbtn" aria-label="Copiar texto" title="Copiar texto" data-tour="keeps-peek-copy" onClick={() => void copyKeepPlainText(note)}>
            <Copy className="size-4" aria-hidden />
          </button>
        </D4Tip>
      </div>
    );
  }
  return (
    <div
      className={cn(
        CARD_SURFACE_CLASS,
        "keep-note-card flex items-start gap-1 p-3 shadow-none transition-colors hover:border-primary/40",
      )}
      data-keep-color={note.color || undefined}
      data-tour="keeps-peek-card"
    >
      <button type="button" onClick={() => onOpen(note)} className="min-w-0 flex-1 text-left">
        <h3 className="mb-1 truncate pr-1 text-sm font-semibold text-foreground">
          {note.title.trim() || "Sem título"}
        </h3>
        <p className="line-clamp-4 whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">
          {keepPreviewText(note).trim() || "Nota vazia"}
        </p>
      </button>
      <ButtonGlass
        type="button"
        variant="icon"
        size="icon"
        title={note.favorite ? "Remover dos favoritos" : "Favoritar"}
        tooltipSide="bottom"
        className="size-8 shrink-0 text-muted-foreground"
        aria-label={note.favorite ? "Remover dos favoritos" : "Favoritar"}
        aria-pressed={note.favorite}
        onClick={(e) => {
          e.stopPropagation();
          onFavorite(note);
        }}
      >
        <Star className={cn("size-3.5", note.favorite && "fill-amber-400 text-amber-500")} />
      </ButtonGlass>
      <ButtonGlass
        type="button"
        variant="icon"
        size="icon"
        title="Copiar texto"
        tooltipSide="bottom"
        className="size-8 shrink-0 text-muted-foreground"
        aria-label="Copiar texto"
        data-tour="keeps-peek-copy"
        onClick={(e) => {
          e.stopPropagation();
          void copyKeepPlainText(note);
        }}
      >
        <Copy className="size-3.5" />
      </ButtonGlass>
    </div>
  );
}

function NotesGrid({
  notes,
  onOpen,
  onFavorite,
}: {
  notes: KeepNote[];
  onOpen: (note: KeepNote) => void;
  onFavorite: (note: KeepNote) => void;
}) {
  const d4 = useUiD4Active();
  return (
    <div className={d4 ? "d4-jan-stack" : "grid grid-cols-1 gap-3 sm:grid-cols-2"}>
      {notes.map((note) => (
        <KeepPeekCard key={note.id} note={note} onOpen={onOpen} onFavorite={onFavorite} />
      ))}
    </div>
  );
}

export function KeepPeekPanel({ className }: { className?: string }) {
  const d4 = useUiD4Active();
  const [q, setQ] = useState("");
  const [viewMode, setViewMode] = useState<KeepViewMode>("normal");
  const [open, setOpen] = useState<KeepNote | null>(null);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const notesQuery = useKeepNotes("notes", q);
  const categoriesQuery = useKeepCategories();
  const mut = useKeepMutations("notes", q);
  function toggleFavorite(note: KeepNote) {
    mut.patch.mutate({ id: note.id, patch: { favorite: !note.favorite } });
  }
  const items = notesQuery.data?.items ?? [];
  const categories = categoriesQuery.data?.items ?? [];
  const categoriesMode = viewMode === "categories";

  const categorySections = useMemo(() => {
    const byCat = new Map<string, KeepNote[]>();
    const uncategorized: KeepNote[] = [];
    for (const note of items) {
      if (note.categoryId) {
        const list = byCat.get(note.categoryId) ?? [];
        list.push(note);
        byCat.set(note.categoryId, list);
      } else {
        uncategorized.push(note);
      }
    }
    for (const list of byCat.values()) {
      list.sort((a, b) => a.position - b.position);
    }
    uncategorized.sort((a, b) => a.position - b.position);

    return [
      ...categories.map((cat) => ({
        key: cat.id,
        label: cat.name,
        notes: byCat.get(cat.id) ?? [],
      })),
      {
        key: "none",
        label: "Sem categoria",
        notes: uncategorized,
      },
    ];
  }, [categories, items]);

  function toggleSection(key: string) {
    setExpanded((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  const loading = notesQuery.isLoading || (categoriesMode && categoriesQuery.isLoading);

  if (d4) {
    return (
      <div className={cn("d4-jan-keeps", className)} data-tour="keeps-peek">
        <div data-tour="keeps-peek-search">
          <D4PickSearch value={q} onChange={setQ} placeholder="Pesquisar notas" label="Pesquisar notas" />
        </div>
        <div className="d4-seg d4-jan-seg" role="group" aria-label="Visão" data-tour="keeps-peek-view">
          {([["normal", "Keeps"], ["categories", "Categorias"]] as const).map(([key, label]) => (
            <button key={key} type="button" className="d4-seg-item" aria-pressed={viewMode === key} onClick={() => setViewMode(key)}>
              {label}
            </button>
          ))}
        </div>
        <div className="d4-jan-keeps-list">
          {loading ? (
            <div className="d4-jan-empty" role="status">Carregando…</div>
          ) : items.length === 0 ? (
            <div className="d4-jan-empty">{q.trim() ? "Nenhuma nota encontrada." : "Nenhuma nota no mural."}</div>
          ) : categoriesMode ? (
            categorySections.map((section) => {
              const isOpen = Boolean(expanded[section.key]);
              return (
                <section key={section.key} className="d4-jan-stack">
                  <button type="button" className="d4-jan-section" aria-expanded={isOpen} onClick={() => toggleSection(section.key)}>
                    <span className="d4-jan-inline">
                      <ChevronDown className={cn("size-4", !isOpen && "-rotate-90")} aria-hidden />
                      {section.label}
                    </span>
                    <span className="d4-meta">{section.notes.length}</span>
                  </button>
                  {isOpen ? (
                    section.notes.length === 0 ? (
                      <p className="d4-meta">Nenhuma nota nesta categoria.</p>
                    ) : (
                      <NotesGrid notes={section.notes} onOpen={setOpen} onFavorite={toggleFavorite} />
                    )
                  ) : null}
                </section>
              );
            })
          ) : (
            <NotesGrid notes={items} onOpen={setOpen} onFavorite={toggleFavorite} />
          )}
        </div>
        <KeepPeekDialog note={open} onClose={() => setOpen(null)} />
      </div>
    );
  }

  return (
    <div className={cn("flex h-full min-h-0 flex-col", className)} data-tour="keeps-peek">
      <div className="shrink-0 border-b border-border px-4 py-3">
        <div className="flex items-center gap-2">
          <div data-tour="keeps-peek-search" className="min-w-0 flex-1">
          <SearchFilterBar
            value={q}
            onChange={setQ}
            placeholder="Pesquisar notas..."
            withFilter={false}
            className="min-w-0 flex-1"
          />
          </div>
          <div data-tour="keeps-peek-view">
          <HeaderPillToggle
            value={viewMode}
            onChange={setViewMode}
            options={[
              { key: "normal", label: "Keeps" },
              { key: "categories", label: "Categorias" },
            ]}
          />
          </div>
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        {loading ? (
          <AppLoading variant="inline" className="min-h-[12rem]" />
        ) : items.length === 0 ? (
          <p className="px-1 py-8 text-center text-sm text-muted-foreground">
            {q.trim() ? "Nenhuma nota encontrada." : "Nenhuma nota no mural."}
          </p>
        ) : categoriesMode ? (
          <div className="space-y-2">
            {categorySections.map((section) => {
              const isOpen = Boolean(expanded[section.key]);
              return (
                <section key={section.key} className="rounded-xl border border-border/60">
                  <button
                    type="button"
                    onClick={() => toggleSection(section.key)}
                    aria-expanded={isOpen}
                    className="flex w-full items-center gap-2 px-3 py-2.5 text-left hover:bg-secondary/50"
                  >
                    <ChevronDown
                      className={cn(
                        "size-3.5 shrink-0 text-muted-foreground transition-transform",
                        isOpen ? "rotate-0" : "-rotate-90",
                      )}
                      aria-hidden
                    />
                    <span className="flex min-w-0 flex-1 items-center gap-2">
                      {section.key !== "none" ? (
                        <span
                          data-keep-color={categories.find((c) => c.id === section.key)?.color}
                          className="keep-color-dot size-3 shrink-0 rounded-full border border-border/60"
                          aria-hidden
                        />
                      ) : null}
                      <span className="min-w-0 flex-1 truncate text-xs font-semibold text-muted-foreground">
                        {section.label}
                      </span>
                    </span>
                    <span className="tabular-nums text-[10px] font-semibold text-muted-foreground">
                      {section.notes.length}
                    </span>
                  </button>
                  {isOpen ? (
                    <div className="border-t border-border/60 px-3 py-3">
                      {section.notes.length === 0 ? (
                        <p className="text-xs text-muted-foreground">Nenhuma nota nesta categoria.</p>
                      ) : (
                        <NotesGrid notes={section.notes} onOpen={setOpen} onFavorite={toggleFavorite} />
                      )}
                    </div>
                  ) : null}
                </section>
              );
            })}
          </div>
        ) : (
          <NotesGrid notes={items} onOpen={setOpen} onFavorite={toggleFavorite} />
        )}
      </div>
      <KeepPeekDialog note={open} onClose={() => setOpen(null)} />
    </div>
  );
}

function KeepPeekDialog({ note, onClose }: { note: KeepNote | null; onClose: () => void }) {
  const images = note?.attachments.filter((a) => a.mimeType.startsWith("image/")) ?? [];

  async function copyText() {
    if (!note) return;
    await copyKeepPlainText(note);
  }
  const d4 = useUiD4Active();

  if (d4) {
    return (
      <Dialog
        open={!!note}
        onOpenChange={(v) => {
          if (!v) onClose();
        }}
      >
        <DialogContent size="lg">
          <DialogHeader>
            <DialogTitle>{note?.title.trim() || "Nota"}</DialogTitle>
          </DialogHeader>
          <DialogClose />
          <div className="d4-jan-stack">
            {images.map((img) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={img.id} src={img.url} alt="" className="d4-jan-noteimg" />
            ))}
            <p className="d4-jan-notetext">{note ? keepPreviewText(note).trim() || "Nota vazia" : "Nota vazia"}</p>
          </div>
          <DialogFooter>
            <D4FootButtons cancel="Fechar" onCancel={onClose} onGo={() => void copyText()} icon={<Copy className="size-4" aria-hidden />} go="Copiar texto" />
          </DialogFooter>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog
      open={!!note}
      onOpenChange={(v) => {
        if (!v) onClose();
      }}
    >
      <DialogContent size="lg" className="max-h-[85vh] overflow-hidden">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Lightbulb className="size-4 text-primary" />
            {note?.title.trim() || "Nota"}
          </DialogTitle>
        </DialogHeader>
        <div className="min-h-0 max-h-[55vh] overflow-y-auto px-1 py-2">
          {images.map((img) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={img.id} src={img.url} alt="" className="mb-3 max-h-64 w-full rounded-xl object-contain" />
          ))}
          <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground">
            {note ? keepPreviewText(note).trim() || "Nota vazia" : "Nota vazia"}
          </p>
        </div>
        <DialogFooter>
          <ButtonGlass variant="glass" className={formDialogCancelClass} onClick={onClose}>
            Fechar
          </ButtonGlass>
          <ButtonGlass variant="primary" onClick={() => void copyText()}>
            <Copy className="size-3.5" />
            Copiar texto
          </ButtonGlass>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
