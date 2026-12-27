"use client";

import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { refreshInboxLists } from "@/features/inbox-v2/hooks/inbox-list-refresh";
import { Pencil } from "lucide-react";
import { toast } from "sonner";

import { ButtonGlass } from "@/components/crm/button-glass";
import { CompanyPicker } from "@/components/crm/company-picker";
import { D4_NO_PERSON, D4PersonSelect } from "@/components/crm/d4/d4-person-select";
import { D4Select } from "@/components/crm/d4/d4-select";
import { ContactTagsD4 } from "@/components/crm/janelas-d4/contact-tags";
import { D4Pend } from "@/components/crm/janelas-d4/pend";
import { D4Field, D4Input } from "@/components/crm/d4/d4-field";
import { D4FootButtons } from "@/components/crm/janelas-d4/foot";
import { InputGlass } from "@/components/crm/input-glass";
import { TooltipGlass } from "@/components/crm/tooltip-glass";
import {
  FormDialog,
  FormDialogIcon,
  formControlClass,
  formDialogCancelClass,
  formDialogPrimaryClass,
  formLabelClass,
} from "@/components/ui/form-dialog";
import { addContactTag, removeContactTag, updateContact, type ContactWriteBody } from "@/features/directory-v2/api";
import { useContact, useContactTags } from "@/features/directory-v2/hooks";
import { useTeamUsers } from "@/features/inbox-v2/hooks";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";

export interface ContactEditInitial {
  name: string;
  email?: string | null;
  phone?: string | null;
}

interface ContactEditDialogProps {
  contactId: string;
  initial: ContactEditInitial;
  /** Trigger custom. Default: botão lápis glass. */
  trigger?: React.ReactNode;
  /** Chamado após salvar com sucesso (para invalidações extras do caller). */
  onSaved?: () => void;
  /** Se informado, o dialog fica controlado (sem trigger). */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

/**
 * Diálogo reutilizável de edição rápida de contato (nome/e-mail/telefone).
 * Usado em: ContactAside (inbox), DealDetailPanel (pipeline) e onde mais
 * for preciso editar o contato sem sair do fluxo.
 */
export function ContactEditDialog({
  contactId,
  initial,
  trigger,
  onSaved,
  open: openProp,
  onOpenChange,
}: ContactEditDialogProps) {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
  const controlled = openProp !== undefined;
  const open = controlled ? openProp : uncontrolledOpen;
  const setOpen = (next: boolean) => {
    if (!controlled) setUncontrolledOpen(next);
    onOpenChange?.(next);
  };
  const [name, setName] = useState(initial.name);
  const [email, setEmail] = useState(initial.email ?? "");
  const [phone, setPhone] = useState(initial.phone ?? "");
  const qc = useQueryClient();
  const d4 = useUiD4Active();
  // Nova interface: Empresa e Responsável, que o `PUT` do contato já aceita.
  // `undefined` = a pessoa não mexeu (vale o que veio do contato e nada é enviado).
  const { data: detail } = useContact(open && d4 ? contactId : null);
  const { data: teamUsers = [] } = useTeamUsers(open && d4);
  const [companyPick, setCompanyPick] = useState<{ id: string | null; name: string | null }>();
  const [ownerPick, setOwnerPick] = useState<string | null>();
  const companyId = companyPick ? companyPick.id : (detail?.company?.id ?? null);
  const companyName = companyPick ? companyPick.name : (detail?.company?.name ?? null);
  const ownerId = ownerPick !== undefined ? ownerPick : (detail?.assignedTo?.id ?? null);
  const companyChanged = d4 && companyPick !== undefined && companyPick.id !== (detail?.company?.id ?? null);
  const ownerChanged = d4 && ownerPick !== undefined && ownerPick !== (detail?.assignedTo?.id ?? null);
  // Tags usam as rotas próprias (`/api/contacts/:id/tags`), como a tela Contatos.
  const { data: availableTags = [] } = useContactTags(open && d4);
  const [tagPick, setTagPick] = useState<string[]>();
  const currentTagIds = (detail?.tags ?? []).flatMap((t) => (t.tag ? [t.tag.id] : []));
  const tagIds = tagPick ?? currentTagIds;
  const tagsChanged = d4 && tagPick !== undefined && [...tagPick].sort().join() !== [...currentTagIds].sort().join();

  const mutation = useMutation({
    mutationFn: async (body: ContactWriteBody) => {
      if (Object.keys(body).length > 0) await updateContact(contactId, body);
      if (tagsChanged) {
        await Promise.all([
          ...tagIds.filter((id) => !currentTagIds.includes(id)).map((id) => addContactTag(contactId, id)),
          ...currentTagIds.filter((id) => !tagIds.includes(id)).map((id) => removeContactTag(contactId, id)),
        ]);
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["v2-contacts"], exact: false });
      qc.invalidateQueries({ queryKey: ["v2-contact", contactId] });
      qc.invalidateQueries({ queryKey: ["contact-sidebar", contactId] });
      void refreshInboxLists(qc);
      toast.success("Contato atualizado.");
      onSaved?.();
      setOpen(false);
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Erro ao atualizar contato.");
    },
  });

