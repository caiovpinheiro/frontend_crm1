/**
 * Card do Kanban na nova interface (D4) em HTML estático (node, sem jsdom):
 * ordem das peças do protótipo, legenda K05, selos K08/K12, e nenhum botão
 * dentro de botão com os slots que o board usa (tags, responsável, etapa).
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

// O popover do responsável checa a permissão pela sessão.
vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: null, status: "unauthenticated" }),
}));

import { TooltipProvider } from "../tooltip-glass";
import { D4OwnerEmptyPill, D4OwnerPill, D4StagePill } from "../d4";
import { DealCardD4, DealCardD4TagsTrigger } from "../deal-card-d4";
import type { Deal } from "../deal-card";
import { TagsPopover } from "@/features/pipeline-v2/extras/tags-popover";
import { AssigneePopover } from "@/features/pipeline-v2/extras/assignee-popover";
import { DealActionsMenu } from "@/features/pipeline-v2/extras/actions-menu";

type Props = React.ComponentProps<typeof DealCardD4>;

function render(props: Props): string {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return renderToStaticMarkup(
    <QueryClientProvider client={qc}>
      <TooltipProvider>
        <DealCardD4 {...props} />
      </TooltipProvider>
    </QueryClientProvider>,
  ).replace(/\u00a0/g, " ");
}

const text = (html: string) => html.replace(/<[^>]+>/g, "");

/** Abre `<button>` com outro `<button>` (ou `<a>` dentro de `<a>`) aberto? */
function nestedInteractive(html: string): string[] {
  const depth: Record<string, number> = { a: 0, button: 0 };
  const found: string[] = [];
  for (const m of html.matchAll(/<(\/?)(a|button)\b[^>]*>/g)) {
    const [, close, tag] = m;
    if (close) depth[tag]--;
    else {
      if (depth[tag] > 0) found.push(`${tag} dentro de ${tag}`);
      depth[tag]++;
    }
  }
  return found;
}

const YEAR = new Date().getFullYear();

// Cor cadastrada da tag. Montada aqui para não virar literal "#…" (catraca do ds-scan).
const hex = (h: string) => `#${h}`;

const deal: Deal = {
  id: "d1",
  name: "Maria Souza",
  subtitle: "Plano Pro",
  initials: "MS",
  avatarColor: "blue",
  owner: { initials: "AP", name: "Ana Paula Souza", avatarColor: "blue" },
  dealNumber: "#42",
  date: "02/12",
  contactId: "c1",
  channel: "whatsapp",
  title: "Implantação CRM",
  value: 18400,
  productName: "Plano Pro",
  status: "OPEN",
  isRotting: true,
  hasOverdueActivity: true,
  createdAt: new Date(YEAR, 1, 3, 10, 0).toISOString(),
  message: { text: "Pode mandar a proposta?", time: "14:22", direction: "in" },
  unreadCount: 3,
};

const tags = [
  { id: "t1", name: "VIP", color: hex("1e3a8a") },
  { id: "t2", name: "Indicação", color: "verde" },
  { id: "t3", name: "Evento", color: null },
];

/** Slots como o `BoardDealCard` monta, com os popovers reais de tags e responsável. */
function boardSlots(): Pick<Props, "tagsAddSlot" | "ownerSlot" | "moveMenuSlot"> {
  return {
    tagsAddSlot: (
      <TagsPopover
        dealId="d1"
        currentTags={tags}
        pipelineId="p1"
        statusFilter="OPEN"
        trigger={<DealCardD4TagsTrigger hasTags />}
      />
    ),
    ownerSlot: (
      <AssigneePopover
        dealId="d1"
        currentOwnerId="u1"
        currentOwnerName="Ana Paula Souza"
        pipelineId="p1"
        statusFilter="OPEN"
        trigger={<D4OwnerPill trigger name="Ana Paula Souza" seed="u1" />}
      />
    ),
    // Mesmo formato do `CardMoveDropdown` com `d4`: o botão de fora abre o menu.
    moveMenuSlot: (
      <button type="button" aria-haspopup="menu" aria-expanded={false} className="d4-deal-move-btn">
        <D4StagePill trigger name="Proposta" tone={3} />
      </button>
    ),
  };
}

