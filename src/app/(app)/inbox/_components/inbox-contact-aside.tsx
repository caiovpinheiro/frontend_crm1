"use client";

import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { IconArrowsExchange, IconDots, IconExternalLink, IconPin, IconPinned } from "@tabler/icons-react";

import { RequirePermission } from "@/components/auth/require-permission";
import { D4Menu, type D4MenuItem } from "@/components/crm/d4";
import { D4FichaButton } from "@/components/crm/d4/d4-ficha";
import type { useConfirm } from "@/components/ui/confirm-dialog";
import type { ContactAsideView } from "@/features/inbox-v2/adapters";
import type { ContactDetail } from "@/features/inbox-v2/api";
import type { useInboxFirstDeal } from "@/features/inbox-v2/hooks/use-inbox-first-deal";
import { useViewportLayout } from "@/hooks/use-media-query";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";

import { InboxDealOwnerSlot, InboxDealStageSlot } from "./inbox-deal-slots";
import { ContactTagsTray, ConversationTagsTray, DealTagsTray } from "./inbox-tags";

const ContactAside = dynamic(
  () =>
    import("@/components/crm/contact-aside").then((m) => ({
      default: m.ContactAside,
    })),
  { ssr: false },
);
const WebchatSitePanel = dynamic(
  () =>
    import("@/features/inbox-v2/webchat-site-panel").then((m) => ({
      default: m.WebchatSitePanel,
    })),
  { ssr: false },
);
const InboxDealStageD4 = dynamic(() => import("./inbox-ficha-d4").then((m) => ({ default: m.InboxDealStageD4 })), {
  ssr: false,
});
const WebchatSitePanelD4 = dynamic(() => import("./inbox-ficha-d4").then((m) => ({ default: m.WebchatSitePanelD4 })), {
  ssr: false,
});
const InboxFilesD4 = dynamic(() => import("./inbox-ficha-d4").then((m) => ({ default: m.InboxFilesD4 })), {
  ssr: false,
});
const InboxTagsD4 = dynamic(() => import("./inbox-ficha-d4").then((m) => ({ default: m.InboxTagsD4 })), {
  ssr: false,
});
const DealTagsD4 = dynamic(
  () => import("@/features/pipeline-v2/extras/deal-tags-d4").then((m) => ({ default: m.DealTagsD4 })),
  { ssr: false },
);
const FieldConfigPanel = dynamic(
  () =>
    import("@/components/crm/fields/field-config-panel").then((m) => ({
      default: m.FieldConfigPanel,
    })),
  { ssr: false },
);

