/**
 * Estrutura da barra lateral na nova interface (D4): todo item do catálogo tem
 * lugar, nada se perde ao filtrar, a ordem respeita a pessoa e a rota acende
 * um item só.
 */
import { describe, expect, it } from "vitest";

import {
  activeRailKey,
  buildRailStructure,
  hasOwnSidebarOrder,
  RAIL_EXTRAS,
  RAIL_GROUPS,
  RAIL_PRIMARY_KEYS,
  sortByRailOrder,
  visibleRailExtras,
  type RailLink,
  type RailStructure,
} from "@/lib/nav-rail-structure";
import {
  filterVisibleNavItems,
  resolveSidebarItems,
  SIDEBAR_CATALOG,
  toNavItems,
  type ResolvedSidebarItem,
  type SidebarItemPreference,
} from "@/lib/sidebar-catalog";

const ALL_CATALOG = resolveSidebarItems(null);
const CAMPAIGNS = RAIL_EXTRAS.find((e) => e.key === "campaigns")!;
const AI_AGENTS = RAIL_EXTRAS.find((e) => e.key === "ai-agents")!;

const keysOf = (s: RailStructure) => [...s.primary, ...s.groups.flatMap((g) => g.links)].map((l) => l.key);
const groupKeys = (s: RailStructure, id: string) => s.groups.find((g) => g.id === id)?.links.map((l) => l.key);

/** Menu como a barra monta: preferência + permissão. */
const visible = (
  pref: SidebarItemPreference[] | null,
  viewer: Parameters<typeof filterVisibleNavItems>[1],
): ResolvedSidebarItem[] => filterVisibleNavItems(toNavItems(pref), viewer);

describe("lugar de cada item", () => {
  const placed = [...RAIL_PRIMARY_KEYS, ...RAIL_GROUPS.flatMap((g) => g.keys)];

  it("toda chave do catálogo tem lugar explícito (primária ou grupo)", () => {
    for (const item of SIDEBAR_CATALOG) expect(placed, item.key).toContain(item.key);
  });

  it("nenhuma chave aparece em dois lugares", () => {
    expect(new Set(placed).size).toBe(placed.length);
  });

  it("as chaves dos grupos existem no catálogo ou nos extras", () => {
    const known = new Set([...SIDEBAR_CATALOG.map((i) => i.key), ...RAIL_EXTRAS.map((e) => e.key)]);
    for (const key of RAIL_GROUPS.flatMap((g) => g.keys)) expect(known.has(key), key).toBe(true);
    for (const key of RAIL_PRIMARY_KEYS) expect(known.has(key), key).toBe(true);
  });

  it("extras não colidem com chaves do catálogo", () => {
    const catalog = new Set(SIDEBAR_CATALOG.map((i) => i.key));
    for (const e of RAIL_EXTRAS) expect(catalog.has(e.key), e.key).toBe(false);
  });
});

