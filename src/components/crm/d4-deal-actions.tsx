"use client";

/**
 * Nova interface (D4): ações rápidas (Ligar, E-mail, Nova tarefa) e o bloco "Próxima ação"
 * da ficha do negócio — Inbox, página do negócio e Flow. Protótipo: `quickActs()` e `nextBlk()`.
 *
 * Só reaproveita o que o CRM já faz:
 * - Ligar: o mesmo softphone do botão verde (`useDealDial`); é o 1º botão e substitui o botão
 *   flutuante na D4. Sem telefonia ativa ou sem telefone, fica desligado com o motivo.
 * - E-mail: link `mailto:` (como a lista de Contatos); sem e-mail, não aparece.
 * - Nova tarefa / Agendar ação / Concluir: as mesmas chamadas da aba Tarefas
 *   (`useCreateDealTask`, `useCompleteDealTask`) e a mesma lista (`useActivities({ dealId })`).
 */
import * as React from "react";
import { useSession } from "next-auth/react";
import { D4Tip } from "@/components/crm/d4/d4-tip";
import { IconCalendarEvent, IconCalendarPlus, IconCheck, IconClock, IconLayoutList, IconMail, IconPhone, IconAlertTriangle } from "@tabler/icons-react";

import { ActivityComposer } from "@/components/crm/activities/activity-composer";
import { D4FichaBlock } from "@/components/crm/d4/d4-ficha";
import { useDealCompanyList } from "@/components/pipeline/deal-detail/deal-companies-section";
import { useCompleteDealTask, useCreateDealTask } from "@/components/pipeline/deal-workspace/panels/activities";
import { useActivities } from "@/features/directory-v2/hooks";
import type { ActivityListItemDto } from "@/features/directory-v2/api";
import { useCallsWidget } from "@/features/softphone/hooks/use-calls-widget";
import { useDealDial } from "@/features/softphone/hooks/use-deal-dial";
import { D4Skeleton } from "@/components/crm/d4/d4-skeleton";

interface DealTaskTarget {
  dealId: string;
  contactId?: string | null;
  contactName?: string | null;
  dealTitle?: string | null;
}