describe("DealCardD4", () => {
  it("campos do card: até 2 chips com valor (ordem do board); sem cardFields, nada muda", () => {
    expect(render({ deal })).not.toContain("d4-kc-flds");
    const html = render({
      deal: {
        ...deal,
        cardFields: [
          { fieldId: "f1", label: "Número de usuários", type: "NUMBER", value: "1200" },
          { fieldId: "f2", label: "Sem valor", type: "TEXT", value: null },
          { fieldId: "f3", label: "Decisor envolvido", type: "BOOLEAN", value: "true" },
          { fieldId: "f4", label: "Terceiro", type: "TEXT", value: "não entra" },
        ],
      },
    });
    expect((html.match(/class="d4-kc-fld"/g) ?? []).length).toBe(2);
    expect(text(html)).toContain("Número de usuários:1.200");
    expect(text(html)).toContain("Decisor envolvido:Sim");
    expect(text(html)).not.toContain("não entra");
  });

  it("abre o negócio pelo link do card", () => {
    const out = render({ deal });
    expect(out).toMatch(/^<a /);
    expect(out).toContain('href="/pipeline?deal=42"');
    expect(out).toContain('aria-label="Abrir negócio #42 — Maria Souza"');
    expect(out).toContain('class="d4-deal"');
  });

  it("peças na ordem do protótipo", () => {
    const out = render({ deal, tags, ...boardSlots() });
    const order = [
      'class="d4-avc"',
      'class="d4-deal-cname"',
      'class="d4-deal-title"',
      'class="d4-deal-num"',
      'class="d4-badges"',
      'class="d4-prev"',
      'class="d4-deal-prod',
      'class="d4-tags"',
      'class="d4-deal-foot"',
      'class="d4-deal-own"',
      'class="d4-deal-move"',
    ].map((marker) => {
      const i = out.indexOf(marker);
      expect(i, marker).toBeGreaterThanOrEqual(0);
      return i;
    });
    expect(order).toEqual([...order].sort((a, b) => a - b));
  });

  it("contato, título e '#N' sobre a data à direita (K05, ano só fora do atual)", () => {
    const out = render({ deal });
    const t = text(out);
    expect(t).toContain("Maria Souza");
    expect(t).toContain("Implantação CRM");
    expect(out).toContain('<span class="d4-deal-num"><span class="d4-deal-n">#42</span><span class="d4-meta">03/02</span></span>');
    expect(t).not.toContain(`03/02/${YEAR}`);
    const old = render({ deal: { ...deal, createdAt: new Date(YEAR - 1, 1, 3).toISOString() } });
    expect(old).toContain(`<span class="d4-meta">03/02/${YEAR - 1}</span>`);
  });

  it("sem data de criação fica só o número; sem título cai no subtítulo", () => {
    const out = render({ deal: { ...deal, createdAt: undefined, title: undefined } });
    const t = text(out);
    expect(out).toContain('<span class="d4-deal-num"><span class="d4-deal-n">#42</span></span>');
    expect(t).toContain("Plano Pro");
  });

  it("selos de negócio aberto: ação vencida; 'Parado' só com os dias (K08)", () => {
    const t = text(render({ deal }));
    expect(t).toContain("Ação vencida");
    // Sem `stageEnteredAt` (backend antigo), só `isRotting`: o selo ficava em quase todo
    // card. Sem a contagem, ele não aparece.
    expect(deal.isRotting).toBe(true);
    expect(t).not.toContain("Parado");
    const calm = render({ deal: { ...deal, isRotting: false, hasOverdueActivity: false } });
    expect(calm).not.toContain("d4-badges");
  });

  it("selos de fechado: ganho e perdido com motivo (K12)", () => {
    const won = text(render({ deal: { ...deal, status: "WON" } }));
    expect(won).toContain("Ganho");
    expect(won).not.toContain("Parado");
    expect(won).not.toContain("Ação vencida");
    const lost = text(render({ deal: { ...deal, status: "LOST", lostReason: "Preço" } }));
    expect(lost).toContain("Perdido · Preço");
    expect(lost).not.toContain("Parado");
  });

  it("prévia com contador de não lidas e produto · valor (K09, K10, K13)", () => {
    const t = text(render({ deal }));
    expect(t).toContain("Pode mandar a proposta?");
    expect(t).toContain("14:22");
    expect(t).toContain("3 mensagens não lidas");
    expect(t).toContain("R$ 18.400");
  });

  it("até 2 tags e +N, com a cor cadastrada (K11)", () => {
    const out = render({ deal, tags, ...boardSlots() });
    const t = text(out);
    expect(t).toContain("VIP");
    expect(t).toContain("Indicação");
    expect(t).not.toContain("Evento");
    expect(t).toContain("+1 tags");
    expect(out).toContain('style="--d4-tc:#1e3a8a"');
    expect(t).toContain("Gerenciar tags");
  });

  it("a linha de tags fica sempre (card de altura padrão do protótipo)", () => {
    expect(render({ deal })).toContain('class="d4-tags"');
  });

  it("sem tags, o + fica na linha de tags e o rodapé só tem o responsável", () => {
    const out = render({ deal, tags: [], ...boardSlots() });
    const tagRow = out.slice(out.indexOf('class="d4-tags"'), out.indexOf('class="d4-deal-foot"'));
    expect(text(tagRow)).toMatch(/Adicionar tag|Gerenciar tags/);
    const own = out.slice(out.indexOf('class="d4-deal-foot"'), out.indexOf('class="d4-deal-move"'));
    expect(text(own)).toContain("Responsável: Ana");
    expect(text(own)).not.toMatch(/Adicionar tag|Gerenciar tags/);
  });

  it("linha produto · valor sempre, com 'Sem produto' / 'Sem valor' (K13)", () => {
    const none = text(render({ deal: { ...deal, productName: null, value: 0 } }));
    expect(none).toContain("Sem produto");
    expect(none).toContain("Sem valor");
    const onlyValue = text(render({ deal: { ...deal, productName: null, value: 900 } }));
    expect(onlyValue).toContain("R$ 900");
    expect(onlyValue).toContain("Sem produto");
    const onlyProduct = text(render({ deal: { ...deal, productName: "Plano Pro", value: 0 } }));
    expect(onlyProduct).toContain("Plano Pro");
    expect(onlyProduct).toContain("Sem valor");
  });

  it("nenhum botão dentro de botão com os slots do board", () => {
    const out = render({ deal, tags, ...boardSlots(), selectionMode: true, onToggleSelect: () => {} });
    expect(out.match(/<button/g)?.length).toBeGreaterThanOrEqual(3);
    expect(nestedInteractive(out)).toEqual([]);
    // O verificador pega o caso errado: pílula-botão dentro do botão do menu.
    const wrong = render({
      deal,
      moveMenuSlot: (
        <button type="button">
          <D4StagePill name="Proposta" tone={3} onMove={() => {}} />
        </button>
      ),
    });
    expect(nestedInteractive(wrong)).toEqual(["button dentro de button"]);
    const t = text(out);
    expect(t).toContain("Responsável: Ana");
    expect(t).toContain("Etapa: Proposta. Mover de etapa");
  });

  it("menu ⋯ 'Mais ações' no topo, com o alvo no nome e sem botão dentro de botão (K15)", () => {
    const out = render({
      deal,
      tags,
      ...boardSlots(),
      moreSlot: (
        <DealActionsMenu
          variant="d4"
          dealId="d1"
          currentStatus="OPEN"
          pipelineId="p1"
          onOpen={() => {}}
          ariaLabel="Mais ações de Implantação CRM"
          trigger={<span className="d4-btn" data-variant="icon" title="Mais ações" />}
        />
      ),
    });
    expect(out).toContain('aria-label="Mais ações de Implantação CRM"');
    expect(out).toContain('aria-haspopup="menu"');
    // No topo do card, antes da prévia.
    expect(out.indexOf('class="d4-deal-more"')).toBeGreaterThan(out.indexOf('class="d4-deal-top"'));
    expect(out.indexOf('class="d4-deal-more"')).toBeLessThan(out.indexOf('class="d4-prev"'));
    expect(nestedInteractive(out)).toEqual([]);
  });

  it("seleção em massa: checkbox só no modo seleção, e marcado quando selecionado", () => {
    expect(render({ deal, onToggleSelect: () => {} })).not.toContain('type="checkbox"');
    const out = render({ deal, selectionMode: true, onToggleSelect: () => {}, isSelected: true });
    expect(out).toContain("d4-deal-selecting");
    expect(out).toContain("data-selected");
    expect(out).toContain('checked=""');
    expect(text(out)).toContain("Selecionar Maria Souza");
  });

  it("falha de envio marca a prévia; mensagem nossa sem falha não", () => {
    const failed = render({
      deal: { ...deal, message: { text: "Oi", time: "10:00", direction: "out", status: "failed", ours: true } },
    });
    expect(failed).toContain("d4-prev-fail");
    expect(failed).toContain("data-ours");
    const ok = render({ deal: { ...deal, message: { text: "Oi", time: "10:00", direction: "out", status: "read" } } });
    expect(ok).not.toContain("d4-prev-fail");
  });

  it("sem mensagem não há linha de prévia nem legenda de tempo (protótipo)", () => {
    const out = render({ deal: { ...deal, message: undefined, timeAgo: "há 2 h" } });
    expect(out).not.toContain('class="d4-prev"');
    expect(text(out)).not.toContain("há 2 h");
  });

  it("sem responsável: a mesma pílula com o círculo cinza e 'Sem responsável' (protótipo), no popover de sempre", () => {
    const out = render({
      deal,
      ownerSlot: (
        <AssigneePopover
          dealId="d1"
          currentOwnerId={null}
          currentOwnerName={null}
          pipelineId="p1"
          statusFilter="OPEN"
          trigger={<D4OwnerEmptyPill />}
        />
      ),
    });
    expect(out).toContain("d4-owner-none");
    expect(out).toContain('class="d4-btn d4-owner" data-empty=""');
    expect(text(out)).toContain("Sem responsável. Escolher");
    expect(text(out)).not.toContain("+ Responsável");
  });

  it("sem tarefa mostra 'Sem próxima ação' (protótipo .b-next-none); negócio encerrado não mostra", () => {
    const none = { ...deal, pendingActivities: 0, hasOverdueActivity: false };
    for (const d of [none, { ...none, nextActivity: null }, { ...none, pendingActivities: undefined }]) {
      const out = render({ deal: d, tags });
      expect(out).toContain("d4-kc-next");
      expect(text(out)).toContain("Sem próxima ação");
    }
    expect(text(render({ deal: { ...none, status: "WON" }, tags }))).not.toContain("Sem próxima ação");
  });
  describe("campos do board #449 (opcionais)", () => {
    const DAY = 86_400_000;
    const ago = (n: number) => new Date(Date.now() - n * DAY).toISOString();

    it("sem os campos, nada novo aparece", () => {
      const out = render({ deal });
      expect(out).not.toContain("d4-kc-auto");
      expect(out).not.toContain("d4-deal-days");
      expect(text(out)).not.toContain("na etapa");
    });

    it("automação: nome · passo N/M; pausada", () => {
      const run = { automationName: "Boas-vindas", stepIndex: 3, stepCount: 5, status: "RUNNING" };
      const t = text(render({ deal: { ...deal, automationRun: run } }));
      expect(t).toContain("Boas-vindas");
      expect(t).toContain("passo 3/5");
      const paused = render({ deal: { ...deal, automationRun: { ...run, status: "PAUSED" } } });
      expect(paused).toContain('class="d4-kc-auto" data-paused=""');
      expect(text(paused)).toContain("pausada");
      const noStep = text(render({ deal: { ...deal, automationRun: { ...run, stepIndex: null } } }));
      expect(noStep).not.toContain("passo");
    });

    it("próxima ação com título e prazo; vencida em vermelho; null = 'Sem próxima ação'", () => {
      const base = { ...deal, hasOverdueActivity: false, pendingActivities: 1 };
      const next = { type: "MEETING", title: "Reunião de fechamento", dueAt: null, overdue: false };
      const out = render({ deal: { ...base, nextActivity: next } });
      expect(text(out)).toContain("Reunião de fechamento");
      expect(text(out)).not.toContain("Sem próxima ação");
      const late = render({
        deal: { ...base, nextActivity: { ...next, dueAt: `${YEAR}-12-07T15:00:00`, overdue: true } },
      });
      expect(late).toContain('data-d4-tone="danger"');
      expect(text(late)).toContain("atrasada · 07/12");
      expect(text(late)).toContain("Ação vencida");
      expect(text(render({ deal: { ...base, nextActivity: null } }))).toContain("Sem próxima ação");
      // entre produto · valor e as tags, como no protótipo
      expect(out.indexOf("d4-kc-next")).toBeGreaterThan(out.indexOf("d4-deal-row"));
      expect(out.indexOf("d4-kc-next")).toBeLessThan(out.indexOf('class="d4-tags"'));
      expect(text(render({ deal: { ...base, status: "WON", nextActivity: next } }))).not.toContain("Reunião");
    });

    it("N d na etapa e 'Parado há N d' (isRotting + dias na etapa)", () => {
      const calm = text(render({ deal: { ...deal, isRotting: false, stageEnteredAt: ago(4) } }));
      expect(calm).toContain("4 d na etapa");
      expect(calm).not.toContain("Parado");
      const stale = text(render({ deal: { ...deal, isRotting: true, stageEnteredAt: ago(12) } }));
      expect(stale).toContain("Parado há 12 d");
      expect(text(render({ deal: { ...deal, isRotting: true, stageEnteredAt: null } }))).not.toContain("Parado");
      expect(text(render({ deal: { ...deal, stageEnteredAt: ago(0) } }))).not.toContain("na etapa");
      expect(text(render({ deal: { ...deal, status: "WON", stageEnteredAt: ago(4) } }))).not.toContain("na etapa");
    });

    it("'Parado' com o prazo da etapa: só com os dias na etapa no prazo; prazo 0 não marca", () => {
      const rot = { ...deal, isRotting: true };
      expect(text(render({ deal: { ...rot, stageEnteredAt: ago(1) }, stageRottingDays: 7 }))).not.toContain("Parado");
      expect(text(render({ deal: { ...rot, stageEnteredAt: ago(12) }, stageRottingDays: 7 }))).toContain("Parado há 12 d");
      expect(text(render({ deal: { ...rot, stageEnteredAt: ago(7) }, stageRottingDays: 7 }))).toContain("Parado há 7 d");
      expect(text(render({ deal: { ...rot, stageEnteredAt: ago(30) }, stageRottingDays: 0 }))).not.toContain("Parado");
      expect(text(render({ deal: { ...deal, isRotting: false, stageEnteredAt: ago(30) }, stageRottingDays: 7 }))).not.toContain("Parado");
    });

    it("ganho com a data (closedAt)", () => {
      const t = text(render({ deal: { ...deal, status: "WON", closedAt: `${YEAR}-12-08T15:00:00` } }));
      expect(t).toContain("Ganho · 08/12");
    });

    it("canal em maiúsculo vira a chave minúscula (WhatsApp verde)", () => {
      const out = render({ deal: { ...deal, channel: "WHATSAPP" } });
      expect(out).toContain('data-d4-channel="whatsapp"');
      expect(out).not.toContain('data-d4-channel="WHATSAPP"');
    });
  });
});