describe("buildRailStructure", () => {
  it("nunca perde item: catálogo inteiro mais extras", () => {
    const s = buildRailStructure(ALL_CATALOG, [CAMPAIGNS, AI_AGENTS]);
    expect(keysOf(s).sort()).toEqual([...ALL_CATALOG.map((i) => i.key), "campaigns", "ai-agents"].sort());
  });

  it("não perde item em nenhum subconjunto (cada item sozinho e todos menos um)", () => {
    for (const item of ALL_CATALOG) {
      expect(keysOf(buildRailStructure([item]))).toEqual([item.key]);
      const rest = ALL_CATALOG.filter((i) => i.key !== item.key);
      expect(keysOf(buildRailStructure(rest)).sort()).toEqual(rest.map((i) => i.key).sort());
    }
  });

  it("item desconhecido cai no fim do Mais", () => {
    const novo: ResolvedSidebarItem = { ...ALL_CATALOG[0], key: "novo-item", href: "/novo-item", title: "Novo" };
    const s = buildRailStructure([novo, ...ALL_CATALOG.filter((i) => i.key === "logs")]);
    expect(s.primary).toEqual([]);
    expect(s.groups.map((g) => g.id)).toEqual(["more"]);
    expect(groupKeys(s, "more")).toEqual(["logs", "novo-item"]);
  });

  it("grupo sem item some", () => {
    const s = buildRailStructure(ALL_CATALOG.filter((i) => RAIL_PRIMARY_KEYS.includes(i.key)));
    expect(s.groups).toEqual([]);
    expect(buildRailStructure([]).groups).toEqual([]);
    expect(buildRailStructure([]).primary).toEqual([]);
  });

  it("um grupo só: o Mais", () => {
    const s = buildRailStructure(ALL_CATALOG, [CAMPAIGNS, AI_AGENTS]);
    expect(s.groups.map((g) => g.id)).toEqual(["more"]);
  });

  it("sem personalização usa a ordem da estrutura", () => {
    const s = buildRailStructure(ALL_CATALOG, [CAMPAIGNS, AI_AGENTS]);
    expect(s.primary.map((l) => l.title)).toEqual(["Dashboard", "Pipeline", "Inbox", "Contatos", "Tarefas", "Bwipo Chat", "Automações"]);
    expect(groupKeys(s, "more")).toEqual(["companies", "email", "bwipo-keeps", "campaigns", "ai-agents", "demands", "distribution", "logs", "whatsapp-groups", "widgets"]);
  });

  it("com ordem salva, respeita a da pessoa dentro da zona", () => {
    // Contatos antes de Pipeline; Integrações antes de E-mail; Logs antes de Empresas.
    const order = ["contacts", "dashboard", "pipeline", "inbox", "activities", "team-chat", "automations", "widgets", "bwipo-keeps", "email", "logs", "demands", "companies"];
    const pref = order.map((key, i) => ({ key, enabled: true, order: i + 1 }));
    const s = buildRailStructure(visible(pref, { role: "ADMIN", permissions: ["*"] }), [CAMPAIGNS], true);
    expect(s.primary.map((l) => l.key)).toEqual(["contacts", "dashboard", "pipeline", "inbox", "activities", "team-chat", "automations"]);
    expect(groupKeys(s, "more")?.filter((k) => ["widgets", "bwipo-keeps", "email"].includes(k))).toEqual(["widgets", "bwipo-keeps", "email"]);
    expect(groupKeys(s, "more")?.filter((k) => ["logs", "demands", "companies"].includes(k))).toEqual(["logs", "demands", "companies"]);
  });

  it("os extras ficam no lugar da estrutura mesmo com ordem salva", () => {
    const order = ["logs", "email", "companies"]; // inverte a ordem dentro do Mais
    const pref = order.map((key, i) => ({ key, enabled: true, order: i + 1 }));
    const s = buildRailStructure(visible(pref, { role: "ADMIN", permissions: ["*"] }), [CAMPAIGNS], true);
    const more = groupKeys(s, "more")!;
    expect(more.slice(0, 3)).toEqual(["logs", "email", "companies"]);
    expect(more[3]).toBe("campaigns");
  });
});

describe("hasOwnSidebarOrder", () => {
  // O que o backend devolve a quem nunca mexeu: a lista inteira, na ordem dele.
  const BACKEND = ["dashboard", "pipeline", "contacts", "companies", "inbox", "activities", "automations", "campaigns", "distribution", "logs", "widgets", "job-openings", "demands", "team-chat", "bwipo-keeps", "whatsapp-groups"];
  const prefs = (keys: string[]) => keys.map((key, i) => ({ key, enabled: true, order: i + 1 }));

  it("lista do backend sem personalização = ordem da estrutura", () => {
    const p = prefs(BACKEND);
    expect(hasOwnSidebarOrder(p, BACKEND)).toBe(false);
    const s = buildRailStructure(visible(p, { role: "ADMIN", permissions: ["*"] }), [], hasOwnSidebarOrder(p, BACKEND));
    expect(s.primary.map((l) => l.key)).toEqual([...RAIL_PRIMARY_KEYS]);
    expect(groupKeys(s, "more")).toEqual(["companies", "email", "bwipo-keeps", "demands", "distribution", "logs", "whatsapp-groups", "widgets"]);
  });

  it("sem preferência, ou na ordem do catálogo daqui, também não é escolha", () => {
    expect(hasOwnSidebarOrder(undefined)).toBe(false);
    expect(hasOwnSidebarOrder(prefs(SIDEBAR_CATALOG.map((i) => i.key)), BACKEND)).toBe(false);
  });

  it("subir Contatos acima de Inbox no Perfil vale, e o resto não sai do lugar", () => {
    const shown = sortByRailOrder(prefs(BACKEND)).map((i) => i.key).filter((k) => k !== "contacts");
    shown.splice(shown.indexOf("inbox"), 0, "contacts");
    const p = prefs(shown);
    expect(hasOwnSidebarOrder(p, BACKEND)).toBe(true);
    const s = buildRailStructure(visible(p, { role: "ADMIN", permissions: ["*"] }), [], true);
    expect(s.primary.map((l) => l.key)).toEqual(["dashboard", "pipeline", "contacts", "inbox", "activities", "team-chat", "automations"]);
    expect(groupKeys(s, "more")?.slice(0, 2)).toEqual(["companies", "bwipo-keeps"]);
  });
});

