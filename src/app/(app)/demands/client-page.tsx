"use client";

import * as React from "react";
import { useSession } from "next-auth/react";
import { IconChevronDown, IconColumns, IconLayoutKanban, IconPlus, IconTrash } from "@tabler/icons-react";
import { FolderKanban } from "lucide-react";
import { toast } from "sonner";

import { isDeniedError } from "@/lib/load-error";
import { AppLoading } from "@/components/crm/app-loading";
import { DropdownGlass } from "@/components/crm/dropdown-glass";
import { NavRailSpacer } from "@/components/crm/nav-rail-spacer";
import { PageHeader } from "@/components/crm/page-header";
import { PageActionsMenu, PageSegmentedControl } from "@/components/crm/page-toolbar";
import { ClientOnly } from "@/components/util/client-only";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { FormDialog } from "@/components/ui/form-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SelectNative } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useCan } from "@/hooks/use-my-permissions";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";
import { DemandKanban } from "@/features/demands/board-kanban";
import { DemandItemDrawer } from "@/features/demands/item-drawer";
import { DemandSearchFilterBar } from "@/features/demands/search-filter-bar";
import {
  kindOptions,
  priorityOptions,
  useDemandBoard,
  useDemandBoards,
  useDemandMutations,
} from "@/features/demands/hooks";
import { KIND_LABEL, type DemandItem, type DemandItemDetail, type DemandItemKind, type DemandPriority } from "@/features/demands/types";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import { DemandsD4, demandRef } from "./demands-d4";
import { NewDemandDialogD4 } from "./new-demand-dialog-d4";

