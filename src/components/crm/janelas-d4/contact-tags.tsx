"use client";

/** Bloco "Tags" do contato na nova interface (Novo/Editar contato e edição rápida). */
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { IconPlus } from "@tabler/icons-react";
import { toast } from "sonner";

import { D4Input } from "@/components/crm/d4/d4-field";
import type { TagWithCountDto } from "@/features/directory-v2/api";
import { createTag } from "@/features/inbox-v2/api";

/**
 * Quais tags aparecem: as já gravadas no contato primeiro, depois as demais até o limite.
 * Uma tag marcada nunca fica de fora, mesmo passando do limite. A ordem só depende do que
 * está gravado, para a pílula não pular de lugar ao marcar ou desmarcar.
 */
export function visibleContactTags<T extends { id: string }>(available: T[], savedIds: string[], selectedIds: string[], limit = 40): T[] {
  const saved = new Set(savedIds);
  const selected = new Set(selectedIds);
  const ordered = [...available.filter((t) => saved.has(t.id)), ...available.filter((t) => !saved.has(t.id))];
  return ordered.filter((t, i) => i < limit || selected.has(t.id) || saved.has(t.id));
}

export function ContactTagsD4({ availableTags, selectedIds, savedIds = [], onChange, disabled }: {
  availableTags: TagWithCountDto[];
  selectedIds: string[];
  /** Tags que o contato já tem (vêm primeiro). */
  savedIds?: string[];
  onChange: (next: (prev: string[]) => string[]) => void;
  disabled?: boolean;
}) {
  const [newTag, setNewTag] = useState("");
  const [creating, setCreating] = useState(false);
  const qc = useQueryClient();
  const selected = new Set(selectedIds);
  const add = (id: string) => onChange((prev) => (prev.includes(id) ? prev : [...prev, id]));

  async function create() {
    const t = newTag.trim();
    if (!t || creating || disabled) return;
    const hit = availableTags.find((x) => x.name.toLowerCase() === t.toLowerCase());
    if (hit) {
      add(hit.id);
      setNewTag("");
      return;
    }
    setCreating(true);
    try {
      const created = await createTag({ name: t });
      await qc.invalidateQueries({ queryKey: ["v2-contact-tags"] });
      add(created.id);
      setNewTag("");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível criar a tag.");
    } finally {
      setCreating(false);
    }
  }

  return (
    <fieldset className="d4-cf-tags" disabled={disabled}>
      <legend className="d4-fld-label">Tags{selectedIds.length > 0 ? ` (${selectedIds.length})` : ""}</legend>
      <div className="d4-cf-chips">
        {availableTags.length === 0 ? <span className="d4-meta">Nenhuma tag ainda. Crie a primeira abaixo.</span> : null}
        {visibleContactTags(availableTags, savedIds, selectedIds).map((t) => (
          <button key={t.id} type="button" className="d4-chip" aria-pressed={selected.has(t.id)} onClick={() => onChange((prev) => (prev.includes(t.id) ? prev.filter((id) => id !== t.id) : [...prev, t.id]))}>
            <i className="d4-cf-dot" style={{ background: t.color ?? "var(--primary)" }} aria-hidden />
            <span>{t.name}</span>
          </button>
        ))}
      </div>
      <div className="d4-cf-newtag">
        <D4Input
          aria-label="Nova tag"
          value={newTag}
          onChange={(e) => setNewTag(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              void create();
            }
          }}
          placeholder="Nova tag"
          autoComplete="off"
        />
        <button type="button" className="d4-btn" disabled={!newTag.trim() || creating} onClick={() => void create()}>
          <IconPlus aria-hidden />
          <span>Adicionar</span>
        </button>
      </div>
    </fieldset>
  );
}