describe("filtros de verdade (preferência e permissão)", () => {
  it("item oculto pela pessoa não aparece", () => {
    const pref = [{ key: "email", enabled: false, order: 1 }, { key: "logs", enabled: false, order: 2 }];
    const s = buildRailStructure(visible(pref, { role: "ADMIN", permissions: ["*"] }));
    expect(keysOf(s)).not.toContain("email");
    expect(keysOf(s)).not.toContain("logs");
    expect(keysOf(s)).toContain("widgets");
  });

  it("item travado (Dashboard) não some mesmo com enabled:false", () => {
    const pref = [{ key: "dashboard", enabled: false, order: 1 }];
    expect(buildRailStructure(visible(pref, { role: "ADMIN", permissions: ["*"] })).primary.map((l) => l.key)).toContain("dashboard");
  });

  it("perfil \"*\": vê o catálogo inteiro", () => {
    const s = buildRailStructure(visible(null, { role: "MEMBER", permissions: ["*"] }));
    expect(keysOf(s).sort()).toEqual(ALL_CATALOG.map((i) => i.key).sort());
  });

  it("gestor com vários nav:*: só os liberados", () => {
    const permissions = ["nav:dashboard", "nav:pipeline", "nav:inbox", "nav:contacts", "nav:activities", "nav:automations", "nav:companies", "nav:email"];
    const s = buildRailStructure(visible(null, { role: "MANAGER", permissions }));
    expect(s.primary.map((l) => l.key)).toEqual(["dashboard", "pipeline", "inbox", "contacts", "activities", "automations"]);
    expect(s.groups.map((g) => g.id)).toEqual(["more"]);
    expect(groupKeys(s, "more")).toEqual(["companies", "email"]);
  });

  it("consultor só com as cinco telas da operação: sem Mais de destinos", () => {
    const permissions = ["nav:dashboard", "nav:pipeline", "nav:inbox", "nav:contacts", "nav:activities"];
    const s = buildRailStructure(visible(null, { role: "MEMBER", permissions }));
    expect(s.primary.map((l) => l.key)).toEqual(["dashboard", "pipeline", "inbox", "contacts", "activities"]);
    expect(s.groups).toEqual([]);
  });

  it("permissões ainda não carregadas: papel MEMBER não vê o que é de ADMIN/MANAGER", () => {
    const s = buildRailStructure(visible(null, { role: "MEMBER" }));
    expect(keysOf(s)).not.toContain("automations");
    expect(keysOf(s)).not.toContain("logs");
    expect(keysOf(s)).not.toContain("distribution");
  });
});

