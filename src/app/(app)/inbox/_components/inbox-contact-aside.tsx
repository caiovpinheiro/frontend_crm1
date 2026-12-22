"use client";

import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { IconDots, IconExternalLink } from "@tabler/icons-react";

import { RequirePermission } from "@/components/auth/require-permission";
import { D4Menu } from "@/components/crm/d4";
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
  // D4 no celular: a ficha é a aba inteira e sai pelo "Chat"; fechá-la deixaria a tela vazia.
  const fullPane = useViewportLayout() === "mobile" && d4;
  const StageSlot = d4 ? InboxDealStageD4 : InboxDealStageSlot;
  const DealTags = d4 ? DealTagsD4 : DealTagsTray;

  const router = useRouter();
  // Nova interface: ⋯ do cartão azul — abre a página do negócio (mesma rota do Pipeline).
  const dealMenu = (d: { id: string; number: number | null; title: string }) =>
    d4 ? (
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
        ]}
      />
    ) : undefined;

  // Injeta funnelSegments + stageDropdownSlot + assigneeSlot apenas no primeiro deal.
  const dealsWithSlots = (contactAsideView.deals ?? []).map((d, idx) => {
    if (idx !== 0) return { ...d, menuSlot: dealMenu(d) };
    const dealOwnerSlot = firstDealId ? (
        <InboxDealOwnerSlot
          dealId={firstDealId}
          dealDetail={firstDealDetail}
          pipelineId={firstDealPipelineId}
          conversationId={conversationId}
          conversationAssigneeId={conversationAssigneeId}
          confirmDialog={confirmDialog}
        />
      ) : undefined;

    return {
      ...d,
      menuSlot: dealMenu(d),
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

  return (
    <ContactAside
      contact={contactAsideViewWithSlots}
      headerActionsNode={undefined}
      tagsNode={
        <ConversationTagsTray conversationId={conversationId} tags={conversationTags} />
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
            currentTags={(contactTags ?? []).map((t) =>
              (t as unknown as { tag?: { id: string; name: string; color: string | null } }).tag
                ?? (t as unknown as { id: string; name: string; color: string | null })
            )}
          />
        ) : null
      }
      collapsed={fullPane ? false : collapsed}
      onToggleCollapse={fullPane ? undefined : onToggleCollapse}
      channel={conversationChannel}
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