  // Re-sincroniza o draft sempre que abrir (valores podem ter mudado).
  useEffect(() => {
    if (open) {
      setName(initial.name);
      setEmail(initial.email ?? "");
      setPhone(initial.phone ?? "");
      setCompanyPick(undefined);
      setOwnerPick(undefined);
      setTagPick(undefined);
    }
  }, [open, initial.name, initial.email, initial.phone]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const n = name.trim();
    if (!n) return;
    const body: ContactWriteBody = {};
    if (n !== initial.name) body.name = n;
    if (email.trim() !== (initial.email ?? "")) body.email = email.trim() || null;
    if (phone.trim() !== (initial.phone ?? "")) body.phone = phone.trim() || null;
    if (companyChanged) body.companyId = companyId;
    if (ownerChanged) body.assignedToId = ownerId;
    if (Object.keys(body).length === 0 && !tagsChanged) {
      setOpen(false);
      return;
    }
    mutation.mutate(body);
  }

  const triggerNode = trigger ?? (
    <TooltipGlass label="Editar contato" side="left">
      <span className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-[var(--radius-md)] text-[var(--text-muted)] transition-colors hover:bg-[var(--glass-bg-overlay)] hover:text-[var(--brand-primary)]">
        <Pencil className="size-3.5" />
      </span>
    </TooltipGlass>
  );

  return (
    <>
      {controlled ? null : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex items-center bg-transparent p-0"
          aria-label="Editar contato"
        >
          {triggerNode}
        </button>
      )}

      {d4 ? (
        <FormDialog
          open={open}
          onOpenChange={setOpen}
          title="Editar contato"
          description={initial.name}
          size="md"
          busy={mutation.isPending}
          dirty={open && (name !== initial.name || email !== (initial.email ?? "") || phone !== (initial.phone ?? "") || companyChanged || ownerChanged || tagsChanged)}
          footer={
            <D4FootButtons
              form="contact-quick-edit-form"
              cancelDisabled={mutation.isPending}
              disabled={!name.trim() || mutation.isPending}
              go={mutation.isPending ? "Salvando..." : "Salvar"}
            />
          }
        >
          <form id="contact-quick-edit-form" onSubmit={handleSubmit} className="d4-cf">
            <D4Field label="Nome completo" required>
              <D4Input autoFocus value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" />
            </D4Field>
            <div className="d4-cf-2">
              <D4Field label="Telefone" optional>
                <D4Input type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="(11) 99999-9999" autoComplete="off" />
              </D4Field>
              <D4Field label="E-mail" optional>
                <D4Input type="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="maria@empresa.com" autoComplete="off" />
              </D4Field>
            </div>
            <div className="d4-cf-2">
              <div className="d4-fld">
                <span className="d4-fld-label">Empresa</span>
                {detail ? (
                  <CompanyPicker valueId={companyId} valueName={companyName} onChange={(id, name) => setCompanyPick({ id, name })} />
                ) : (
                  <D4Input disabled aria-label="Empresa" placeholder="Carregando…" />
                )}
              </div>
              <D4Field label={<>Cargo<D4Pend why="cargo do contato" /></>} disabled>
                <D4Input placeholder="Ex.: Gerente de compras" />
              </D4Field>
            </div>
            <div className="d4-cf-2">
              <D4Field label="Responsável">
                <D4PersonSelect
                  aria-label="Responsável"
                  disabled={!detail}
                  people={teamUsers.map((u) => ({ id: u.id, name: u.name || u.email, imageUrl: u.avatarUrl ?? null }))}
                  noneLabel="Sem responsável"
                  placeholder="Sem responsável"
                  value={ownerId ?? D4_NO_PERSON}
                  onValueChange={(v) => setOwnerPick(v === D4_NO_PERSON ? null : v)}
                />
              </D4Field>
              <D4Field label={<>Canal preferido<D4Pend why="canal preferido do contato" /></>}>
                <D4Select aria-label="Canal preferido" disabled options={[{ value: "", label: "Não informado" }]} value="" />
              </D4Field>
            </div>
            <ContactTagsD4
              availableTags={availableTags}
              selectedIds={tagIds}
              savedIds={currentTagIds}
              disabled={!detail}
              onChange={(next) => setTagPick((prev) => next(prev ?? currentTagIds))}
            />
          </form>
        </FormDialog>
      ) : (
      <FormDialog
        open={open}
        onOpenChange={setOpen}
        title="Editar contato"
        description={name || initial.name}
        icon={
          <FormDialogIcon>
            <Pencil className="size-4" />
          </FormDialogIcon>
        }
        size="md"
        busy={mutation.isPending}
        footer={
          <>
            <ButtonGlass variant="glass" size="sm" type="button" onClick={() => setOpen(false)} disabled={mutation.isPending} className={formDialogCancelClass}>
              Cancelar
            </ButtonGlass>
            <ButtonGlass variant="primary" size="sm" type="submit" form="contact-quick-edit-form" disabled={!name.trim() || mutation.isPending} className={formDialogPrimaryClass}>
              {mutation.isPending ? "Salvando..." : "Salvar"}
            </ButtonGlass>
          </>
        }
      >
        <form id="contact-quick-edit-form" onSubmit={handleSubmit} className="flex flex-col gap-4">
          <label className="block">
            <span className={formLabelClass}>Nome *</span>
            <InputGlass type="text" autoFocus required value={name} onChange={(e) => setName(e.target.value)} className={formControlClass} />
          </label>
          <label className="block">
            <span className={formLabelClass}>E-mail</span>
            <InputGlass type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="maria@empresa.com" className={formControlClass} />
          </label>
          <label className="block">
            <span className={formLabelClass}>Telefone</span>
            <InputGlass type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="(11) 99999-9999" className={formControlClass} />
          </label>
        </form>
      </FormDialog>
      )}
    </>
  );
}
