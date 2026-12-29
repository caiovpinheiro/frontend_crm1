"use client";

import * as React from "react";
import { IconAlertTriangle, IconCircleCheck, IconHandStop, IconInfoCircle } from "@tabler/icons-react";
import { toast } from "sonner";

import { AppLoading } from "@/components/crm/app-loading";
import { CARD_SURFACE_CLASS } from "@/components/crm/sortable-header";
import { SwitchGlass } from "@/components/crm/switch-glass";
import { D4SettingsCard, D4State } from "@/components/crm/d4";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";
import { d4ErrorText } from "@/lib/d4-error-text";
import { cn } from "@/lib/utils";

import { useProactiveSends } from "../hooks";
import { describeState, describeToggleError, KEEPS_WORKING, STOPPED_WHEN_ON } from "../rules";
import { ProactiveSendsD4 } from "./proactive-sends-d4";
import { ProactiveSendsToggleDialog } from "./toggle-dialog";

/**
 * Kill switch de envio proativo (E0.1). O estado vem sempre da API; a tela
 * não guarda nem deduz estado. Acionar e retirar pedem motivo e confirmação.
 */
export function ProactiveSendsPanel() {
  const { state, isLoading, error, refetch, change } = useProactiveSends();
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [nextStopped, setNextStopped] = React.useState(true);
  const [openCount, setOpenCount] = React.useState(0);
  const d4 = useUiD4Active();

  function openFor(next: boolean) {
    setNextStopped(next);
    setOpenCount((n) => n + 1);
    setDialogOpen(true);
  }

  async function submit(reason: string) {
    try {
      const res = await change.mutateAsync({ stopped: nextStopped, reason });
      toast.success(res.stopped ? "Envios proativos parados." : "Envios proativos retomados.");
    } catch (err) {
      const { message, refetch: shouldRefetch } = describeToggleError(err);
      if (shouldRefetch) void refetch();
      throw new Error(d4 ? d4ErrorText(message) : message);
    }
  }

  if (d4 && (isLoading || error || !state)) {
    const denied = (error as { status?: unknown } | null)?.status === 403;
    return (
      <D4SettingsCard icon={IconHandStop} title="Envios proativos" meta="Vale para toda a organização">
        {isLoading ? (
          <D4State kind="loading" title="Carregando envios proativos" headingLevel={3} />
        ) : (
          <D4State
            kind={denied ? "denied" : "error"}
            title={denied ? "Sem acesso" : "Não foi possível ler o estado dos envios proativos"}
            text={d4ErrorText(describeToggleError(error).message)}
            headingLevel={3}
            actions={
              denied ? undefined : (
                <button type="button" className="d4-btn d4-s2-soft" onClick={() => void refetch()}>
                  Tentar de novo
                </button>
              )
            }
          />
        )}
      </D4SettingsCard>
    );
  }

  if (isLoading) return <AppLoading variant="inline" className="min-h-0 flex-1" />;

  if (error || !state) {
    const { message } = describeToggleError(error);
    return (
      <div role="alert" className={cn(CARD_SURFACE_CLASS, "flex flex-col items-center gap-2 py-12 text-center")}>
        <IconAlertTriangle size={28} className="text-muted-foreground opacity-50" />
        <p className="max-w-md text-sm text-muted-foreground">
          Não foi possível ler o estado dos envios proativos. {message}
        </p>
        <button
          type="button"
          onClick={() => void refetch()}
          className="rounded-full border border-border bg-card px-3.5 py-1.5 text-[12px] font-semibold"
        >
          Tentar de novo
        </button>
      </div>
    );
  }

  const view = describeState(state);
  const stopped = state.stopped;

  if (d4) {
    return (
      <div className="flex w-full min-w-0 flex-col gap-4">
        <ProactiveSendsD4
          label={view.label}
          tone={view.tone}
          stopped={stopped}
          meta={[
            state.updatedAt
              ? `Última mudança em ${new Date(state.updatedAt).toLocaleString("pt-BR")}`
              : "Nunca acionado nesta organização",
            typeof state.holdMaxHours === "number" ? `Validade do que fica retido: ${state.holdMaxHours.toLocaleString("pt-BR")} h` : "",
          ]
            .filter(Boolean)
            .join(" · ")}
          readable={state.readable}
          pending={change.isPending}
          stopList={STOPPED_WHEN_ON}
          keepList={KEEPS_WORKING}
          onToggle={openFor}
        />
        <ProactiveSendsToggleDialog
          key={openCount}
          open={dialogOpen}
          onOpenChange={setDialogOpen}
          nextStopped={nextStopped}
          onSubmit={submit}
        />
      </div>
    );
  }

  return (
    <div className="flex w-full min-w-0 flex-col gap-3.5">
      <div className={cn(CARD_SURFACE_CLASS, "flex flex-col gap-4 p-4 sm:p-5")}>
        <div className="flex flex-wrap items-center gap-3">
          <span
            className={cn(
              "flex size-10 shrink-0 items-center justify-center rounded-full",
              stopped ? "bg-destructive/10 text-destructive" : "bg-success-soft text-success",
            )}
          >
            {stopped ? <IconHandStop size={18} /> : <IconCircleCheck size={18} />}
          </span>
          <div className="min-w-0 flex-1 leading-tight">
            <p className="font-display text-[15px] font-bold text-foreground" data-testid="proactive-sends-state">
              {view.label}
            </p>
            <p className="text-[12px] text-muted-foreground">
              {state.updatedAt
                ? `Última mudança em ${new Date(state.updatedAt).toLocaleString("pt-BR")}`
                : "Nunca acionado nesta organização"}
              {typeof state.holdMaxHours === "number" ? ` · Validade do que fica retido: ${state.holdMaxHours} h` : ""}
            </p>
          </div>
          <SwitchGlass
            checked={stopped}
            onChange={(next) => openFor(next)}
            disabled={change.isPending || !state.readable}
            aria-label={stopped ? "Retomar envios proativos" : "Parar envios proativos"}
          />
        </div>
        {!state.readable ? (
          <p className="rounded-xl bg-warning-soft px-3 py-2 text-[12.5px] text-foreground">
            O servidor não conseguiu ler o estado agora. Por segurança, os envios proativos ficam retidos até a
            leitura voltar. Respostas e atendentes não são afetados.
          </p>
        ) : null}
      </div>

      <div className="grid min-w-0 grid-cols-1 gap-3 md:grid-cols-2">
        <section className={cn(CARD_SURFACE_CLASS, "p-4")} aria-labelledby="ps-stops">
          <h2 id="ps-stops" className="mb-2 font-display text-[13px] font-bold text-foreground">
            O que para quando acionado
          </h2>
          <ul className="flex list-disc flex-col gap-1 pl-4 text-[12.5px] text-muted-foreground">
            {STOPPED_WHEN_ON.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </section>
        <section className={cn(CARD_SURFACE_CLASS, "p-4")} aria-labelledby="ps-keeps">
          <h2 id="ps-keeps" className="mb-2 font-display text-[13px] font-bold text-foreground">
            O que continua funcionando
          </h2>
          <ul className="flex list-disc flex-col gap-1 pl-4 text-[12.5px] text-muted-foreground">
            {KEEPS_WORKING.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </section>
      </div>

      <div className={cn(CARD_SURFACE_CLASS, "flex items-start gap-3 p-4")}>
        <IconInfoCircle size={18} className="mt-0.5 shrink-0 text-primary" />
        <p className="text-[12.5px] leading-relaxed text-muted-foreground">
          O que estiver pendente quando você parar fica <strong className="text-foreground">retido</strong>, não é
          apagado. Ao retomar, sai o que ainda estiver dentro da validade; o que passou do prazo é descartado e
          registrado, nunca enviado atrasado.
        </p>
      </div>

      <ProactiveSendsToggleDialog
        key={openCount}
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        nextStopped={nextStopped}
        onSubmit={submit}
      />
    </div>
  );
}
