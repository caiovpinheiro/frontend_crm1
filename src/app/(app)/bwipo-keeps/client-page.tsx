"use client";

import { useKeepCategories, useKeepMutations, useKeepNotes } from "@/features/keeps/hooks";
import { useEffect, useMemo, useRef, useState } from "react";
import { Archive, CirclePlay, FolderPlus, Lightbulb, Palette, Pencil, Plus, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";

import { EmptyState } from "@/components/crm/empty-state";
import { PaginationGlass } from "@/components/crm/pagination-glass";
import { NavRailSpacer } from "@/components/crm/nav-rail-spacer";
import { PageActionsMenu } from "@/components/crm/page-toolbar";
import { PageChrome } from "@/components/crm/page-header";
import { HeaderPillToggle, SectionHeader } from "@/components/crm/section-header";
import { SearchFilterBar } from "@/components/crm/search-filter-bar";
import { AppLoading } from "@/components/crm/app-loading";
import { useIsMobile, useMediaQuery } from "@/hooks/use-media-query";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";
import { D4Menu, D4State } from "@/components/crm/d4";
import { D4HeaderChips } from "@/components/crm/d4/d4-header-parts";
import { D4PageHeader } from "@/components/crm/d4/d4-page-header";
import { D4DeniedState } from "@/components/crm/d4/d4-denied-state";
import { D4LoadError } from "@/components/crm/d4/d4-error-state";
import { isDeniedError } from "@/lib/load-error";
import { useSession } from "next-auth/react";
import { IconArchive, IconBulb, IconDots, IconPalette, IconSearch, IconTrash, IconUsers } from "@tabler/icons-react";

import {
  KeepCardD4,
  KEEPS_CHIPS,
  KEEPS_SHARED_PENDING,
  KeepsNewButtonD4,
  KeepsSearchD4,
  KeepsSectionHeadD4,
  KeepsSubtitleD4,
  KeepsToolbarD4,
  KeepsViewSegD4,
  keepChipFilter,
  keepIsList,
  type KeepsChipD4,
} from "./keeps-d4";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { cn } from "@/lib/utils";
import { KeepCard } from "@/features/keeps/keep-card";
import { KeepBoard, type KeepBoardSection } from "@/features/keeps/keep-board";
import { KeepComposer } from "@/features/keeps/keep-composer";
import { KeepEditorDialog } from "@/features/keeps/keep-editor-dialog";
import { KeepEditorDialogD4, type KeepNewKindD4 } from "@/features/keeps/keep-editor-dialog-d4";
import { GOOGLE_KEEP_TUTORIAL_PLAYER } from "@/features/keeps/keep-import-tutorial";
import { KeepCategoryDialog } from "@/features/keeps/keep-category-dialog";
import { PageTourButton } from "@/features/product-tour";
import {
  registerKeepsFolderTourBridge,
  registerKeepsSceneTourBridge,
} from "@/features/product-tour/keeps-tour-bridge";
import { KeepsTourDemo, type KeepsTourScene } from "@/features/product-tour/keeps-tour-demo";
import { KeepColorSwatches } from "@/features/keeps/keep-color-swatches";
import {
  KEEP_COLOR_LABELS,
  KEEP_CATEGORY_COLOR_LABELS,
  KEEP_CATEGORY_COLORS,
  KEEP_NOTE_COLORS,
  type KeepNoteColorId,
} from "@/features/keeps/colors";
import {
  EMPTY_KEEP_DOC,
  type KeepCategory,
  type KeepFolder,
  type KeepNote,
  type KeepViewMode,
} from "@/features/keeps/types";

function CategorySectionHeader({
  category,
  onRename,
  onDelete,
  onAddNote,
  onColor,
}: {
  category: KeepCategory;
  onRename: (name: string) => void;
  onDelete: () => void;
  onAddNote: () => void;
  onColor: (color: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(category.name);
  const [paletteOpen, setPaletteOpen] = useState(false);

  return (
    <div className="flex w-full min-w-0 flex-col gap-2">
      <div className="flex w-full min-w-0 items-center gap-2">
        <span
          data-keep-color={category.color}
          className="keep-color-dot size-3.5 shrink-0 rounded-full border border-border/60"
          aria-hidden
        />
        {editing ? (
          <input
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            onBlur={() => {
              const next = name.trim();
              setEditing(false);
              if (!next || next === category.name) {
                setName(category.name);
                return;
              }
              onRename(next);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") (e.target as HTMLInputElement).blur();
              if (e.key === "Escape") {
                setName(category.name);
                setEditing(false);
              }
            }}
            className="min-w-0 flex-1 rounded-md border border-border bg-card px-2 py-1 text-xs font-semibold text-foreground"
          />
        ) : (
          <p className="min-w-0 flex-1 truncate text-xs font-semibold text-muted-foreground">{category.name}</p>
        )}
        <button
          type="button"
          className="rounded-md p-1 text-muted-foreground hover:bg-secondary hover:text-foreground"
          aria-label="Criar nota nesta categoria"
          onClick={onAddNote}
        >
          <Plus className="size-3.5" />
        </button>
        <button
          type="button"
          className="rounded-md p-1 text-muted-foreground hover:bg-secondary hover:text-foreground"
          aria-label="Cor da categoria"
          aria-expanded={paletteOpen}
          onClick={() => setPaletteOpen((v) => !v)}
        >
          <Palette className="size-3.5" />
        </button>
        <button
          type="button"
          className="rounded-md p-1 text-muted-foreground hover:bg-secondary hover:text-foreground"
          aria-label="Renomear categoria"
          onClick={() => {
            setName(category.name);
            setEditing(true);
          }}
        >
          <Pencil className="size-3.5" />
        </button>
        <button
          type="button"
          className="rounded-md p-1 text-muted-foreground hover:bg-secondary hover:text-destructive"
          aria-label="Excluir categoria"
          onClick={onDelete}
        >
          <Trash2 className="size-3.5" />
        </button>
      </div>
      {paletteOpen ? (
        <KeepColorSwatches
          value={category.color}
          showDefault={false}
          colors={[...KEEP_CATEGORY_COLORS]}
          labels={{ ...KEEP_CATEGORY_COLOR_LABELS }}
          onChange={(next) => {
            if (!next) return;
            onColor(next);
            setPaletteOpen(false);
          }}
        />
      ) : null}
    </div>
  );
}

export default function BwipoKeepsClientPage() {
  const isMobile = useIsMobile();
  // O corte do CSS do cabeçalho D4: até aqui busca, chips e visões ficam na barra de baixo e no ⋯.
  const d4Phone = useMediaQuery("(max-width: 760px)");
  const d4 = useUiD4Active();
  const { confirm: confirmD4, dialog: confirmDialog } = useConfirm();
  const [folder, setFolder] = useState<KeepFolder>("notes");
  const [viewMode, setViewMode] = useState<KeepViewMode>("normal");
  const [q, setQ] = useState("");
  const [colorFilter, setColorFilter] = useState<string[]>([]);
  const [filterOpen, setFilterOpen] = useState(false);
  const [active, setActive] = useState<KeepNote | null>(null);
  // Nova interface: nota nova abre a janela do protótipo (Nova nota / Anotar / lista / anexo).
  const [draft, setDraft] = useState<{ kind: KeepNewKindD4; file?: File } | null>(null);
  const [categoryOpen, setCategoryOpen] = useState(false);
  const [tourScene, setTourScene] = useState<KeepsTourScene | null>(null);
  const importRef = useRef<HTMLInputElement>(null);
  // Nova interface: chips do protótipo (Todas/Fixadas/Listas/Arquivadas + Lixeira do CRM) sobre as pastas.
  const [chip, setChip] = useState<KeepsChipD4>("all");
  // nova interface: a página é o conteúdo principal (marco <main>); a clássica segue com <div>
  const Root = d4 ? "main" : "div";
  const { data: session } = useSession();
  const meName = (session?.user?.name ?? "").trim();
  const notesQuery = useKeepNotes(folder, q, colorFilter);
  const categoriesQuery = useKeepCategories();
  const mut = useKeepMutations(folder, q, colorFilter);

  useEffect(() => {
    registerKeepsFolderTourBridge({
      setFolder,
      setViewMode,
    });
    registerKeepsSceneTourBridge(setTourScene);
    return () => {
      registerKeepsFolderTourBridge(null);
      registerKeepsSceneTourBridge(null);
    };
  }, []);

  const items = useMemo(() => notesQuery.data?.items ?? [], [notesQuery.data?.items]);
  // Nova interface: a consulta falhou sem nenhuma nota carregada (não é "Nenhuma nota ainda").
  const d4Failed = d4 && notesQuery.isLoadingError;
  const categories = categoriesQuery.data?.items ?? [];
  const usedColors = (notesQuery.data?.usedColors ?? []).filter((c): c is KeepNoteColorId =>
    KEEP_NOTE_COLORS.includes(c as KeepNoteColorId),
  );
  const hasUncolored = Boolean(notesQuery.data?.hasUncolored);
  const showColorFilter = usedColors.length > 0 || hasUncolored;
  const pinned = useMemo(() => items.filter((n) => n.pinned), [items]);
  const rest = useMemo(() => items.filter((n) => !n.pinned), [items]);

  const categoriesMode = folder === "notes" && viewMode === "categories";

  const d4Chip: KeepsChipD4 = folder === "archive" ? "archive" : folder === "trash" ? "trash" : chip === "archive" || chip === "trash" ? "all" : chip;
  const d4Items = useMemo(() => (folder === "notes" ? keepChipFilter(items, d4Chip) : items), [folder, items, d4Chip]);
  // Rodapé do protótipo (1–N de N keeps, Itens por página, Anterior/Próxima): a API devolve tudo de uma vez,
  // então só a exibição é paginada aqui.
  const [d4Per, setD4Per] = useState(50);
  const [d4PageWanted, setD4Page] = useState(1);
  const d4Last = Math.max(1, Math.ceil(d4Items.length / d4Per));
  const d4Page = Math.min(d4PageWanted, d4Last);
  const d4Start = (d4Page - 1) * d4Per;
  const d4Shown = useMemo(() => d4Items.slice(d4Start, d4Start + d4Per), [d4Items, d4Start, d4Per]);
  const d4Sections = useMemo<KeepBoardSection[]>(() => {
    const pinAll = d4Items.filter((n) => n.pinned).length;
    const othersAll = d4Items.length - pinAll;
    const pin = d4Shown.filter((n) => n.pinned);
    const others = d4Shown.filter((n) => !n.pinned);
    if (d4Chip === "all" && pinAll && othersAll && (pin.length || others.length)) {
      return [
        { key: "pinned", label: "Fixadas", notes: pin, showLabel: pin.length > 0, header: <KeepsSectionHeadD4 label="Fixadas" count={pinAll} pinned /> },
        { key: "others", label: "Outras", notes: others, showLabel: others.length > 0, header: <KeepsSectionHeadD4 label="Outras" count={othersAll} /> },
      ];
    }
    return [{ key: d4Chip === "all" ? "others" : d4Chip, label: "", notes: d4Shown, showLabel: false }];
  }, [d4Items, d4Shown, d4Chip]);
  /** Arrastar numa página: devolve a ordem da página para a lista inteira antes de numerar (mesma chamada da clássica). */
  const d4Reorder = (secs: Array<{ key: string; notes: KeepNote[] }>) => {
    const before = d4Items.slice(0, d4Start);
    const after = d4Items.slice(d4Start + d4Per);
    const pagePin = secs.find((x) => x.key === "pinned")?.notes ?? [];
    const pageRest = secs.filter((x) => x.key !== "pinned").flatMap((x) => x.notes);
    handleNormalReorder([
      { key: "pinned", notes: [...before.filter((n) => n.pinned), ...pagePin, ...after.filter((n) => n.pinned)] },
      { key: "others", notes: [...before.filter((n) => !n.pinned), ...pageRest, ...after.filter((n) => !n.pinned)] },
    ]);
  };
  const d4Foot =
    d4 && !categoriesMode && d4Items.length > 0 ? (
      <PaginationGlass
        variant="d4"
        total={d4Items.length}
        entityLabel="keeps"
        entitySingular="keep"
        page={d4Page}
        lastPage={d4Last}
        canPrev={d4Page > 1}
        canNext={d4Page < d4Last}
        onPrev={() => setD4Page(d4Page - 1)}
        onNext={() => setD4Page(d4Page + 1)}
        perPage={d4Per}
        onPerPageChange={(v) => {
          setD4Per(v);
          setD4Page(1);
        }}
      />
    ) : null;
  // A API não devolve contagem por pasta: cada chip só mostra número quando a própria pasta está carregada
  // (Notas → Todas/Fixadas/Listas; Arquivadas e Lixeira quando abertas). Compartilhadas não existe no CRM.
  const d4Counts: Partial<Record<KeepsChipD4, number>> =
    notesQuery.isLoading || d4Failed || q || colorFilter.length
      ? {}
      : folder === "notes"
        ? { all: items.length, pinned: items.filter((n) => n.pinned).length, lists: items.filter(keepIsList).length }
        : { [folder === "archive" ? "archive" : "trash"]: items.length };
  const chooseChip = (c: KeepsChipD4) => {
    setChip(c);
    setD4Page(1);
    setFolder(c === "archive" ? "archive" : c === "trash" ? "trash" : "notes");
  };
  /** Nova interface: apagar de vez pede confirmação (a clássica apaga no clique). */
  const removeForeverD4 = async (note: KeepNote) => {
    const ok = await confirmD4({
      title: "Excluir nota para sempre?",
      description: `${note.title?.trim() ? `“${note.title.trim()}”` : "A nota"} é apagada, com os anexos. Não dá para desfazer.`,
      confirmLabel: "Excluir nota",
      destructive: true,
    });
    if (ok) mut.remove.mutate({ id: note.id, forever: true });
  };
  const d4Card = (note: KeepNote, ctx: { ghost?: boolean; floating?: boolean; onOpen: () => void; onMovePointerDown?: (e: React.PointerEvent) => void }) => (
    <KeepCardD4
      note={note}
      meName={meName}
      ghost={ctx.ghost}
      floating={ctx.floating}
      onOpen={ctx.onOpen}
      onMovePointerDown={
        ctx.onMovePointerDown
          ? (e) => {
              // como a clássica: no celular só arrasta pela alça (a D4 não tem alça; a ordem fica no computador)
              if (window.matchMedia("(max-width: 767px)").matches) return;
              ctx.onMovePointerDown?.(e);
            }
          : undefined
      }
      onPin={folder === "notes" ? () => mut.patch.mutate({ id: note.id, patch: { pinned: !note.pinned } }) : undefined}
      onFavorite={folder === "notes" ? () => mut.patch.mutate({ id: note.id, patch: { favorite: !note.favorite } }) : undefined}
      onArchive={folder === "notes" ? () => mut.patch.mutate({ id: note.id, patch: { archived: true } }) : undefined}
      onRestore={
        folder === "archive"
          ? () => mut.patch.mutate({ id: note.id, patch: { archived: false } })
          : folder === "trash"
            ? () => mut.patch.mutate({ id: note.id, patch: { trashed: false } })
            : undefined
      }
      onTrash={
        folder === "trash" ? () => void removeForeverD4(note) : () => mut.remove.mutate({ id: note.id })
      }
      trashLabel={folder === "trash" ? "Excluir para sempre" : "Mover para a lixeira"}
      onColor={note.categoryId || folder === "trash" ? undefined : (color) => mut.patch.mutate({ id: note.id, patch: { color } })}
      onContent={folder === "notes" ? (content) => mut.patch.mutate({ id: note.id, patch: { content } }) : undefined}
    />
  );

  const normalSections = useMemo<KeepBoardSection[]>(
    () => [
      {
        key: "pinned",
        label: "Fixadas",
        notes: pinned,
        showLabel: pinned.length > 0,
      },
      {
        key: "others",
        label: "Outras",
        notes: rest,
        showLabel: pinned.length > 0,
      },
    ],
    [pinned, rest],
  );

  const categorySections = useMemo<KeepBoardSection[]>(() => {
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

    const sections: KeepBoardSection[] = categories.map((cat) => ({
      key: cat.id,
      label: cat.name,
      notes: byCat.get(cat.id) ?? [],
      alwaysShowLabel: true,
      header: (
        <CategorySectionHeader
          category={cat}
          onRename={(name) =>
            mut.patchCategory.mutate(
              { id: cat.id, patch: { name } },
              {
                onError: (err) =>
                  toast.error(err instanceof Error ? err.message : "Não foi possível renomear."),
              },
            )
          }
          onDelete={async () => {
            const ok = d4
              ? await confirmD4({
                  title: "Excluir categoria?",
                  description: `"${cat.name}" sai da lista. As notas vão para Sem categoria.`,
                  confirmLabel: "Excluir",
                  destructive: true,
                })
              : window.confirm(`Excluir a categoria "${cat.name}"? As notas vão para Sem categoria.`);
            if (!ok) return;
            mut.removeCategory.mutate(cat.id, {
              onError: (err) =>
                toast.error(err instanceof Error ? err.message : "Não foi possível excluir."),
            });
          }}
          onAddNote={() => {
            void (async () => {
              try {
                const created = await mut.create.mutateAsync({
                  content: EMPTY_KEEP_DOC,
                  categoryId: cat.id,
                });
                setActive(created.note);
              } catch (err) {
                toast.error(err instanceof Error ? err.message : "Não foi possível criar a nota.");
              }
            })();
          }}
          onColor={(color) =>
            mut.patchCategory.mutate(
              { id: cat.id, patch: { color } },
              {
                onError: (err) =>
                  toast.error(err instanceof Error ? err.message : "Não foi possível alterar a cor."),
              },
            )
          }
        />
      ),
    }));

    sections.push({
      key: "none",
      label: "Sem categoria",
      notes: uncategorized,
      alwaysShowLabel: true,
      header: (
        <div className="flex w-full min-w-0 items-center gap-2">
          <p className="min-w-0 flex-1 truncate text-xs font-semibold text-muted-foreground">
            Sem categoria
          </p>
          <button
            type="button"
            className="rounded-md p-1 text-muted-foreground hover:bg-secondary hover:text-foreground"
            aria-label="Criar nota sem categoria"
            onClick={() => {
              void (async () => {
                try {
                  const created = await mut.create.mutateAsync({
                    content: EMPTY_KEEP_DOC,
                    categoryId: null,
                  });
                  setActive(created.note);
                } catch (err) {
                  toast.error(err instanceof Error ? err.message : "Não foi possível criar a nota.");
                }
              })();
            }}
          >
            <Plus className="size-3.5" />
          </button>
        </div>
      ),
    });

    return sections;
  }, [categories, items, mut, d4, confirmD4]);

  function handleNormalReorder(secs: Array<{ key: string; notes: KeepNote[] }>) {
    const pinnedIds = secs.find((s) => s.key === "pinned")?.notes.map((n) => n.id) ?? [];
    const restIds = secs.find((s) => s.key === "others")?.notes.map((n) => n.id) ?? [];
    mut.reorder.mutate(
      [
        ...pinnedIds.map((id, i) => ({ id, pinned: true, position: (i + 1) * 1000 })),
        ...restIds.map((id, i) => ({ id, pinned: false, position: (i + 1) * 1000 })),
      ],
      {
        onError: (err) =>
          toast.error(err instanceof Error ? err.message : "Não foi possível reordenar."),
      },
    );
  }

  function handleCategoryReorder(secs: Array<{ key: string; notes: KeepNote[] }>) {
    const payload = secs.flatMap((s) =>
      s.notes.map((n, i) => ({
        id: n.id,
        position: (i + 1) * 1000,
        categoryId: s.key === "none" ? null : s.key,
      })),
    );
    mut.reorder.mutate(payload, {
      onError: (err) =>
        toast.error(err instanceof Error ? err.message : "Não foi possível reordenar."),
    });
  }

  const d4Counted = folder === "notes" && !notesQuery.isLoading && !d4Failed && !q && colorFilter.length === 0;
  const d4Pinned = items.filter((n) => n.pinned).length;
  const searchD4 = (v: string) => {
    setQ(v);
    setD4Page(1);
  };
  const colorMenuD4 = showColorFilter ? (
      <span className="d4-kp-colors">
        <D4Menu
          label={colorFilter.length ? `Filtrar por cor (${colorFilter.length})` : "Filtrar por cor"}
          menuLabel="Cor"
          icon={IconPalette}
          align="end"
          items={[
            ...(hasUncolored ? [{ key: "none", label: "Padrão" }] : []),
            ...usedColors.map((c) => ({ key: c, label: c })),
          ].map((c) => ({
            label: c.key === "none" ? "Padrão" : (KEEP_COLOR_LABELS[c.key as KeepNoteColorId] ?? c.label),
            checked: colorFilter.includes(c.key),
            iconNode: <i className="d4-kp-dot" data-kp-color={c.key === "none" ? undefined : c.key} aria-hidden />,
            onSelect: () =>
              setColorFilter((prev) => (prev.includes(c.key) ? prev.filter((x) => x !== c.key) : [...prev, c.key])),
          }))}
        />
      </span>
    ) : null;

  return (
    <Root className={cn("v2-screen v2-screen-fill grid grid-cols-[var(--nav-rail-w,76px)_1fr] overflow-hidden bg-background")}>
      {confirmDialog}
      <NavRailSpacer />
      <PageChrome
        className={cn("px-4 py-5", d4 && "d4-kp-page")}
        header={
          <>
            <input
              ref={importRef}
              type="file"
              accept=".zip,application/zip"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (!file) return;
                mut.importZip.mutate(file, {
                  onSuccess: (r) => toast.success(`${r.imported} notas importadas`),
                  onError: (err) => toast.error(err instanceof Error ? err.message : "Falha na importação"),
                });
              }}
            />
            {d4 ? (
              <D4PageHeader
                className="d4-ix-ph d4-kp-ph"
                sticky={false}
                title="Bwipo Keeps"
                standard={{
                  phoneGap: 8,
                  phoneSubtitle: d4Counted ? <KeepsSubtitleD4 items={items} /> : undefined,
                  summary: d4Counted
                    ? {
                        items: [
                          <><strong>{items.length.toLocaleString("pt-BR")}</strong> {items.length === 1 ? "nota" : "notas"}</>,
                          <><strong>{d4Pinned.toLocaleString("pt-BR")}</strong> {d4Pinned === 1 ? "fixada" : "fixadas"}</>,
                        ],
                      }
                    : undefined,
                  ...(d4Phone
                    ? null
                    : {
                        search: <KeepsSearchD4 q={q} onQ={searchD4} />,
                        shortcuts: (
                          <>
                            <D4HeaderChips
                              label="Filtros"
                              tourId="keeps-folders"
                              options={KEEPS_CHIPS.map((c) => ({ ...c, count: d4Counts[c.id] }))}
                              value={d4Chip}
                              onChange={chooseChip}
                            />
                            {colorMenuD4}
                          </>
                        ),
                        views: folder === "notes" ? <KeepsViewSegD4 mode={viewMode} onChange={setViewMode} /> : null,
                        secondary: <PageTourButton tourId="bwipo-keeps" />,
                      }),
                  menu: (
                    <span className="d4-kp-hmenu">
                      {d4Phone ? <PageTourButton tourId="bwipo-keeps" /> : null}
                      {/* só o ⋯: o passeio abre o primeiro botão daqui */}
                      <span className="d4-kp-hmenu" data-tour="keeps-actions">
                        <D4Menu
                          label="Mais ações de Keeps"
                          tip
                          menuLabel="Keeps"
                          icon={IconDots}
                          align="end"
                          items={[
                            ...(d4Phone && folder === "notes"
                              ? (["normal", "categories"] as const).map((m) => ({
                                  label: m === "normal" ? "Keeps" : "Categorias",
                                  group: "Ver como",
                                  radio: true,
                                  checked: viewMode === m,
                                  tourId: m === "normal" ? "keeps-view-mode" : undefined,
                                  onSelect: () => setViewMode(m),
                                }))
                              : []),
                            { label: "Importar Keeps", separated: d4Phone && folder === "notes", iconNode: <Upload size={16} />, tourId: "keeps-import", onSelect: () => importRef.current?.click() },
                            {
                              label: "Como importar Keeps",
                              iconNode: <CirclePlay size={16} />,
                              tourId: "keeps-import-help",
                              onSelect: () => window.open(GOOGLE_KEEP_TUTORIAL_PLAYER, "_blank", "noopener,noreferrer"),
                            },
                            ...(d4Phone ? [] : [{ label: "Compartilhadas", icon: IconUsers, disabled: true, pending: KEEPS_SHARED_PENDING, separated: true }]),
                          ]}
                        />
                      </span>
                    </span>
                  ),
                  primary: (
                    <KeepsNewButtonD4
                      onClick={() => {
                        if (folder !== "notes") chooseChip("all");
                        requestAnimationFrame(() => document.querySelector<HTMLButtonElement>("[data-d4-kp-new]")?.click());
                      }}
                    />
                  ),
                }}
              />
            ) : (
              <SectionHeader
                icon={Lightbulb}
                title="Bwipo Keeps"
                stackSearchOnMobile
                searchBelowClassName="-mt-2 mb-3"
                pinAccessoryEnd={isMobile && folder === "notes"}
                titleAccessory={
                  isMobile && folder === "notes" ? (
                    <div data-tour="keeps-view-mode">
                      <HeaderPillToggle
                        value={viewMode}
                        onChange={setViewMode}
                        options={[
                          { key: "normal", label: "Keeps" },
                          { key: "categories", label: "Categorias" },
                        ]}
                      />
                    </div>
                  ) : null
                }
                searchSlot={
                  <div data-tour="keeps-search" className="w-full">
                  <SearchFilterBar
                    value={q}
                    onChange={setQ}
                    placeholder="Pesquisar notas..."
                    withFilter={showColorFilter}
                    filterOpen={filterOpen}
                    activeCount={colorFilter.length}
                    onFilterClick={() => setFilterOpen((v) => !v)}
                    className="w-full"
                  >
                    {filterOpen && showColorFilter ? (
                      <div className="absolute right-0 top-12 z-30 w-[min(100%,20rem)] rounded-2xl border border-border bg-card p-3 shadow-lg">
                        <p className="mb-2 text-xs font-semibold text-muted-foreground">Cor</p>
                        <KeepColorSwatches
                          selected={colorFilter}
                          showDefault={hasUncolored}
                          colors={usedColors}
                          onChange={(color) => {
                            const key = color ?? "none";
                            setColorFilter((prev) =>
                              prev.includes(key) ? prev.filter((c) => c !== key) : [...prev, key],
                            );
                          }}
                        />
                        {colorFilter.length > 0 ? (
                          <button
                            type="button"
                            className="mt-2 text-xs font-semibold text-primary"
                            onClick={() => setColorFilter([])}
                          >
                            Limpar cores
                          </button>
                        ) : null}
                      </div>
                    ) : null}
                  </SearchFilterBar>
                  </div>
                }
                actions={
                  <div className="flex min-w-0 flex-nowrap items-center gap-2 md:flex-wrap md:justify-end">
                    {folder === "notes" && !isMobile ? (
                      <div data-tour="keeps-view-mode">
                      <HeaderPillToggle
                        value={viewMode}
                        onChange={setViewMode}
                        options={[
                          { key: "normal", label: "Keeps" },
                          { key: "categories", label: "Categorias" },
                        ]}
                      />
                      </div>
                    ) : null}
                    <div data-tour="keeps-folders" className="min-w-0">
                    <HeaderPillToggle
                      value={folder}
                      onChange={setFolder}
                      options={[
                        { key: "notes", label: "Notas", icon: Lightbulb },
                        { key: "archive", label: "Arquivo", icon: Archive },
                        { key: "trash", label: "Lixeira", icon: Trash2 },
                      ]}
                      />
                    </div>
                  </div>
                }
                menuSlot={
                  <div className={cn("flex shrink-0 items-center gap-1", isMobile && "ml-auto")}>
                  <PageTourButton tourId="bwipo-keeps" />
                  <div data-tour="keeps-actions">
                  <PageActionsMenu
                    tooltip="Keeps"
                    items={[
                      {
                        icon: <Upload size={14} />,
                        label: "Importar Keeps",
                        tourId: "keeps-import",
                        onClick: () => importRef.current?.click(),
                      },
                      {
                        icon: <CirclePlay size={14} />,
                        label: "Como importar Keeps",
                        tourId: "keeps-import-help",
                        onClick: () => {
                          window.open(GOOGLE_KEEP_TUTORIAL_PLAYER, "_blank", "noopener,noreferrer");
                        },
                      },
                    ]}
                  />
                  </div>
                  </div>
                }
              />
            )}
          </>
        }
        bodyClassName="gap-4"
      >
        <div data-d4-part={d4 ? "sbody" : undefined} className="contents">
        {folder === "notes" ? (
          <KeepComposer
            variant={d4 ? "d4" : undefined}
            onOpenEditor={d4 && !categoriesMode ? (kind, file) => setDraft({ kind, file }) : undefined}
            pending={mut.create.isPending}
            categories={categoriesMode ? categories : undefined}
            onCreate={async ({ title, content, file, categoryId }) => {
              try {
                const created = await mut.create.mutateAsync({
                  title,
                  content: content ?? EMPTY_KEEP_DOC,
                  ...(categoriesMode ? { categoryId: categoryId ?? null } : {}),
                });
                if (file) await mut.attach.mutateAsync({ noteId: created.note.id, file });
              } catch (err) {
                toast.error(err instanceof Error ? err.message : "Não foi possível salvar a nota.");
                throw err;
              }
            }}
          />
        ) : null}

        {d4 && d4Phone ? (
          <KeepsToolbarD4 q={q} onQ={searchD4} chip={d4Chip} onChip={chooseChip} counts={d4Counts} extra={colorMenuD4} />
        ) : null}
        {notesQuery.isLoading || (categoriesMode && categoriesQuery.isLoading) ? (
          <AppLoading variant="inline" className="min-h-0 flex-1" />
        ) : d4Failed ? (
          <div className="d4-kp-empty">
            {isDeniedError(notesQuery.error) ? (
              <D4DeniedState to="a Bwipo Keeps" card={false} />
            ) : (
              <D4LoadError error={notesQuery.error} onRetry={() => void notesQuery.refetch()} headingLevel={2} />
            )}
          </div>
        ) : (d4 ? d4Items.length === 0 : items.length === 0) && !categoriesMode ? (
          <div data-tour="keeps-board">
          {d4 ? (
            <div className="d4-kp-empty">
              <D4State
                kind={q || colorFilter.length ? "noresults" : "empty"}
                icon={q || colorFilter.length ? IconSearch : folder === "trash" ? IconTrash : folder === "archive" ? IconArchive : IconBulb}
                title={q ? `Nenhuma nota para “${q}”` : colorFilter.length ? "Nenhuma nota encontrada" : folder === "trash" ? "Lixeira vazia" : folder === "archive" ? "Nada arquivado" : d4Chip === "pinned" ? "Nenhuma nota fixada" : d4Chip === "lists" ? "Nenhuma lista por aqui" : "Nenhuma nota ainda"}
                text={q || colorFilter.length ? "Confira a grafia ou limpe o filtro de cor." : folder === "archive" ? "Notas arquivadas saem da grade principal e ficam guardadas aqui." : "Crie uma nota ou importe o ZIP do Google Keep."}
                onClear={q || colorFilter.length ? () => { setQ(""); setColorFilter([]); } : undefined}
                clearLabel="Limpar busca"
              />
            </div>
          ) : (
          <EmptyState
            icon={<Lightbulb className="size-7" />}
            title={q || colorFilter.length ? "Nenhuma nota encontrada" : folder === "trash" ? "Lixeira vazia" : folder === "archive" ? "Nada no arquivo" : "Nenhuma nota ainda"}
            description={q || colorFilter.length ? "Tente outro termo ou limpe o filtro de cor." : "Crie uma nota ou importe o ZIP do Google Keep."}
          />
          )}
          </div>
        ) : folder === "notes" && categoriesMode ? (
          <div className="space-y-4">
            <button
              type="button"
              data-tour="keeps-new-category"
              className="inline-flex items-center gap-2 rounded-full border border-dashed border-border px-3 py-2 text-sm font-semibold text-muted-foreground hover:border-primary hover:text-foreground"
              onClick={() => setCategoryOpen(true)}
            >
              <FolderPlus className="size-4" />
              Nova categoria
            </button>
          <div data-tour="keeps-board">
            <KeepBoard
              sections={categorySections}
              renderCard={d4 ? d4Card : undefined}
              gridClassName={d4 ? "d4-kp-grid" : undefined}
              onOpen={setActive}
              onPin={(note) => mut.patch.mutate({ id: note.id, patch: { pinned: !note.pinned } })}
              onFavorite={(note) => mut.patch.mutate({ id: note.id, patch: { favorite: !note.favorite } })}
              onArchive={(note) => mut.patch.mutate({ id: note.id, patch: { archived: true } })}
              onTrash={(note) => mut.remove.mutate({ id: note.id })}
              onColor={(note, color) => {
                if (note.categoryId) return;
                mut.patch.mutate({ id: note.id, patch: { color } });
              }}
              onReorder={handleCategoryReorder}
            />
          </div>
          </div>
        ) : folder === "notes" ? (
          <div data-tour="keeps-board">
          <KeepBoard
            sections={d4 ? d4Sections : normalSections}
            renderCard={d4 ? d4Card : undefined}
            gridClassName={d4 ? "d4-kp-grid" : undefined}
            onOpen={setActive}
            onPin={(note) => mut.patch.mutate({ id: note.id, patch: { pinned: !note.pinned } })}
            onFavorite={(note) => mut.patch.mutate({ id: note.id, patch: { favorite: !note.favorite } })}
            onArchive={(note) => mut.patch.mutate({ id: note.id, patch: { archived: true } })}
            onTrash={(note) => mut.remove.mutate({ id: note.id })}
              onColor={(note, color) => {
                if (note.categoryId) return;
                mut.patch.mutate({ id: note.id, patch: { color } });
              }}
            onReorder={d4 ? d4Reorder : handleNormalReorder}
          />
          </div>
        ) : (
          <div className="space-y-6">
            <section>
              {d4 ? (
                <div className="d4-kp-grid">{d4Shown.map((note) => <div key={note.id} className="contents">{d4Card(note, { onOpen: () => setActive(note) })}</div>)}</div>
              ) : (
              <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {items.map((note) => (
                  <KeepCard
                    key={note.id}
                    note={note}
                    onOpen={() => setActive(note)}
                    onArchive={
                      folder === "archive"
                        ? () => mut.patch.mutate({ id: note.id, patch: { archived: false } })
                        : undefined
                    }
                    onRestore={
                      folder === "trash"
                        ? () => mut.patch.mutate({ id: note.id, patch: { trashed: false } })
                        : undefined
                    }
                    onTrash={
                      folder === "trash"
                        ? () => mut.remove.mutate({ id: note.id, forever: true })
                        : () => mut.remove.mutate({ id: note.id })
                    }
                    onColor={
                      note.categoryId
                        ? undefined
                        : (color) => mut.patch.mutate({ id: note.id, patch: { color } })
                    }
                  />
                ))}
              </div>
              )}
            </section>
          </div>
        )}
        {notesQuery.isLoading ? null : d4Foot}
        </div>
      </PageChrome>

      <KeepCategoryDialog
        open={categoryOpen}
        onOpenChange={setCategoryOpen}
        pending={mut.createCategory.isPending}
        onSubmit={async ({ name, color }) => {
          try {
            await mut.createCategory.mutateAsync({ name, color });
          } catch (err) {
            toast.error(err instanceof Error ? err.message : "Não foi possível criar.");
            throw err;
          }
        }}
      />
      {d4 ? (
        <KeepEditorDialogD4
          note={active}
          newKind={active ? null : (draft?.kind ?? null)}
          newFile={draft?.file ?? null}
          open={!!active || !!draft}
          meName={meName}
          onOpenChange={(v) => {
            if (!v) {
              setActive(null);
              setDraft(null);
            }
          }}
          onSave={async (patch) => {
            if (!active) return;
            await mut.patch.mutateAsync({ id: active.id, patch });
          }}
          onCreate={async ({ title, content, color, pinned, files }) => {
            // Mesmas chamadas da barra "Anotar": cria; cor, fixar e anexos vão em seguida.
            try {
              const created = await mut.create.mutateAsync({ title, content });
              if (color || pinned) await mut.patch.mutateAsync({ id: created.note.id, patch: { ...(color ? { color } : {}), ...(pinned ? { pinned } : {}) } });
              for (const file of files) await mut.attach.mutateAsync({ noteId: created.note.id, file });
            } catch (err) {
              toast.error(err instanceof Error ? err.message : "Não foi possível salvar a nota.");
              throw err;
            }
          }}
          onColor={(color) => {
            if (!active) return;
            mut.patch.mutate({ id: active.id, patch: { color } });
            setActive((prev) => (prev ? { ...prev, color } : prev));
          }}
          onPin={(pinned) => {
            if (!active) return;
            mut.patch.mutate({ id: active.id, patch: { pinned } });
            setActive((prev) => (prev ? { ...prev, pinned } : prev));
          }}
          onArchive={active && !active.archived && !active.trashed ? () => mut.patch.mutate({ id: active.id, patch: { archived: true } }) : undefined}
          onRestore={
            active?.trashed
              ? () => mut.patch.mutate({ id: active.id, patch: { trashed: false } })
              : active?.archived
                ? () => mut.patch.mutate({ id: active.id, patch: { archived: false } })
                : undefined
          }
          onTrash={active ? () => (active.trashed ? void removeForeverD4(active) : mut.remove.mutate({ id: active.id, forever: false })) : undefined}
          trashLabel={active?.trashed ? "Excluir para sempre" : "Mover para a lixeira"}
          onAttach={async (file) => {
            if (!active) return;
            const res = await mut.attach.mutateAsync({ noteId: active.id, file });
            setActive((prev) => (prev ? { ...prev, attachments: [...prev.attachments, res.attachment] } : prev));
          }}
        />
      ) : (
      <KeepEditorDialog
        note={active}
        open={!!active}
        onOpenChange={(v) => {
          if (!v) setActive(null);
        }}
        onSave={async (patch) => {
          if (!active) return;
          await mut.patch.mutateAsync({ id: active.id, patch });
        }}
        onColor={(color) => {
          if (!active) return;
          mut.patch.mutate({ id: active.id, patch: { color } });
          setActive((prev) => (prev ? { ...prev, color } : prev));
        }}
        onAttach={async (file) => {
          if (!active) return;
          const res = await mut.attach.mutateAsync({ noteId: active.id, file });
          setActive((prev) =>
            prev ? { ...prev, attachments: [...prev.attachments, res.attachment] } : prev,
          );
        }}
      />
      )}
      {tourScene ? (
        <div
          className="pointer-events-none fixed z-40 flex p-4 pb-40"
          style={{
            left: "var(--nav-rail-w, 76px)",
            top: 0,
            right: 0,
            bottom: 0,
          }}
        >
          <KeepsTourDemo scene={tourScene} />
        </div>
      ) : null}
    </Root>
  );
}