/** Composer da aba Tarefas, já preso ao negócio. */
function DealTaskComposer({
  open,
  onOpenChange,
  dealId,
  contactId = null,
  contactName = null,
  dealTitle = null,
}: DealTaskTarget & { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { handleCreate } = useCreateDealTask({ dealId, contactId });
  return (
    <ActivityComposer
      open={open}
      onOpenChange={onOpenChange}
      defaultDate={new Date()}
      onCreate={handleCreate}
      presetContactId={contactId}
      presetContactName={contactName}
      presetDealId={dealId}
      presetDealTitle={dealTitle}
      availableDeals={[{ id: dealId, title: dealTitle || "Negócio atual" }]}
      lockContact={Boolean(contactId)}
    />
  );
}

/**
 * Ligar: mesma discagem do `DealCallButton` (o softphone abre a chamada na janela de telefonia).
 * Protótipo: é sempre o 1º botão de `.b-qacts`; sem telefonia ativa ou sem telefone, fica desligado
 * com o motivo no título, em vez de sumir.
 */
function CallAction({ dealId, phone, contactId }: { dealId: string | null; phone: string | null; contactId?: string | null }) {
  const { status } = useSession();
  const callsWidget = useCallsWidget(status !== "unauthenticated");
  const { dial, canDial, loading } = useDealDial({ dealId, phone: phone ?? "", contactId: contactId ?? undefined });
  const off = callsWidget.enabled !== true;
  const reason = off ? "Telefonia não está ativa nesta conta" : !phone ? "O contato não tem telefone" : canDial ? `Ligar para ${phone}` : "Conecte o softphone";
  return (
    <button
      type="button"
      className="d4-btn"
      disabled={off || !phone || !canDial || loading}
      onClick={() => void dial()}
      title={reason}
      aria-label={phone && !off ? `Ligar para ${phone}` : `Ligar (${reason.toLowerCase()})`}
    >
      <IconPhone aria-hidden />
      <span>Ligar</span>
    </button>
  );
}

/** Linha de ações rápidas logo abaixo de Perfil | Produto. Sem nenhuma ação possível, não aparece. */
export function D4DealQuickActions({
  dealId,
  contactId,
  contactName,
  dealTitle,
  phone,
  email,
  organize,
}: Omit<DealTaskTarget, "dealId"> & {
  dealId?: string | null;
  phone?: string | null;
  email?: string | null;
  /** Protótipo `.so-open` (≡, d4-so.js): organizar as seções da lateral. Aqui liga o arrastar que a ficha já tem. */
  organize?: { on: boolean; onToggle: () => void };
}) {
  const [composerOpen, setComposerOpen] = React.useState(false);
  const tel = phone?.trim() || null;
  const mail = email?.trim() && email.includes("@") ? email.trim() : null;
  if (!tel && !mail && !dealId && !organize) return null;
  return (
    <div className="d4-ficha-quick" role="group" aria-label="Ações rápidas">
      <CallAction dealId={dealId ?? null} phone={tel} contactId={contactId} />
      {mail ? (
        <a
          className="d4-btn"
          href={`mailto:${mail}`}
          title={`Enviar e-mail para ${mail}`}
          // `mailto:` não sai da página: com clique de mouse o foco ficava no link e a próxima tecla
          // (atalho de print, Cmd+Tab ao voltar do app de e-mail) acendia o anel de foco — parecia selecionado,
          // inclusive ao trocar de conversa (a ficha é a mesma). Pelo teclado (Enter: `detail === 0`) o foco fica.
          onClick={(e) => {
            if (e.detail > 0) e.currentTarget.blur();
          }}
        >
          <IconMail aria-hidden />
          <span>E-mail</span>
        </a>
      ) : (
        // Protótipo: E-mail sempre na linha (2º botão); sem e-mail no contato, desligado com o motivo, como o Ligar.
        <button type="button" className="d4-btn" disabled title="O contato não tem e-mail" aria-label="E-mail (o contato não tem e-mail)">
          <IconMail aria-hidden />
          <span>E-mail</span>
        </button>
      )}
      {dealId ? (
        <>
          <button type="button" className="d4-btn" onClick={() => setComposerOpen(true)}>
            <IconCalendarPlus aria-hidden />
            <span>Nova tarefa</span>
          </button>
          {composerOpen ? (
            <DealTaskComposer
              open={composerOpen}
              onOpenChange={setComposerOpen}
              dealId={dealId}
              contactId={contactId}
              contactName={contactName}
              dealTitle={dealTitle}
            />
          ) : null}
        </>
      ) : null}
      {organize ? (
        <D4Tip>
          <button
            type="button"
            className="d4-btn d4-ficha-btn d4-ficha-so"
            data-variant="icon"
            aria-label={organize.on ? "Concluir organização das seções" : "Organizar seções desta lateral"}
            aria-pressed={organize.on}
            title={organize.on ? "Concluir" : "Organizar seções"}
            onClick={organize.onToggle}
          >
            <IconLayoutList aria-hidden />
          </button>
        </D4Tip>
      ) : null}
    </div>
  );
}

function pad2(n: number) {
  return String(n).padStart(2, "0");
}

/** "hoje, 10:00", "amanhã, 10:00", "ontem, 10:00" ou "02/12, 10:00". */
export function formatTaskWhenD4(iso: string, now: Date = new Date()): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const time = `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  const day = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((day(d) - day(now)) / 86_400_000);
  const date =
    diff === 0
      ? "hoje"
      : diff === 1
        ? "amanhã"
        : diff === -1
          ? "ontem"
          : `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}${d.getFullYear() === now.getFullYear() ? "" : `/${d.getFullYear()}`}`;
  return `${date}, ${time}`;
}

/** A tarefa pendente mais próxima (com data primeiro; sem data, a mais antiga criada). */
export function pickNextTask(items: readonly ActivityListItemDto[]): ActivityListItemDto | null {
  const pending = items.filter((a) => !a.completed);
  if (pending.length === 0) return null;
  const at = (a: ActivityListItemDto) => (a.scheduledAt ? Date.parse(a.scheduledAt) : NaN);
  return [...pending].sort((a, b) => {
    const ta = at(a);
    const tb = at(b);
    if (Number.isFinite(ta) && Number.isFinite(tb)) return ta - tb;
    if (Number.isFinite(ta)) return -1;
    if (Number.isFinite(tb)) return 1;
    return Date.parse(a.createdAt) - Date.parse(b.createdAt);
  })[0];
}

/** Bloco "Próxima ação": a tarefa pendente do negócio que a aba Tarefas já busca. */
export function D4DealNextAction({
  dealId,
  contactId,
  contactName,
  dealTitle,
  closed = false,
}: DealTaskTarget & { closed?: boolean }) {
  // Mesma consulta da aba Tarefas (mesma chave de cache: uma busca só).
  const query = useActivities({ dealId, perPage: 100, enabled: Boolean(dealId) });
  const complete = useCompleteDealTask();
  const [composerOpen, setComposerOpen] = React.useState(false);
  // Hora de referência fixada na montagem (render puro), como o "agora" da aba Tarefas.
  const [now] = React.useState(() => Date.now());
  const next = closed ? null : pickNextTask(query.data?.items ?? []);
  const due = next?.scheduledAt ? Date.parse(next.scheduledAt) : NaN;
  const overdue = Number.isFinite(due) && due < now;

  return (
    <D4FichaBlock title="Próxima ação" icon={next ? <IconCalendarEvent /> : <IconCalendarPlus />} className="d4-ficha-nx">
      {query.isLoading ? (
        <D4NextSkeleton />
      ) : query.isError && !query.data ? (
        <p className="d4-ficha-none">Não foi possível carregar as tarefas.</p>
      ) : next ? (
        <>
          <p className="d4-ficha-nx-t">{next.title}</p>
          {next.scheduledAt ? (
            <p className="d4-ficha-nx-w">
              <IconClock aria-hidden />
              <span>{formatTaskWhenD4(next.scheduledAt)}</span>
              {overdue ? (
                <span className="d4-badge" data-d4-tone="danger">
                  <IconAlertTriangle aria-hidden />
                  Atrasada
                </span>
              ) : null}
            </p>
          ) : null}
          <div>
            <button type="button" className="d4-btn" onClick={() => complete(next)}>
              <IconCheck aria-hidden />
              <span>Concluir</span>
            </button>
          </div>
        </>
      ) : (
        <>
          <p className="d4-ficha-none">
            {closed
              ? "Negócio encerrado. Reabra o negócio para agendar uma ação."
              : "Nada agendado. Negócio sem próxima ação tende a esfriar."}
          </p>
          {closed ? null : (
            <div>
              <button type="button" className="d4-btn" onClick={() => setComposerOpen(true)}>
                <IconCalendarPlus aria-hidden />
                <span>Agendar ação</span>
              </button>
            </div>
          )}
        </>
      )}
      {composerOpen ? (
        <DealTaskComposer
          open={composerOpen}
          onOpenChange={setComposerOpen}
          dealId={dealId}
          contactId={contactId}
          contactName={contactName}
          dealTitle={dealTitle}
        />
      ) : null}
    </D4FichaBlock>
  );
}

/**
 * Empresa do negócio (a principal, senão a primeira), da mesma lista do bloco Empresas
 * (`GET /api/deals/:id/companies`, mesmo cache).
 */
export function D4DealCompanyName({ dealId }: { dealId: string }) {
  const { data, isLoading } = useDealCompanyList(dealId);
  if (isLoading) return <span className="d4-ficha-val d4-ficha-empty">…</span>;
  // Só itens com empresa: resposta fora do formato não derruba a ficha.
  const items = Array.isArray(data) ? data.filter((i) => !!i?.company?.name) : [];
  const main = items.find((i) => i.isPrimary) ?? items[0];
  if (!main) return <span className="d4-ficha-val d4-ficha-empty">Sem empresa</span>;
  const more = items.length - 1;
  return (
    <span className="d4-ficha-val" title={items.map((i) => i.company.name).join(", ")}>
      {main.company.name}
      {more > 0 ? ` +${more}` : ""}
    </span>
  );
}

/** Próxima ação carregando: título e data, na altura do bloco pronto. */
function D4NextSkeleton() {
  return (
    <div className="d4-skel-lines" role="status" aria-busy="true">
      <span className="sr-only">Carregando…</span>
      <D4Skeleton width="70%" height={16} />
      <D4Skeleton width="45%" height={12} />
    </div>
  );
}
