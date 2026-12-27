"use client";

import * as React from "react";
import { IconPlus, IconSearch, IconTrash } from "@tabler/icons-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DropdownGlass, type DropdownOption } from "@/components/crm/dropdown-glass";
import { D4Field, D4Input, D4Section, D4Select } from "@/components/crm/d4";
import { D4O2Remove, D4O2Row } from "@/components/crm/d4/d4-config-o2";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";
import { useCan } from "@/hooks/use-my-permissions";

import {
  useContactsSearch,
  useProductStakeholders,
  useStakeholderMutations,
} from "./hooks";
import type { StakeholderChannel } from "./types";

const CHANNEL_OPTIONS: DropdownOption[] = [
  { value: "WHATSAPP", label: "WhatsApp" },
  { value: "EMAIL", label: "E-mail" },
];

export function StakeholdersSection({ productId }: { productId: string }) {
  const d4 = useUiD4Active();
  const { data: stakeholders = [] } = useProductStakeholders(productId);
  const { create, update, remove } = useStakeholderMutations(productId);
  const canManage = useCan("product:manage_stakeholders");

  const [search, setSearch] = React.useState("");
  const { data: contacts = [] } = useContactsSearch(search);
  const [picked, setPicked] = React.useState<{ id: string; name: string } | null>(null);
  const [role, setRole] = React.useState("");
  const [channel, setChannel] = React.useState<StakeholderChannel>("WHATSAPP");

  const handleAdd = async () => {
    if (!picked) {
      toast.error("Selecione um contato.");
      return;
    }
    if (!role.trim()) {
      toast.error(d4 ? "Informe o papel da pessoa." : "Informe o papel do stakeholder.");
      return;
    }
    try {
      await create.mutateAsync({
        contactId: picked.id,
        role: role.trim(),
        channelPreference: channel,
        notifyOnSend: false,
        notifyForFeedback: false,
      });
      setPicked(null);
      setSearch("");
      setRole("");
      toast.success(d4 ? "Pessoa adicionada." : "Stakeholder vinculado.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao vincular");
    }
  };

  if (d4) {
    const found = contacts.filter((c) => c.id !== picked?.id);
    return (
      <D4Section title="Pessoas envolvidas" summary={stakeholders.length ? String(stakeholders.length) : "Nenhuma"}>
        {stakeholders.length ? (
          <ul className="d4-o2-list">
            {stakeholders.map((s) => (
              <D4O2Row
                key={s.id}
                title={s.contact.name}
                meta={`${s.role} · ${s.contact.email ?? s.contact.phone ?? "sem contato"}`}
              >
                <label className="d4-o2-ck">
                  <input
                    type="checkbox"
                    checked={s.notifyOnSend}
                    disabled={!canManage}
                    aria-label={`Avisar ${s.contact.name} no envio`}
                    onChange={(e) => update.mutate({ sid: s.id, body: { notifyOnSend: e.target.checked } })}
                  />
                  Avisar no envio
                </label>
                <label className="d4-o2-ck">
                  <input
                    type="checkbox"
                    checked={s.notifyForFeedback}
                    disabled={!canManage}
                    aria-label={`Pedir retorno a ${s.contact.name}`}
                    onChange={(e) => update.mutate({ sid: s.id, body: { notifyForFeedback: e.target.checked } })}
                  />
                  Pedir retorno
                </label>
                {canManage ? <D4O2Remove label={`Remover ${s.contact.name}`} onClick={() => remove.mutate(s.id)} /> : null}
              </D4O2Row>
            ))}
          </ul>
        ) : (
          <p className="d4-fld-hint">Contatos que recebem aviso ou dão retorno sobre este produto.</p>
        )}
        {canManage ? (
          <>
            <div className="d4-o2-line">
              <D4Field label="Contato">
                <D4Select
                  title="Contato"
                  className="w-full"
                  placeholder="Buscar contato"
                  searchable
                  searchPlaceholder="Digite ao menos 2 letras"
                  emptyText="Digite ao menos 2 letras para buscar"
                  filter={false}
                  onQueryChange={setSearch}
                  options={[
                    ...(picked ? [{ value: picked.id, label: picked.name }] : []),
                    ...found.map((c) => ({ value: c.id, label: c.name, description: c.email ?? undefined })),
                  ]}
                  value={picked?.id ?? ""}
                  onValueChange={(id) => {
                    const c = contacts.find((x) => x.id === id);
                    if (c) setPicked({ id: c.id, name: c.name });
                  }}
                />
              </D4Field>
              <D4Field label="Papel">
                <D4Input value={role} onChange={(e) => setRole(e.target.value)} placeholder="Ex.: Gestor" />
              </D4Field>
              <D4Field label="Canal">
                <D4Select
                  title="Canal"
                  className="w-full"
                  options={[
                    { value: "WHATSAPP", label: "WhatsApp" },
                    { value: "EMAIL", label: "E-mail" },
                  ]}
                  value={channel}
                  onValueChange={(v) => setChannel(v as StakeholderChannel)}
                />
              </D4Field>
            </div>
            <div className="d4-o2-act">
              <button type="button" className="d4-btn" disabled={create.isPending} onClick={() => void handleAdd()}>
                <IconPlus aria-hidden />
                Adicionar pessoa
              </button>
            </div>
          </>
        ) : null}
      </D4Section>
    );
  }

  return (
    <div>
      {stakeholders.length === 0 ? (
        <p className="text-[11px] text-[var(--text-secondary)]">
          Nenhum stakeholder. Vincule contatos que devem ser notificados ou dar feedback.
        </p>
      ) : (
        <div className="space-y-2">
          {stakeholders.map((s) => (
            <div
              key={s.id}
              data-d4-part="pitem" className="flex flex-wrap items-center gap-3 rounded-[var(--radius-md)] border border-[var(--glass-border)] bg-[var(--glass-bg-subtle)] px-3 py-2"
            >
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-[var(--text-primary)]">
                  {s.contact.name}
                </p>
                <p className="truncate text-[11px] text-[var(--text-secondary)]">
                  {s.role} · {s.contact.email ?? s.contact.phone ?? "sem contato"}
                </p>
              </div>
              <label className="flex items-center gap-1 text-[11px] text-[var(--text-secondary)]">
                <input
                  type="checkbox"
                  checked={s.notifyOnSend}
                  disabled={!canManage}
                  onChange={(e) =>
                    update.mutate({ sid: s.id, body: { notifyOnSend: e.target.checked } })
                  }
                  className="size-3.5 rounded accent-[var(--brand-primary)]"
                />
                Notificar
              </label>
              <label className="flex items-center gap-1 text-[11px] text-[var(--text-secondary)]">
                <input
                  type="checkbox"
                  checked={s.notifyForFeedback}
                  disabled={!canManage}
                  onChange={(e) =>
                    update.mutate({ sid: s.id, body: { notifyForFeedback: e.target.checked } })
                  }
                  className="size-3.5 rounded accent-[var(--brand-primary)]"
                />
                Feedback
              </label>
              {canManage && (
                <Button
                  size="icon"
                  variant="ghost"
                  className="size-7"
                  onClick={() => remove.mutate(s.id)}
                >
                  <IconTrash size={14} className="text-[var(--color-danger)]" />
                </Button>
              )}
            </div>
          ))}
        </div>
      )}

      {canManage && (
        <div data-d4-part="pitem" className="mt-3 rounded-[var(--radius-md)] border border-[var(--glass-border)] bg-[var(--glass-bg-subtle)] p-3">
          <div className="grid gap-2 sm:grid-cols-12">
            <div className="relative sm:col-span-5">
              <Label className="text-[11px]">Contato</Label>
              <div className="relative mt-1">
                <IconSearch
                  size={14}
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--text-secondary)]"
                />
                <Input
                  value={picked ? picked.name : search}
                  onChange={(e) => {
                    setPicked(null);
                    setSearch(e.target.value);
                  }}
                  placeholder="Buscar contato…"
                  className="h-9 pl-8"
                />
              </div>
              {!picked && contacts.length > 0 && (
                <div className="absolute z-10 mt-1 max-h-44 w-full overflow-y-auto rounded-[var(--radius-md)] border border-[var(--glass-border)] bg-[var(--glass-bg-modal)] shadow-[var(--glass-shadow)]">
                  {contacts.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        setPicked({ id: c.id, name: c.name });
                        setSearch("");
                      }}
                      className="block w-full px-3 py-2 text-left text-sm text-[var(--text-primary)] hover:bg-[var(--glass-bg-subtle)]"
                    >
                      {c.name}
                      {c.email && (
                        <span className="ml-1 text-[11px] text-[var(--text-secondary)]">
                          {c.email}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div className="sm:col-span-3">
              <Label className="text-[11px]">Papel</Label>
              <Input
                value={role}
                onChange={(e) => setRole(e.target.value)}
                placeholder="ex.: Gestor"
                className="mt-1 h-9"
              />
            </div>
            <div className="sm:col-span-2">
              <Label className="text-[11px]">Canal</Label>
              <DropdownGlass
                options={CHANNEL_OPTIONS}
                value={channel}
                onValueChange={(v) => setChannel(v as StakeholderChannel)}
                triggerClassName="mt-1 h-9 w-full"
              />
            </div>
            <div className="flex items-end sm:col-span-2">
              <Button
                size="sm"
                variant="outline"
                className="w-full"
                disabled={create.isPending}
                onClick={handleAdd}
              >
                <IconPlus size={14} /> Add
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
