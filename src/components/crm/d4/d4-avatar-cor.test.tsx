import * as fs from "node:fs";
import * as path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { D4Avatar } from "./d4-avatar";
import { D4OwnerPill } from "./d4-deal-pieces";

/**
 * Regra: pessoa da equipe tem a cor do avatar calculada pelo NOME, para ser a
 * mesma em todas as telas. `seed` é só para quem não é da equipe.
 */
const av = (node: React.ReactElement) => /data-av="(\d)"/.exec(renderToStaticMarkup(node))?.[1];

const SRC = path.resolve(__dirname, "../../..");
function tsxFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return e.name === "__tests__" ? [] : tsxFiles(p);
    return p.endsWith(".tsx") && !p.endsWith(".test.tsx") ? [p] : [];
  });
}

/** Quem pode passar `seed`, e com qual valor. Chamada nova aqui é decisão, não descuido. */
const PODE_PASSAR_SEED = [
  // contatos e empresas
  "app/(app)/companies/_components/company-cards-d4.tsx: c.id",
  "app/(app)/companies/client-page.tsx: c.id",
  "app/(app)/contacts/[id]/contact-detail-d4.tsx: c.id",
  "app/(app)/contacts/[id]/contact-detail-d4.tsx: c.id",
  "app/(app)/contacts/_components/contact-mobile-cards.tsx: c.id",
  "app/(app)/contacts/client-page.tsx: c.id",
  "components/crm/chat-area.tsx: contact.contactId ?? contact.name",
  "components/crm/contact-aside.tsx: contact.contactId",
  "components/crm/conversation-card-d4.tsx: conversation.contactId ?? name",
  "components/crm/d4/d4-command-palette.tsx: item.avatar.seed",
  "components/crm/deal-card-d4.tsx: deal.contactId ?? deal.name",
  "components/crm/deal-list-table.tsx: d.contactId ?? d.contactName",
  "components/sales-hub/deal-queue-item-d4.tsx: vm.contactId ?? vm.name",
  "features/legacy-v1/campaigns-segments-d4.tsx: ct.id",
  // e-mail, ligação e grupo de WhatsApp
  "app/(app)/grupos-whatsapp/grupos-whatsapp-d4.tsx: member.jid",
  "features/email-v2/components/email-d4.tsx: email.contact?.id ?? email.fromAddress",
  "features/email-v2/components/email-d4.tsx: m.contact?.id ?? m.fromAddress",
  "features/softphone/components/calls-d4.tsx: call.contact?.id ?? call.contactId ?? phone",
  // chat da equipe: id só quando o autor não está na sala (não há nome dele)
  "features/team-chat/message-list.tsx: author ? undefined : (message.authorId ?? authorName)",
  // equipe, ainda por id: arquivo com PR aberto
  "app/(app)/contacts/client-page.tsx: c.assignedTo.id",
];

describe("cor do avatar de pessoa da equipe", () => {
  it("mesmo nome dá a mesma cor no avatar e na pílula de responsável", () => {
    const cor = av(<D4Avatar name="Ana Paula Souza" />);
    expect(cor).toBeDefined();
    expect(av(<D4Avatar name="Ana Paula Souza" size="xs" />)).toBe(cor);
    expect(av(<D4OwnerPill name="Ana Paula Souza" />)).toBe(cor);
    expect(av(<D4OwnerPill trigger name="Ana Paula Souza" />)).toBe(cor);
  });

  it("nenhuma tela passa id de usuário como semente", () => {
    const achados = tsxFiles(SRC).flatMap((file) =>
      [...fs.readFileSync(file, "utf8").matchAll(/<D4(?:Avatar|OwnerPill)\b[^<]*?\/>/g)].flatMap(([tag]) => {
        const seed = /\sseed=\{([^}]*)\}/.exec(tag)?.[1];
        return seed ? [`${path.relative(SRC, file).split(path.sep).join("/")}: ${seed}`] : [];
      }),
    );
    expect(achados.sort()).toEqual([...PODE_PASSAR_SEED].sort());
  });
});