export default function DemandsClientPage({
  navRail,
}: {
  navRail?: React.ReactNode;
} = {}) {
  const { status, data: session } = useSession();
  const canCreate = useCan("demand:create");
  const d4 = useUiD4Active();
  const canMove = useCan("demand:move");
  const canManage = useCan("demand:manage_board");
  const canVote = useCan("demand:vote");
  const canEdit = useCan("demand:edit");
  const { confirm, dialog: confirmDialog } = useConfirm();

  const boardsQuery = useDemandBoards(status !== "unauthenticated");
  const boards = boardsQuery.data?.boards ?? [];
  const [boardId, setBoardId] = React.useState<string | null>(null);
  const activeId = boardId ?? boards[0]?.id ?? null;
  const boardQuery = useDemandBoard(activeId);
  const board = boardQuery.data;

  const [view, setView] = React.useState<"kanban" | "list">("kanban");
  const [search, setSearch] = React.useState("");
  const [kindFilter, setKindFilter] = React.useState<string>("ALL");
  const [priorityFilter, setPriorityFilter] = React.useState<string>("ALL");
  const [openItemId, setOpenItemId] = React.useState<string | null>(null);
  const [createOpen, setCreateOpen] = React.useState(false);
  const [createStageId, setCreateStageId] = React.useState<string | undefined>();
  const [boardOpen, setBoardOpen] = React.useState(false);
  const [stageOpen, setStageOpen] = React.useState(false);
  const [mine, setMine] = React.useState(false);
  const [refreshing, setRefreshing] = React.useState(false);

  const { createItem, createBoard, addStage, moveItem, vote, deleteBoard, deleteItem, patchItem } =
    useDemandMutations();

  const filteredBoard = React.useMemo(() => {
    if (!board) return null;
    const q = search.trim().toLowerCase();
    const filterItem = (it: DemandItem) => {
      if (kindFilter !== "ALL" && it.kind !== kindFilter) return false;
      if (priorityFilter !== "ALL" && it.priority !== priorityFilter) return false;
      if (mine && it.assigneeId !== session?.user?.id) return false;
      if (!q) return true;
      return (
        it.title.toLowerCase().includes(q) ||
        `#${it.number}`.includes(q) ||
        (d4 && demandRef(it.number).toLowerCase().includes(q)) ||
        (it.assignee?.name ?? "").toLowerCase().includes(q)
      );
    };
    return {
      ...board,
      stages: board.stages.map((s) => ({ ...s, items: s.items.filter(filterItem) })),
    };
  }, [board, search, kindFilter, priorityFilter, mine, session?.user?.id, d4]);

  const allItems = filteredBoard?.stages.flatMap((s) =>
    s.items.map((it) => ({ ...it, stageName: s.name })),
  ) ?? [];

  async function handleDeleteBoard() {
    if (!activeId || !board) return;
    const ok = await confirm({
      title: `Excluir board “${board.name}”?`,
      description:
        "Todas as solicitações e fases deste board serão removidas. Esta ação não pode ser desfeita.",
      confirmLabel: "Excluir board",
      pendingLabel: "Excluindo…",
      destructive: true,
      action: async () => {
        try {
          await deleteBoard.mutateAsync(activeId);
        } catch (err) {
          toast.error(err instanceof Error ? err.message : "Não foi possível excluir o board.");
          throw err;
        }
      },
    });
    if (!ok) return;
    const remaining = boards.filter((b) => b.id !== activeId);
    setBoardId(remaining[0]?.id ?? null);
    toast.success("Board excluído.");
  }

  /** Protótipo (d4-m3.js): conta os comentários quando a gaveta já trouxe o detalhe; da lista, não se sabe quantos são. */
  function commentsLine(item: DemandItem | DemandItemDetail): string {
    if (!("comments" in item)) return "Os comentários e o histórico deixam de existir.";
    const n = item.comments.length;
    if (n === 0) return "O histórico deixa de existir.";
    return `${n} ${n === 1 ? "comentário" : "comentários"} e o histórico deixam de existir.`;
  }

  async function handleDeleteItem(item: DemandItem) {
    const ok = await confirm({
      ...(d4
        ? {
            title: "Excluir demanda?",
            description: (
              <>
                Você está prestes a excluir <strong>{`${demandRef(item.number)} · ${item.title}`}</strong>.
              </>
            ),
            consequences: [
              `${item.votesCount} ${item.votesCount === 1 ? "voto da equipe é apagado" : "votos da equipe são apagados"}.`,
              commentsLine(item),
              "Não dá para desfazer.",
            ],
            confirmLabel: "Excluir demanda",
          }
        : {
            title: `Excluir #${item.number}?`,
            description: `A solicitação “${item.title}” será removida. Esta ação não pode ser desfeita.`,
            confirmLabel: "Excluir",
          }),
      pendingLabel: "Excluindo…",
      destructive: true,
      action: async () => {
        try {
          await deleteItem.mutateAsync({ id: item.id, boardId: item.boardId });
        } catch (err) {
          toast.error(err instanceof Error ? err.message : "Não foi possível excluir a solicitação.");
          throw err;
        }
      },
    });
    if (!ok) return;
    if (openItemId === item.id) setOpenItemId(null);
    toast.success(d4 ? `Demanda ${demandRef(item.number)} excluída.` : "Solicitação excluída.");
  }

  const headerMenuItems = [
    canCreate
      ? {
          icon: <IconPlus size={14} stroke={2.6} />,
          label: "Nova Solicitação",
          onClick: () => {
            setCreateStageId(undefined);
            setCreateOpen(true);
          },
          primary: true as const,
        }
      : null,
    canManage
      ? {
          icon: <IconColumns size={13} />,
          label: "Nova Fase",
          onClick: () => setStageOpen(true),
          primary: false as const,
          divider: canCreate,
        }
      : null,
    canManage
      ? {
          icon: <IconLayoutKanban size={13} />,
          label: "Novo Board",
          onClick: () => setBoardOpen(true),
          primary: false as const,
        }
      : null,
    canManage && activeId
      ? {
          icon: <IconTrash size={13} />,
          label: "Excluir board",
          onClick: () => void handleDeleteBoard(),
          primary: false as const,
          divider: true,
        }
      : null,
  ].filter((x): x is NonNullable<typeof x> => x !== null);

  const booting =
    (status === "loading" ||
      boardsQuery.isPending ||
      (!!activeId && boardQuery.isPending)) &&
    !filteredBoard;
  const loadError =
    boardsQuery.error ?? boardQuery.error;
  const loadErrorMessage =
    loadError instanceof Error
      ? loadError.message
      : "Não foi possível carregar os boards.";

  const boardDialog = (
    <FormDialog
      open={boardOpen}
      onOpenChange={setBoardOpen}
      title="Novo Board"
      footer={
        <Button
          form="new-board-form"
          type="submit"
          disabled={createBoard.isPending}
        >
          Criar
        </Button>
      }
    >
      <form
        id="new-board-form"
        className="grid gap-3"
        onSubmit={async (e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          const name = String(fd.get("name") ?? "").trim();
          if (!name) return;
          try {
            const b = await createBoard.mutateAsync({
              name,
              description: String(fd.get("description") ?? "").trim() || undefined,
            });
            setBoardOpen(false);
            setBoardId(b.id);
          } catch (err) {
            toast.error(err instanceof Error ? err.message : "Erro ao criar board.");
          }
        }}
      >
        <div className="grid gap-1">
          <Label htmlFor="board-name">Nome</Label>
          <Input id="board-name" name="name" required placeholder="Ex.: Financeiro" />
        </div>
        <div className="grid gap-1">
          <Label htmlFor="board-desc">Descrição</Label>
          <Textarea id="board-desc" name="description" rows={2} />
        </div>
      </form>
    </FormDialog>
  );

  const stageDialog = (
    <FormDialog
      open={stageOpen}
      onOpenChange={setStageOpen}
      title="Nova Fase"
      footer={
        <Button form="new-stage-form" type="submit" disabled={addStage.isPending}>
          Adicionar
        </Button>
      }
    >
      <form
        id="new-stage-form"
        className="grid gap-3"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!activeId) return;
          const fd = new FormData(e.currentTarget);
          const name = String(fd.get("name") ?? "").trim();
          if (!name) return;
          try {
            await addStage.mutateAsync({ boardId: activeId, name });
            setStageOpen(false);
          } catch (err) {
            toast.error(err instanceof Error ? err.message : "Erro ao criar fase.");
          }
        }}
      >
        <div className="grid gap-1">
          <Label htmlFor="stage-name">Nome da fase</Label>
          <Input id="stage-name" name="name" required placeholder="Ex.: Bloqueado" />
        </div>
      </form>
    </FormDialog>
  );

  const meId = session?.user?.id ?? null;
  const allBoardItems = board?.stages.flatMap((st) => st.items) ?? [];

  if (d4) {
    return (
      <>
        <DemandsD4
          board={filteredBoard}
          openCount={board?.stages.filter((st) => !st.isTerminal).reduce((n, st) => n + st.items.length, 0) ?? 0}
          totalCount={allBoardItems.length}
          kindsInBoard={[...new Set(allBoardItems.map((it) => it.kind))]}
          boards={boards.map((b) => ({ id: b.id, name: b.name, itemCount: b.itemCount }))}
          activeBoardId={activeId}
          onBoardChange={setBoardId}
          loading={booting}
          denied={!filteredBoard && isDeniedError(loadError)}
          error={!filteredBoard && loadError ? loadErrorMessage : null}
          onRetry={() => {
            void boardsQuery.refetch();
            void boardQuery.refetch();
          }}
          refreshFailed={Boolean(filteredBoard) && (boardsQuery.isError || boardQuery.isError)}
          dataTime={boardQuery.dataUpdatedAt ? format(boardQuery.dataUpdatedAt, "HH:mm") : null}
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            void Promise.all([boardsQuery.refetch(), boardQuery.refetch()]).finally(() => setRefreshing(false));
          }}
          search={search}
          onSearch={setSearch}
          kind={kindFilter}
          onKindChange={setKindFilter}
          priority={priorityFilter}
          onPriorityChange={setPriorityFilter}
          mine={mine}
          onMineChange={setMine}
          meId={meId}
          onClearFilters={() => {
            setSearch("");
            setKindFilter("ALL");
            setPriorityFilter("ALL");
            setMine(false);
          }}
          view={view}
          onViewChange={setView}
          can={{ create: canCreate, move: canMove, vote: canVote, edit: canEdit, manage: canManage }}
          onOpenItem={setOpenItemId}
          onVote={(id) => {
            if (!canVote || !filteredBoard) return;
            vote.mutate({ id, boardId: filteredBoard.id });
          }}
          onMove={async (id, stageId, beforeId, afterId) => {
            if (!activeId) return;
            try {
              await moveItem.mutateAsync({ id, boardId: activeId, stageId, beforeId, afterId });
            } catch (err) {
              toast.error(err instanceof Error ? err.message : "Não foi possível mover a demanda.");
              throw err;
            }
          }}
          onNew={(stageId) => {
            setCreateStageId(stageId);
            setCreateOpen(true);
          }}
          onDelete={(item) => void handleDeleteItem(item)}
          onAssign={(item, assigneeId) =>
            patchItem.mutate(
              { id: item.id, boardId: item.boardId, patch: { assigneeId } },
              {
                onSuccess: () => toast.success(assigneeId ? `Você assumiu ${demandRef(item.number)}.` : `Você saiu de ${demandRef(item.number)}.`),
                onError: (err) => toast.error(err.message),
              },
            )
          }
          onNewStage={() => setStageOpen(true)}
          onNewBoard={() => setBoardOpen(true)}
          onDeleteBoard={() => void handleDeleteBoard()}
        />
        <DemandItemDrawer
          itemId={openItemId}
          boardId={activeId ?? ""}
          canDelete={canEdit}
          onClose={() => setOpenItemId(null)}
          onDelete={(item) => void handleDeleteItem(item)}
          stages={canMove ? (board?.stages ?? []).map((st) => ({ id: st.id, name: st.name })) : undefined}
          onMove={
            canMove
              ? (item, stageId) => {
                  const target = board?.stages.find((st) => st.id === stageId);
                  const last = target?.items[target.items.length - 1]?.id ?? null;
                  moveItem.mutate(
                    { id: item.id, boardId: item.boardId, stageId, beforeId: null, afterId: last },
                    { onError: (err) => toast.error(err.message) },
                  );
                }
              : undefined
          }
        />
        <CreateItemDialog
          open={createOpen}
          onOpenChange={setCreateOpen}
          boardId={activeId}
          stageId={createStageId}
          stages={board?.stages ?? []}
          defaultKind={board?.kind === "BUGS" ? "BUG" : "REQUEST"}
          pending={createItem.isPending}
          onSubmit={async (input) => {
            try {
              const item = await createItem.mutateAsync(input);
              setCreateOpen(false);
              setOpenItemId(item.id);
            } catch (err) {
              toast.error(err instanceof Error ? err.message : "Erro ao criar.");
            }
          }}
        />
        {boardDialog}
        {stageDialog}
        {confirmDialog}
      </>
    );
  }
  return (
    <div
      className="v2-screen grid grid-cols-[var(--nav-rail-w,72px)_1fr] gap-4 overflow-hidden p-4"
      style={{ gridTemplateRows: "1fr" }}
    >
      {navRail ?? <NavRailSpacer />}
      {booting ? (
        <AppLoading variant="inline" className="min-h-0 flex-1" />
      ) : boardsQuery.isError || boardQuery.isError ? (
        <AppLoading
          variant="inline"
          className="min-h-0 flex-1"
          error={loadErrorMessage}
          onRetry={() => {
            void boardsQuery.refetch();
            void boardQuery.refetch();
          }}
        />
      ) : (
      <main className="flex min-h-0 min-w-0 flex-col gap-3 overflow-hidden">
          <PageHeader
            icon={<FolderKanban size={20} />}
            title="Demandas"
            titleAccessory={
              boards.length > 0 ? (
                <ClientOnly
                  fallback={
                    <div
                      aria-hidden
                      className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--glass-border)] bg-[var(--glass-bg-overlay)]"
                    />
                  }
                >
                  <DropdownGlass
                    options={boards.map((b) => ({
                      value: b.id,
                      label: `${b.name} (${b.itemCount})`,
                    }))}
                    value={activeId ?? undefined}
                    onValueChange={setBoardId}
                    menuLabel="Trocar de board"
                    align="start"
                    matchTriggerWidth={false}
                    className="min-w-[220px]"
                    trigger={
                      <button
                        type="button"
                        aria-label={
                          board
                            ? `Board: ${board.name}`
                            : "Selecionar board"
                        }
                        className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--glass-border)] bg-[var(--glass-bg-overlay)] text-[var(--text-muted)] shadow-[var(--glass-shadow-sm)] transition-colors hover:border-[var(--brand-primary)] hover:bg-[var(--color-primary-soft)] hover:text-[var(--brand-primary)] data-[state=open]:border-[var(--brand-primary)] data-[state=open]:bg-[var(--brand-primary)] data-[state=open]:text-white"
                      >
                        <IconChevronDown size={16} stroke={2.4} />
                      </button>
                    }
                  />
                </ClientOnly>
              ) : null
            }
            center={
              <DemandSearchFilterBar
                search={search}
                onSearch={setSearch}
                kind={kindFilter}
                onKindChange={setKindFilter}
                priority={priorityFilter}
                onPriorityChange={setPriorityFilter}
              />
            }
            actions={
              <div className="flex items-center gap-2">
                <PageSegmentedControl
                  aria-label="Visualização"
                  size="compact"
                  value={view}
                  onChange={(v) => setView(v as "kanban" | "list")}
                  items={[
                    { value: "kanban", label: "Kanban" },
                    { value: "list", label: "Lista" },
                  ]}
                />
                {headerMenuItems.length > 0 && (
                  <PageActionsMenu aria-label="Ações" items={headerMenuItems} />
                )}
              </div>
            }
            d4Slots={{
              className: "d4-ph-tight",
              accessory:
                boards.length > 0 ? (
                  <ClientOnly fallback={null}>
                    <DropdownGlass
                      options={boards.map((b) => ({
                        value: b.id,
                        label: `${b.name} (${b.itemCount})`,
                      }))}
                      value={activeId ?? undefined}
                      onValueChange={setBoardId}
                      menuLabel="Trocar de board"
                      align="start"
                      matchTriggerWidth={false}
                      className="min-w-[220px]"
                      trigger={
                        <button
                          type="button"
                          aria-label={board ? `Board: ${board.name}` : "Selecionar board"}
                          className="d4-btn"
                        >
                          <span className="truncate">{board?.name ?? "Board"}</span>
                          <IconChevronDown size={16} stroke={2.4} aria-hidden />
                        </button>
                      }
                    />
                  </ClientOnly>
                ) : null,
              modes: (
                <PageSegmentedControl
                  aria-label="Visualização"
                  size="compact"
                  value={view}
                  onChange={(v) => setView(v as "kanban" | "list")}
                  items={[
                    { value: "kanban", label: "Kanban" },
                    { value: "list", label: "Lista" },
                  ]}
                />
              ),
              menu:
                headerMenuItems.length > 0 ? <PageActionsMenu aria-label="Ações" items={headerMenuItems} /> : undefined,
            }}
          />
          <div data-d4-part={d4 ? "sbody" : undefined} className="contents">

          <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
            {!filteredBoard ? (
              <p className="text-[13px] text-[var(--text-muted)]">Nenhum board disponível.</p>
            ) : view === "kanban" ? (
              <div className="flex min-h-0 flex-1 flex-col">
              <DemandKanban
                board={filteredBoard}
                canMove={canMove}
                onOpenItem={setOpenItemId}
                onVote={(id) => {
                  if (!canVote) return;
                  vote.mutate({ id, boardId: filteredBoard.id });
                }}
                onMove={(id, stageId, beforeId, afterId) => {
                  moveItem.mutate(
                    { id, boardId: filteredBoard.id, stageId, beforeId, afterId },
                    { onError: (err) => toast.error(err.message) },
                  );
                }}
                onAddInStage={(stageId) => {
                  setCreateStageId(stageId);
                  setCreateOpen(true);
                }}
              />
              </div>
            ) : (
              <div className="overflow-auto rounded-2xl border border-[var(--glass-border)]">
                <table className="w-full text-left text-[13px]">
                  <thead className="bg-[var(--glass-bg-subtle)] text-[12px] text-[var(--text-muted)]">
                    <tr>
                      <th className="px-3 py-2 font-semibold">#</th>
                      <th className="px-3 py-2 font-semibold">Título</th>
                      <th className="px-3 py-2 font-semibold">Tipo</th>
                      <th className="px-3 py-2 font-semibold">Fase</th>
                      <th className="px-3 py-2 font-semibold">Votos</th>
                      <th className="px-3 py-2 font-semibold">Responsável</th>
                      {canEdit ? <th className="px-3 py-2 text-right font-semibold">Ações</th> : null}
                    </tr>
                  </thead>
                  <tbody>
                    {allItems.map((it) => (
                      <tr
                        key={it.id}
                        className="cursor-pointer border-t border-[var(--glass-border)] hover:bg-[var(--color-primary-soft)]"
                        onClick={() => setOpenItemId(it.id)}
                      >
                        <td className="px-3 py-2 tabular-nums text-[var(--text-muted)]">
                          {it.number}
                        </td>
                        <td className="px-3 py-2 font-medium">{it.title}</td>
                        <td className="px-3 py-2">
                          <Badge variant="secondary">{KIND_LABEL[it.kind]}</Badge>
                        </td>
                        <td className="px-3 py-2">{it.stageName}</td>
                        <td className="px-3 py-2 tabular-nums">{it.votesCount}</td>
                        <td className="px-3 py-2">{it.assignee?.name ?? "—"}</td>
                        {canEdit ? (
                          <td className="px-3 py-2 text-right">
                            <button
                              type="button"
                              aria-label={`Excluir #${it.number}`}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-md)] text-[var(--text-muted)] transition-colors hover:bg-[color-mix(in_srgb,var(--color-danger)_12%,transparent)] hover:text-[var(--color-danger)]"
                              onClick={(e) => {
                                e.stopPropagation();
                                void handleDeleteItem(it);
                              }}
                            >
                              <IconTrash size={15} />
                            </button>
                          </td>
                        ) : null}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

      <DemandItemDrawer
        itemId={openItemId}
        boardId={activeId ?? ""}
        canDelete={canEdit}
        onClose={() => setOpenItemId(null)}
        onDelete={(item) => void handleDeleteItem(item)}
      />

      <CreateItemDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        boardId={activeId}
        stageId={createStageId}
        stages={board?.stages ?? []}
        defaultKind={board?.kind === "BUGS" ? "BUG" : "REQUEST"}
        pending={createItem.isPending}
        onSubmit={async (input) => {
          try {
            const item = await createItem.mutateAsync(input);
            setCreateOpen(false);
            setOpenItemId(item.id);
          } catch (err) {
            toast.error(err instanceof Error ? err.message : "Erro ao criar.");
          }
        }}
      />

      {boardDialog}
      {stageDialog}
      {confirmDialog}
          </div>
      </main>
      )}
    </div>
  );
}