describe("visibleRailExtras", () => {
  const all = (v: Parameters<typeof visibleRailExtras>[0]) => visibleRailExtras(v).map((l) => l.title);
  // Relatórios vale para todo logado (teste próprio abaixo); os outros testes olham só os extras com permissão.
  const keys = (v: Parameters<typeof visibleRailExtras>[0]) => all(v).filter((t) => t !== "Relatórios");

  it("sem permissões carregadas, nada", () => {
    expect(keys({})).toEqual([]);
    expect(keys({ permissions: undefined, activeWidgetSlugs: ["ai_agents"] })).toEqual([]);
  });

  it("campaign:view libera Campanhas", () => {
    expect(keys({ permissions: ["campaign:view"] })).toEqual(["Campanhas"]);
    expect(keys({ permissions: ["campaign:*"] })).toEqual(["Campanhas"]);
    expect(keys({ permissions: ["nav:campaigns"] })).toEqual([]);
  });

  it("settings:ai sem o widget não mostra Agentes de IA; com o widget mostra", () => {
    expect(keys({ permissions: ["settings:ai"] })).toEqual([]);
    expect(keys({ permissions: ["settings:ai"], activeWidgetSlugs: [] })).toEqual([]);
    expect(keys({ permissions: ["settings:ai"], activeWidgetSlugs: ["ai_agents"] })).toEqual(["Agentes de IA"]);
  });

  it("super-admin ainda exige o widget", () => {
    expect(all({ isSuperAdmin: true })).toEqual(["Campanhas", "Relatórios"]);
    expect(all({ isSuperAdmin: true, activeWidgetSlugs: ["ai_agents"] })).toEqual(["Campanhas", "Relatórios", "Agentes de IA"]);
  });

  it("Relatórios: aberto a todo logado (como a rota /reports); Ligações: widget calls_history + nav:widgets", () => {
    expect(all({ permissions: ["*"] })).toEqual(["Campanhas", "Relatórios"]);
    expect(all({ role: "MEMBER", permissions: [] })).toEqual(["Relatórios"]);
    expect(all({ role: "MANAGER", permissions: ["nav:widgets"], activeWidgetSlugs: ["calls_history"] })).toEqual(["Relatórios", "Ligações"]);
    expect(all({ role: "MEMBER", permissions: [], activeWidgetSlugs: ["calls_history"] })).toEqual(["Relatórios"]);
  });

  it("\"*\" libera os dois (com o widget)", () => {
    expect(keys({ permissions: ["*"], activeWidgetSlugs: ["ai_agents"] })).toEqual(["Campanhas", "Agentes de IA"]);
  });

  it("preferência campaigns enabled:false esconde; enabled:true não atrapalha", () => {
    expect(keys({ permissions: ["campaign:view"], prefs: [{ key: "campaigns", enabled: false, order: 1 }] })).toEqual([]);
    expect(keys({ permissions: ["campaign:view"], prefs: [{ key: "campaigns", enabled: true, order: 1 }] })).toEqual(["Campanhas"]);
    expect(all({ isSuperAdmin: true, prefs: [{ key: "campaigns", enabled: false, order: 1 }] })).toEqual(["Relatórios"]);
  });
});

describe("activeRailKey", () => {
  const everything = buildRailStructure(ALL_CATALOG, [CAMPAIGNS, AI_AGENTS]);
  const links = [...everything.primary, ...everything.groups.flatMap((g) => g.links)];
  const without = (...drop: string[]) => links.filter((l) => !drop.includes(l.key));

  it("rota exata e subrotas acendem o dono", () => {
    expect(activeRailKey("/pipeline", links)).toBe("pipeline");
    expect(activeRailKey("/pipeline/flow", links)).toBe("pipeline");
    expect(activeRailKey("/contacts/123", links)).toBe("contacts");
    expect(activeRailKey("/bwipo-keeps", links)).toBe("bwipo-keeps");
  });

  it("a rota mais específica vence: /widgets/distribution não acende Integrações", () => {
    expect(activeRailKey("/widgets/distribution", links)).toBe("distribution");
    expect(activeRailKey("/widgets/distribution/regras", links)).toBe("distribution");
    expect(activeRailKey("/widgets", links)).toBe("widgets");
    expect(activeRailKey("/widgets/calls", links)).toBe("widgets");
  });

  it("sem Distribuição, /widgets/distribution acende Integrações", () => {
    expect(activeRailKey("/widgets/distribution", without("distribution"))).toBe("widgets");
  });

  it("/campaigns acende Campanhas e, sem ele, Automações", () => {
    expect(activeRailKey("/campaigns", links)).toBe("campaigns");
    expect(activeRailKey("/campaigns/segments", links)).toBe("campaigns");
    expect(activeRailKey("/campaigns/segments", without("campaigns"))).toBe("automations");
    expect(activeRailKey("/campaigns", without("campaigns", "automations"))).toBeNull();
  });

  it("/ai-agents-v2 acende Agentes de IA e, sem ele, Integrações", () => {
    expect(activeRailKey("/ai-agents-v2/x", links)).toBe("ai-agents");
    expect(activeRailKey("/ai-agents-v2", links)).toBe("ai-agents");
    expect(activeRailKey("/ai-agents-v2/x", without("ai-agents"))).toBe("widgets");
  });

  it("rota sem dono não acende nada", () => {
    expect(activeRailKey("/settings/profile", links)).toBeNull();
    expect(activeRailKey("/", links)).toBeNull();
    expect(activeRailKey("/pipeline", [])).toBeNull();
  });

  it("prefixo parecido não conta: /pipelinex não acende Pipeline", () => {
    expect(activeRailKey("/pipelinex", links)).toBeNull();
    expect(activeRailKey("/contacts-old/1", links)).toBeNull();
    expect(activeRailKey("/campaignsx", links)).toBeNull();
  });
});
