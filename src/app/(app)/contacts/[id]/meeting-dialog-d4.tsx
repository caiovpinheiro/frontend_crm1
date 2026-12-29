"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { IconCalendarPlus, IconMapPin, IconUser, IconVideo } from "@tabler/icons-react";

import { ButtonGlass } from "@/components/crm/button-glass";
import { D4Field, D4Input, D4Select, D4Textarea } from "@/components/crm/d4";
import { D4PendingBadge } from "@/components/crm/d4/d4-pending-badge";
import { DatePicker } from "@/components/ui/date-picker";
import { FormDialog, formDialogCancelClass, formDialogPrimaryClass } from "@/components/ui/form-dialog";
import { useCreateTaskFromActivity } from "@/features/inbox-v2/extras/task-dialog";
import { dateKey, type Activity } from "@/lib/activities-data";

const NO_DEAL = "none";

function tomorrow(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return dateKey(d);
}

/** Bloco do protótipo que ainda não é guardado: à vista, desligado e com o selo. */
function Pending({ label, why, children }: { label: string; why: string; children?: ReactNode }) {
  return (
    <fieldset className="d4-mt-off" disabled>
      <legend className="d4-fld-label">
        {label} <D4PendingBadge title={why} />
      </legend>
      {children}
    </fieldset>
  );
}

const chip = (label: string, icon?: ReactNode, on?: boolean) => (
  <button key={label} type="button" className="d4-chip" aria-pressed={on} disabled>
    {icon}
    <span>{label}</span>
  </button>
);

type MeetingProps = {
  onClose: () => void;
  contactId: string;
  contactName: string;
  companyName?: string | null;
  deals: { id: string; title: string }[];
};

/**
 * Agendar reunião (protótipo `openMeeting`), só na nova interface. Grava a mesma
 * tarefa do tipo Reunião que "Nova tarefa" grava, pela mesma chamada: assunto, data
 * e hora, contato, negócio e notas. O resto da janela ainda não é guardado.
 */
export function MeetingDialogD4({ open, ...rest }: MeetingProps & { open: boolean }) {
  // Aqui, e não no formulário: o aviso "Tarefa criada" chega depois que a janela fecha.
  const create = useCreateTaskFromActivity(rest.contactId);
  // O formulário só existe enquanto aberto: cada abertura começa do zero.
  return open ? <MeetingForm {...rest} create={create} /> : null;
}

function MeetingForm({ onClose, contactId, contactName, companyName, deals, create }: MeetingProps & { create: (a: Activity) => void }) {
  const firstTitle = `Reunião — ${companyName || contactName}`;
  const [firstDate] = useState(tomorrow);
  const [title, setTitle] = useState(firstTitle);
  const [date, setDate] = useState(firstDate);
  const [time, setTime] = useState("10:30");
  const [dealId, setDealId] = useState(NO_DEAL);
  const [notes, setNotes] = useState("");
  const [tried, setTried] = useState(false);

  const titleErr = tried && !title.trim() ? "Informe o assunto." : "";
  const timeErr = tried && !time ? "Informe a hora." : "";
  const dirty = title !== firstTitle || date !== firstDate || time !== "10:30" || dealId !== NO_DEAL || notes.trim() !== "";

  function submit(e: FormEvent) {
    e.preventDefault();
    setTried(true);
    if (!title.trim() || !time || !date) return;
    const deal = deals.find((d) => d.id === dealId) ?? null;
    create({
      id: `a-${Date.now()}`,
      kind: "reuniao",
      title: title.trim(),
      start: `${date}T${time}`,
      status: "pendente",
      withWhom: contactName,
      contactId,
      contactName,
      dealId: deal?.id ?? null,
      dealTitle: deal?.title ?? null,
      companyId: null,
      companyName: null,
      notes: notes.trim() || undefined,
      assigneeType: "user",
      assigneeUserId: null,
      departmentId: null,
    });
    onClose();
  }

  return (
    <FormDialog
      open
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
      dirty={dirty}
      title="Agendar reunião"
      description={`Com ${contactName}`}
      size="md"
      footer={
        <>
          <ButtonGlass type="button" variant="glass" className={formDialogCancelClass} onClick={onClose}>
            Cancelar
          </ButtonGlass>
          <ButtonGlass type="submit" form="meeting-form" variant="primary" className={formDialogPrimaryClass}>
            <IconCalendarPlus size={18} aria-hidden /> Agendar reunião
          </ButtonGlass>
        </>
      }
    >
      <form id="meeting-form" onSubmit={submit} noValidate className="d4-cf">
        <D4Field label="Assunto" required error={titleErr}>
          <D4Input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} autoComplete="off" />
        </D4Field>
        <div className="d4-cf-2">
          <div className="d4-fld">
            <span className="d4-fld-label">Data</span>
            <DatePicker value={date} onChange={setDate} shape="soft" placeholder="Escolher data" triggerClassName="d4-fld-ctl" />
          </div>
          <D4Field label="Hora" required error={timeErr}>
            <D4Input type="time" value={time} onChange={(e) => setTime(e.target.value)} />
          </D4Field>
        </div>
        <Pending label="Duração" why="A tarefa guarda só a data e a hora de início. A duração não é gravada.">
          <div className="d4-chips">{["15 min", "30 min", "45 min", "1 hora"].map((m) => chip(m))}</div>
        </Pending>
        <Pending label="Participantes" why="A tarefa guarda o cliente e um responsável. Convidar colegas, enviar convite e conferir conflito de agenda ainda não existem.">
          <div className="d4-chips">{chip(`${contactName} (cliente)`, <IconUser aria-hidden />, true)}</div>
          <p className="d4-meta">O cliente fica ligado à reunião. Convidar colegas, convite por e-mail e conflito de agenda ainda não existem.</p>
        </Pending>
        <Pending label="Onde" why="A tarefa ainda não guarda o local nem cria link de reunião.">
          <div className="d4-chips">
            {chip("Google Meet", <IconVideo aria-hidden />)}
            {chip("Zoom", <IconVideo aria-hidden />)}
            {chip("Presencial", <IconMapPin aria-hidden />)}
          </div>
          <D4Input disabled aria-label="Link ou endereço" placeholder="Link ou endereço" />
        </Pending>
        <Pending label="Lembrete" why="Ainda não dá para escolher o lembrete aqui.">
          <D4Select aria-label="Lembrete" disabled options={[{ value: "", label: "Não configurado" }]} value="" />
        </Pending>
        <Pending label="Enviar confirmação pelo WhatsApp" why="Agendar ainda não envia mensagem ao cliente." />
        {/* Só do CRM (o protótipo não tem): depois dos blocos dele. */}
        {deals.length ? (
          <D4Field label="Negócio" optional>
            <D4Select
              value={dealId}
              onValueChange={setDealId}
              options={[{ value: NO_DEAL, label: "Sem negócio" }, ...deals.map((d) => ({ value: d.id, label: d.title }))]}
            />
          </D4Field>
        ) : null}
        <D4Field label="Notas" optional>
          <D4Textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} />
        </D4Field>
      </form>
    </FormDialog>
  );
}