export function CreateItemDialog({
  open,
  onOpenChange,
  boardId,
  stageId,
  stages,
  defaultKind,
  pending,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  boardId: string | null;
  stageId?: string;
  stages: { id: string; name: string }[];
  defaultKind: DemandItemKind;
  pending: boolean;
  onSubmit: (input: {
    boardId: string;
    title: string;
    description?: string;
    kind: DemandItemKind;
    priority: DemandPriority;
    stageId?: string;
    assigneeId?: string | null;
  }) => Promise<void>;
}) {
  const d4 = useUiD4Active();
  if (d4) {
    return (
      <NewDemandDialogD4
        open={open}
        onOpenChange={onOpenChange}
        boardId={boardId}
        stageId={stageId}
        stages={stages}
        defaultKind={defaultKind}
        pending={pending}
        onSubmit={onSubmit}
      />
    );
  }
  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Nova Solicitação"
      footer={
        <Button form="new-demand-form" type="submit" disabled={pending || !boardId}>
          Criar demanda
        </Button>
      }
    >
      <form
        id="new-demand-form"
        key={`${String(open)}-${stageId ?? ""}-${defaultKind}`}
        className="grid gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (!boardId) return;
          const fd = new FormData(e.currentTarget);
          void onSubmit({
            boardId,
            title: String(fd.get("title") ?? "").trim(),
            description: String(fd.get("description") ?? "").trim() || undefined,
            kind: (String(fd.get("kind") || defaultKind) as DemandItemKind),
            priority: (String(fd.get("priority") || "NONE") as DemandPriority),
            stageId: String(fd.get("stageId") || stageId || "") || undefined,
          });
        }}
      >
        <div className="grid gap-1">
          <Label htmlFor="d-title">Título</Label>
          <Input id="d-title" name="title" required placeholder="O que precisa ser feito?" />
        </div>
        <div className="grid gap-1">
          <Label htmlFor="d-desc">Descrição</Label>
          <Textarea id="d-desc" name="description" rows={4} placeholder="Contexto, impacto, como reproduzir…" />
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="grid gap-1">
            <Label>Tipo</Label>
            <SelectNative name="kind" defaultValue={defaultKind}>
              {kindOptions().map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </SelectNative>
          </div>
          <div className="grid gap-1">
            <Label>Prioridade</Label>
            <SelectNative name="priority" defaultValue="NONE">
              {priorityOptions().map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </SelectNative>
          </div>
          <div className="grid gap-1">
            <Label>Fase</Label>
            <SelectNative name="stageId" defaultValue={stageId ?? stages[0]?.id ?? ""}>
              {stages.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </SelectNative>
          </div>
        </div>
      </form>
    </FormDialog>
  );
}