/** Painel do contato (aside) da conversa ativa, com os slots do 1º negócio. */
export function InboxContactAside({
  contactAsideView,
  firstDeal,
  conversationId,
  conversationAssigneeId,
  confirmDialog,
  conversationTags,
  contactId,
  contactTags,
  collapsed,
  onToggleCollapse,
  conversationChannel,
  d4Pin,
}: {
  contactAsideView: ContactAsideView;
  firstDeal: ReturnType<typeof useInboxFirstDeal>;
  conversationId: string | null;
  conversationAssigneeId: string | null;
  confirmDialog: ReturnType<typeof useConfirm>["confirm"];
  conversationTags: { id: string; name: string; color: string | null }[];
  contactId: string | null;
  contactTags: ContactDetail["tags"] | undefined;
  collapsed: boolean;
  onToggleCollapse: () => void;
  /** Canal da conversa (`webchat` mostra o painel "No site agora"). */
  conversationChannel?: string | null;
  /** D4 (protótipo `ix-pin`): fixar o painel ao trocar de conversa. Só no computador e no tablet. */
  d4Pin?: { pinned: boolean; onToggle: () => void };
}) {
  const {
    firstDealId,
    firstDealDetail,
    firstDealPipelineId,
    firstDealPipelineName,
    boardStages,
    firstDealFunnelSegments,
    firstDealStageId,
    firstDealStageName,
  } = firstDeal;

  const d4 = useUiD4Active();
  // D4 no celular: a ficha abre como folha sobre a conversa (protótipo), com o Fechar no cartão
  // azul (volta à conversa). Sem recolher: a folha é a ficha inteira.
  const fullPane = useViewportLayout() === "mobile" && d4;
  const StageSlot = d4 ? InboxDealStageD4 : InboxDealStageSlot;
  const DealTags = d4 ? DealTagsD4 : DealTagsTray;

  const router = useRouter();
  // Nova interface: ⋯ do cartão azul — abre a página do negócio (mesma rota do Pipeline) e
  // troca entre os negócios do contato (antes, uma faixa escura acima do cartão; o protótipo
  // não tem essa faixa). Ao lado, o "Fixar painel" do protótipo.
  const dealMenu = (d: { id: string; number: number | null; title: string }, switchTo: D4MenuItem[] = [], extra: D4MenuItem[] = []) =>
    d4 ? (
      <>
        <D4Menu
          label={`Mais ações de ${d.title}`}
          menuLabel="Ações do negócio"
          icon={IconDots}
          align="end"
          items={[
            {
              label: "Abrir página do negócio",
              icon: IconExternalLink,
              onSelect: () => router.push(`/pipeline?deal=${encodeURIComponent(String(d.number ?? d.id))}`),
            },
            ...(switchTo.length > 0
              ? [{ label: "Trocar de negócio", icon: IconArrowsExchange, separated: true, children: switchTo }]
              : []),
            ...extra.map((item, i) => (i === 0 ? { ...item, separated: true } : item)),
          ]}
        />
        {d4Pin ? (
          <D4FichaButton
            label={
              d4Pin.pinned
                ? "Desafixar painel (fecha ao trocar de conversa)"
                : "Fixar painel (continua aberto ao trocar de conversa)"
            }
            className="d4-ix-pin"
            aria-pressed={d4Pin.pinned}
            onClick={d4Pin.onToggle}
          >
            {d4Pin.pinned ? <IconPinned aria-hidden /> : <IconPin aria-hidden />}
          </D4FichaButton>
        ) : null}
      </>
    ) : undefined;

  // Injeta funnelSegments + stageDropdownSlot + assigneeSlot apenas no primeiro deal.
  const dealsWithSlots = (contactAsideView.deals ?? []).map((d, idx) => {
    const menuFor = d4 ? (switchTo: D4MenuItem[], extra?: D4MenuItem[]) => dealMenu(d, switchTo, extra) : undefined;
    if (idx !== 0) return { ...d, menuSlot: dealMenu(d), menuFor };
    const dealOwnerSlot = firstDealId ? (
        <InboxDealOwnerSlot
          dealId={firstDealId}
          dealDetail={firstDealDetail}
          pipelineId={firstDealPipelineId}
          conversationId={conversationId}
          conversationAssigneeId={conversationAssigneeId}
          confirmDialog={confirmDialog}
          variant={d4 ? "d4" : undefined}
        />
      ) : undefined;

    return {
      ...d,
      menuSlot: dealMenu(d),
      menuFor,
      // Data de criação só vem no detalhe do 1º negócio (já carregado para etapa e responsável).
      createdAt:
        firstDealId === d.id ? ((firstDealDetail as { createdAt?: string | null } | undefined)?.createdAt ?? null) : null,
      ...(boardStages.length
        ? {
            stageId: firstDealStageId ?? d.stageId,
            stageName: firstDealStageName ?? d.stageName,
            pipelineName: firstDealPipelineName ?? d.pipelineName,
            funnelSegments: firstDealFunnelSegments,
            stageDropdownSlot:
              firstDealId && firstDealStageId ? (
                <StageSlot
                  dealId={firstDealId}
                  stageId={firstDealStageId}
                  pipelineId={firstDealPipelineId}
                  stages={boardStages}
                />
              ) : undefined,
          }
        : {}),
      assigneeSlot: dealOwnerSlot,
      dealTagsNode: (
        <DealTags
          dealId={d.id}
          currentTags={(firstDealDetail as { tags?: { id: string; name: string; color: string | null }[] } | undefined)?.tags ?? []}
        />
      ),
    };
  });

  const contactAsideViewWithSlots = { ...contactAsideView, deals: dealsWithSlots };

  /* Backend (getContactById) devolve tags como TagOnContact[] = { contactId, tagId, tag: { id, name, color } }[];
     a rota de lista achata para { id, name, color }[]. Os popovers esperam o formato achatado. */
  const contactTagItems = (contactTags ?? []).map(
    (t) =>
      (t as unknown as { tag?: { id: string; name: string; color: string | null } }).tag ??
      (t as unknown as { id: string; name: string; color: string | null }),
  );

  return (
    <ContactAside
      contact={contactAsideViewWithSlots}
      headerActionsNode={undefined}
      tagsNode={
        <ConversationTagsTray conversationId={conversationId} tags={conversationTags} />
      }
      d4TagsNode={
        d4 ? (
          <InboxTagsD4
            contactId={contactId ?? null}
            contactTags={contactTagItems}
            conversationId={conversationId}
            conversationTags={conversationTags}
          />
        ) : undefined
      }
      contactTagsNode={
        // IB7: tags do CONTATO (mesmo padrao das tags de negocio) —
        // mostra 2 mais recentes + `+N` com tooltip pro resto + popover
        // pra adicionar/remover.
        contactId ? (
          <ContactTagsTray
            contactId={contactId}
            /* Backend (getContactById) devolve tags como TagOnContact[]
               = { contactId, tagId, tag: { id, name, color } }[]. Já a
               rota de list (getContacts) achata pra { id, name, color }[].
               Como ContactTagsTray/Popover esperam o shape achatado,
               normalizamos aqui — assim as pills ganham cor e label
               corretos (antes ficavam vazias). */
            currentTags={contactTagItems}
          />
        ) : null
      }
      collapsed={fullPane ? false : collapsed}
      onToggleCollapse={onToggleCollapse}
      channel={conversationChannel}
      filesNode={d4 && conversationId ? <InboxFilesD4 conversationId={conversationId} /> : undefined}
      siteContextNode={
        conversationChannel === "webchat" && conversationId ? (
          d4 ? (
            <WebchatSitePanelD4 conversationId={conversationId} />
          ) : (
            <WebchatSitePanel conversationId={conversationId} />
          )
        ) : undefined
      }
      contactFieldConfigSlot={
        <RequirePermission permission="settings:custom_fields">
          <FieldConfigPanel entities={["contact"]} context="inbox_lead_v2" />
        </RequirePermission>
      }
      dealFieldConfigSlot={
        <RequirePermission permission="settings:custom_fields">
          <FieldConfigPanel entities={["deal"]} context="inbox_lead_v2" />
        </RequirePermission>
      }
    />
  );
}
