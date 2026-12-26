"use client";

import { useState } from "react";
import { IconArchive, IconCopy } from "@tabler/icons-react";

import { ButtonGlass } from "@/components/crm/button-glass";
import { D4Field, D4Input } from "@/components/crm/d4/d4-field";
import { D4OptionCard, D4OptionGroup } from "@/components/crm/d4/d4-field-controls";
import { ConfirmDialogD4 } from "@/components/ui/confirm-d4";
import { FormDialog, formDialogCancelClass, formDialogPrimaryClass } from "@/components/ui/form-dialog";

/**
 * Janelas de Funis e etapas na nova interface (D4): as 6 que eram desenhadas à
 * mão (`fixed inset-0`) passam para as peças comuns — FormDialog (nome) e
 * ConfirmDialogD4 (apagar). Só apresentação: o estado, a validação e as
 * chamadas continuam nos modais de `client-page.tsx`.
 */

/** Pedir um nome (Nova etapa, Renomear etapa, Novo pipeline). */
export function NameDialogD4({
  open,
  title,
  description,
  label,
  placeholder,
  initial = "",
  confirmLabel,
  requireChange = false,
  onClose,
  onConfirm,
}: {
  open: boolean;
  title: string;
  description?: string;
  label: string;
  placeholder?: string;
  initial?: string;
  confirmLabel: string;
  /** Só libera quando o nome muda (renomear). */
  requireChange?: boolean;
  onClose: () => void;
  onConfirm: (name: string) => void;
}) {
  return (
    <FormDialog
      open={open}
      onOpenChange={(o) => {
        if (!o) onClose();
      }}
      size="sm"
      title={title}
      description={description}
    >
      {open ? (
        <NameForm
          key={initial}
          label={label}
          placeholder={placeholder}
          initial={initial}
          confirmLabel={confirmLabel}
          requireChange={requireChange}
          onClose={onClose}
          onConfirm={onConfirm}
        />
      ) : null}
    </FormDialog>
  );
}

function NameForm({
  label,
  placeholder,
  initial,
  confirmLabel,
  requireChange,
  onClose,
  onConfirm,
}: {
  label: string;
  placeholder?: string;
  initial: string;
  confirmLabel: string;
  requireChange: boolean;
  onClose: () => void;
  onConfirm: (name: string) => void;
}) {
  const [value, setValue] = useState(initial);
  const v = value.trim();
  const ok = !!v && (!requireChange || v !== initial);
  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        if (ok) onConfirm(v);
      }}
    >
      <D4Field label={label} required>
        <D4Input
          value={value}
          placeholder={placeholder}
          autoComplete="off"
          autoFocus
          onFocus={(e) => e.currentTarget.select()}
          onChange={(e) => setValue(e.target.value)}
        />
      </D4Field>
      <div className="flex flex-wrap justify-end gap-2">
        <ButtonGlass variant="glass" type="button" className={formDialogCancelClass} onClick={onClose}>
          Cancelar
        </ButtonGlass>
        <ButtonGlass variant="primary" type="submit" className={formDialogPrimaryClass} disabled={!ok}>
          {confirmLabel}
        </ButtonGlass>
      </div>
    </form>
  );
}

/** Copiar uma automação para outra fase. */
export function CopyToStageDialogD4({
  open,
  automationName,
  targets,
  onClose,
  onConfirm,
}: {
  open: boolean;
  automationName: string;
  targets: { id: string; name: string; color: string; automations: number }[];
  onClose: () => void;
  onConfirm: (targetStageId: string) => void;
}) {
  return (
    <FormDialog
      open={open}
      onOpenChange={(o) => {
        if (!o) onClose();
      }}
      size="sm"
      title="Copiar para outra fase"
      description={automationName}
    >
      {open ? <CopyForm targets={targets} onClose={onClose} onConfirm={onConfirm} /> : null}
    </FormDialog>
  );
}

function CopyForm({
  targets,
  onClose,
  onConfirm,
}: {
  targets: { id: string; name: string; color: string; automations: number }[];
  onClose: () => void;
  onConfirm: (targetStageId: string) => void;
}) {
  const [picked, setPicked] = useState<string | null>(null);
  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        if (picked) onConfirm(picked);
      }}
    >
      {targets.length === 0 ? (
        <p className="d4-meta">Nenhuma outra fase disponível.</p>
      ) : (
        <D4OptionGroup legend="Fase de destino" columns={1}>
          {targets.map((s) => (
            <D4OptionCard
              key={s.id}
              name="d4-copy-stage"
              value={s.id}
              checked={picked === s.id}
              onChange={() => setPicked(s.id)}
              icon={<span className="d4-j2-stagedot" style={{ background: s.color }} />}
              title={s.name}
              description={`${s.automations} ${s.automations === 1 ? "automação" : "automações"}`}
            />
          ))}
        </D4OptionGroup>
      )}
      <div className="flex flex-wrap justify-end gap-2">
        <ButtonGlass variant="glass" type="button" className={formDialogCancelClass} onClick={onClose}>
          Cancelar
        </ButtonGlass>
        <ButtonGlass variant="primary" type="submit" className={formDialogPrimaryClass} disabled={!picked}>
          <IconCopy size={16} aria-hidden />
          Colar nesta fase
        </ButtonGlass>
      </div>
    </form>
  );
}

/** Excluir uma etapa. */
export function DeleteStageDialogD4({
  open,
  stageName,
  busy,
  onClose,
  onConfirm,
}: {
  open: boolean;
  stageName: string;
  busy: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <ConfirmDialogD4
      open={open}
      destructive
      title={`Excluir a etapa ${stageName}?`}
      description="Esta ação não pode ser desfeita."
      consequences={["Etapas com negócios não podem ser excluídas: mova os negócios antes."]}
      confirmLabel="Excluir etapa"
      pendingLabel="Excluindo…"
      pending={busy}
      onCancel={onClose}
      onConfirm={onConfirm}
    />
  );
}

/** Apagar (arquivar) um pipeline, com a senha de login. */
export function ArchivePipelineDialogD4({
  open,
  pipelineName,
  busy,
  onClose,
  onConfirm,
}: {
  open: boolean;
  pipelineName: string;
  busy: boolean;
  onClose: () => void;
  onConfirm: (password: string) => void;
}) {
  const [password, setPassword] = useState("");
  const [tried, setTried] = useState(false);
  const close = () => {
    setPassword("");
    setTried(false);
    onClose();
  };
  const go = () => {
    if (!password) {
      setTried(true);
      return;
    }
    onConfirm(password);
  };
  return (
    <ConfirmDialogD4
      open={open}
      destructive
      icon={<IconArchive size={24} stroke={2} />}
      title={`Apagar o pipeline ${pipelineName}?`}
      description="Os dados não são apagados de vez: ficam arquivados no banco."
      consequences={[
        "O pipeline, as etapas e os negócios deixam de aparecer no CRM",
        "Para continuar, confirme com a sua senha de login",
      ]}
      extra={
        <D4Field label="Sua senha de login" required error={tried && !password ? "Digite a sua senha para apagar." : undefined}>
          <D4Input
            type="password"
            autoComplete="current-password"
            value={password}
            readOnly={busy}
            onChange={(e) => setPassword(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                e.preventDefault();
                go();
              }
            }}
          />
        </D4Field>
      }
      confirmLabel="Apagar pipeline"
      pendingLabel="Apagando…"
      pending={busy}
      onCancel={close}
      onConfirm={go}
    />
  );
}
