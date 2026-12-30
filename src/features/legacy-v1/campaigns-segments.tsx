"use client";

import { apiUrl } from "@/lib/api";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { IconLoader2 as Loader2, IconPlus as Plus, IconSearch as Search, IconTrash as Trash2, IconUsers as Users } from "@tabler/icons-react";
import { useEffect, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { pageHeaderDescriptionClass, pageHeaderTitleClass } from "@/components/ui/page-header";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { FormDialog } from "@/components/ui/form-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SelectNative } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { SegmentsD4, type SegmentD4, type SegmentFiltersD4 } from "./campaigns-segments-d4";

type Segment = {
  id: string;
  name: string;
  filters: Record<string, unknown>;
  createdAt: string;
};

type FilterState = {
  search?: string;
  lifecycleStage?: string;
  tagIds?: string[];
};

export default function SegmentsPage({
  hideHeader = false,
  hideToolbar = false,
  onRegisterOpenNew,
  variant,
}: {
  hideHeader?: boolean;
  hideToolbar?: boolean;
  onRegisterOpenNew?: (openNew: () => void) => void;
  /** Nova interface (D4): lista e editor do protótipo, com as mesmas chamadas. */
  variant?: "d4";
}) {
  const queryClient = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [segName, setSegName] = useState("");
  const [filters, setFilters] = useState<FilterState>({});
  const [previewCount, setPreviewCount] = useState<number | null>(null);

  const segmentsQuery = useQuery({
    queryKey: ["segments"],
    queryFn: async () => {
      const res = await fetch(apiUrl("/api/segments"));
      const data = await res.json();
      return (data.segments ?? []) as Segment[];
    },
  });

  const tagsQuery = useQuery({
    queryKey: ["tags"],
    queryFn: async () => {
      const res = await fetch(apiUrl("/api/tags"));
      const data = await res.json();
      return (data.tags ?? data ?? []) as { id: string; name: string; color: string }[];
    },
  });

  const saveMutation = useMutation({
    // D4 passa o rascunho do editor; a clássica usa o estado do dialog.
    mutationFn: async (input?: { id: string | null; name: string; filters: SegmentFiltersD4 }) => {
      const id = input ? input.id : editingId;
      const url = id ? `/api/segments/${id}` : "/api/segments";
      const method = id ? "PUT" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input ? { name: input.name, filters: input.filters } : { name: segName, filters }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.message ?? "Erro ao salvar segmento.");
      }
      if (!input) return null;
      const data = await res.json().catch(() => null);
      return (data?.segment ?? null) as SegmentD4 | null;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["segments"] });
      closeDialog();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(apiUrl(`/api/segments/${id}`), { method: "DELETE" });
      if (!res.ok) throw new Error("Erro ao excluir.");
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["segments"] }),
  });

  // Só D4: mesma chamada da clássica. 409 traz em `message` o motivo (com os nomes das campanhas) e a
  // janela mostra esse texto, aberta; 404 = já foi excluído: fecha, atualiza a lista e a tela avisa; outro
  // erro usa o aviso de sempre.
  async function deleteSegmentD4(id: string) {
    const res = await fetch(apiUrl(`/api/segments/${id}`), { method: "DELETE" });
    if (res.status === 409) {
      const data = (await res.json().catch(() => null)) as { message?: unknown } | null;
      const msg = typeof data?.message === "string" ? data.message.trim() : "";
      throw new Error(msg || "Erro ao excluir.");
    }
    if (!res.ok && res.status !== 404) throw new Error("Erro ao excluir.");
    await queryClient.invalidateQueries({ queryKey: ["segments"] });
    return res.status === 404 ? ("missing" as const) : undefined;
  }

  async function loadPreview() {
    try {
      const res = await fetch(apiUrl("/api/campaigns/preview"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ filters }),
      });
      const data = await res.json();
      setPreviewCount(data.count ?? 0);
    } catch {
      setPreviewCount(null);
    }
  }

  function openNew() {
    setEditingId(null);
    setSegName("");
    setFilters({});
    setPreviewCount(null);
    setDialogOpen(true);
  }

  useEffect(() => {
    onRegisterOpenNew?.(openNew);
  });

  function openEdit(seg: Segment) {
    setEditingId(seg.id);
    setSegName(seg.name);
    setFilters((seg.filters ?? {}) as FilterState);
    setPreviewCount(null);
    setDialogOpen(true);
  }

  function closeDialog() {
    setDialogOpen(false);
    setEditingId(null);
    setSegName("");
    setFilters({});
    setPreviewCount(null);
  }

  if (variant === "d4") {
    return (
      <SegmentsD4
        segments={(segmentsQuery.data ?? []) as SegmentD4[]}
        loading={segmentsQuery.isLoading}
        error={segmentsQuery.isLoadingError}
        onRetry={() => void segmentsQuery.refetch()}
        tags={tagsQuery.data ?? []}
        saving={saveMutation.isPending}
        onSave={(input) => saveMutation.mutateAsync(input)}
        onDelete={deleteSegmentD4}
      />
    );
  }

  return (
    <div className="space-y-6">
      {!hideHeader ? (
        <div className="flex items-center gap-3">
          <div className="flex-1">
            <h1 className={pageHeaderTitleClass}>Segmentos</h1>
            <p className={pageHeaderDescriptionClass}>
              Crie e gerencie filtros salvos para usar nas campanhas.
            </p>
          </div>
          <Button onClick={openNew} className="gap-2">
            <Plus className="size-4" />
            Novo segmento
          </Button>
        </div>
      ) : hideToolbar ? null : (
        <div className="flex justify-end">
          <Button onClick={openNew} className="gap-2">
            <Plus className="size-4" />
            Novo segmento
          </Button>
        </div>
      )}

      {segmentsQuery.isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-24 w-full rounded-xl" />
          ))}
        </div>
      ) : (segmentsQuery.data ?? []).length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-4 py-16">
            <Users className="size-12 text-muted-foreground/40" />
            <div className="text-center">
              <CardTitle className="text-lg">Nenhum segmento</CardTitle>
              <CardDescription className="mt-1">
                Crie segmentos para organizar seus contatos e usar em campanhas.
              </CardDescription>
            </div>
            <Button onClick={openNew} className="gap-2">
              <Plus className="size-4" />
              Novo segmento
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {(segmentsQuery.data ?? []).map((seg) => {
            const f = seg.filters as FilterState;
            const filterParts: string[] = [];
            if (f.lifecycleStage) filterParts.push(f.lifecycleStage);
            if (f.tagIds?.length) filterParts.push(`${f.tagIds.length} tag(s)`);
            if (f.search) filterParts.push(`"${f.search}"`);

            return (
              <Card
                key={seg.id}
                className="cursor-pointer transition-all hover:shadow-md hover:ring-1 hover:ring-primary/20"
                onClick={() => openEdit(seg)}
              >
                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between">
                    <CardTitle className="text-base">{seg.name}</CardTitle>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="size-8 p-0 text-muted-foreground hover:text-destructive"
                      onClick={(e) => {
                        e.stopPropagation();
                        deleteMutation.mutate(seg.id);
                      }}
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                </CardHeader>
                <CardContent>
                  <p className="text-xs text-muted-foreground">
                    {filterParts.length > 0 ? filterParts.join(" · ") : "Sem filtros"}
                  </p>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <FormDialog
        open={dialogOpen}
        onOpenChange={(v) => !v && closeDialog()}
        busy={saveMutation.isPending}
        title={editingId ? "Editar segmento" : "Novo segmento"}
        description="Configure os filtros para agrupar contatos."
        footer={
          <>
            <Button variant="ghost" onClick={closeDialog}>Cancelar</Button>
            <Button onClick={() => saveMutation.mutate(undefined)} disabled={saveMutation.isPending || !segName.trim()}>
              {saveMutation.isPending ? <Loader2 className="size-4 animate-spin" /> : null}
              {editingId ? "Salvar" : "Criar"}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
            <div className="space-y-2">
              <Label>Nome</Label>
              <Input
                placeholder="Ex.: Clientes VIP"
                value={segName}
                onChange={(e) => setSegName(e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label>Busca por nome/telefone</Label>
              <Input
                placeholder="Opcional..."
                value={filters.search ?? ""}
                onChange={(e) => setFilters({ ...filters, search: e.target.value || undefined })}
              />
            </div>

            <div className="space-y-2">
              <Label>Estágio de vida</Label>
              <SelectNative
                className="h-10 w-full rounded-md text-sm"
                value={filters.lifecycleStage ?? ""}
                onChange={(e) =>
                  setFilters({ ...filters, lifecycleStage: e.target.value || undefined })
                }
              >
                <option value="">Todos</option>
                <option value="SUBSCRIBER">Subscriber</option>
                <option value="LEAD">Lead</option>
                <option value="MQL">MQL</option>
                <option value="SQL">SQL</option>
                <option value="OPPORTUNITY">Opportunity</option>
                <option value="CUSTOMER">Customer</option>
                <option value="EVANGELIST">Evangelist</option>
              </SelectNative>
            </div>

            <div className="space-y-2">
              <Label>Tags</Label>
              <div className="flex flex-wrap gap-2">
                {(tagsQuery.data ?? []).map((tag) => {
                  const selected = filters.tagIds?.includes(tag.id);
                  return (
                    <button
                      key={tag.id}
                      type="button"
                      onClick={() => {
                        const current = filters.tagIds ?? [];
                        setFilters({
                          ...filters,
                          tagIds: selected
                            ? current.filter((id) => id !== tag.id)
                            : [...current, tag.id],
                        });
                      }}
                      className={cn(
                        "rounded-full border px-3 py-1 text-xs transition-colors",
                        selected
                          ? "border-primary bg-primary/10 text-primary"
                          : "border-border hover:border-primary/30",
                      )}
                    >
                      {tag.name}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center gap-3">
              <Button variant="outline" size="sm" onClick={loadPreview} className="gap-2">
                <Search className="size-3.5" />
                Preview
              </Button>
              {previewCount !== null ? (
                <Badge variant="secondary">{previewCount} contatos</Badge>
              ) : null}
            </div>
          </div>

      </FormDialog>
    </div>
  );
}

