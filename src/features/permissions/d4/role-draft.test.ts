import { describe, expect, it } from "vitest";
import { friendlyCatalog } from "./catalog-text";

import type { PermissionsCatalog, RoleSummary } from "../types";
import {
  CELL_IDS,
  MODULES,
  buildCreate,
  buildUpdate,
  buildVisibility,
  catalogKeysOf,
  cellChanges,
  cellKey,
  funnelOf,
  hasKey,
  isDirty,
  lossesOf,
  lossLine,
  menuGaps,
  peopleCount,
  peopleNames,
  reachOf,
  roleErrorText,
  rowChanges,
  samePermissions,
  setKeys,
  withEdit,
  type RoleEdits,
} from "./role-draft";

const res = (resource: string, ...actions: string[]) => ({
  resource,
  label: resource,
  actions: actions.map((action) => ({ action, label: action })),
});

const CATALOG: PermissionsCatalog = {
  resources: [
    res("contact", "view", "create", "edit", "delete", "export", "import", "merge", "bulk_edit"),
    res("company", "view", "create", "edit", "delete"),
    res("deal", "view", "create", "edit", "delete", "transfer_owner", "change_stage"),
    res("conversation", "view", "claim", "delete_messages"),
    res("inbox", "tab:todos", "tab:entrada"),
    res("automation", "view", "create", "edit", "publish", "delete"),
    res("ai_agent", "view", "create", "edit", "delete"),
    res("campaign", "view", "create", "edit", "send"),
    res("task", "view", "create", "edit", "delete"),
    res("report", "view", "export"),
    res("settings", "billing", "team"),
    res("nav", "dashboard", "contacts", "calls", "campaigns"),
  ],
};
const KEYS = catalogKeysOf(CATALOG);

const role = (over: Partial<RoleSummary>): RoleSummary => ({
  id: "r",
  name: "Papel",
  systemPreset: null,
  isSystem: false,
  description: "Texto",
  permissions: ["deal:view"],
  sharedInbox: false,
  mediaAccess: false,
  seeTeam: true,
  seeUnassigned: true,
  stageGrants: [],
  pipelineGrants: [],
  fieldGrants: [],
  sidebarItems: null,
  ...over,
});

/** Papéis de exemplo, inclusive com o que a tela não mostra. */
const ROLES: RoleSummary[] = [
  role({ id: "admin", name: "ADMIN", systemPreset: "ADMIN", isSystem: true, permissions: ["*"] }),
  role({
    id: "manager",
    name: "MANAGER",
    systemPreset: "MANAGER",
    isSystem: true,
    permissions: ["nav:calls", "deal:view", "settings:team", "contact:*", "antiga:desconhecida", "inbox:tab:todos"],
    pipelineGrants: [{ pipelineId: "p1", canView: false }],
  }),
  role({
    id: "member",
    name: "MEMBER",
    systemPreset: "MEMBER",
    isSystem: true,
    description: null,
    // Formato antigo: a lista diz o que o papel VÊ.
    stageGrants: [
      { stageId: "s1", canView: true, canEdit: false },
      { stageId: "s2", canView: true, canEdit: true },
    ],
  }),
  role({
    id: "custom",
    name: "Financeiro",
    permissions: ["report:export", "nav:contacts", "report:view", "settings:billing"],
    stageGrants: [{ stageId: "s3", canView: false, canEdit: false }],
    fieldGrants: [{ entity: "deal", fieldKey: "margem", canView: false, canEdit: false }],
    sidebarItems: [
      { key: "inbox", enabled: false, order: 7 },
      { key: "chave-antiga", enabled: true, order: 3 },
    ],
  }),
  role({ id: "vazio", name: "Vazio", permissions: [], description: null }),
];

describe("salvar sem mexer", () => {
  it.each(ROLES.map((r) => [r.id, r] as const))("%s: o pedido é igual ao que foi carregado", (_, r) => {
    const p = buildUpdate(r, {});
    for (const k of ["permissions", "sidebarItems", "sharedInbox", "mediaAccess", "stageGrants", "pipelineGrants", "fieldGrants"] as const)
      expect(p[k]).toEqual(r[k]);
    if (r.isSystem) {
      expect(p).not.toHaveProperty("name");
      expect(p).not.toHaveProperty("seeTeam");
    } else {
      expect(p.name).toBe(r.name);
      expect(p.description ?? null).toBe(r.description);
      expect([p.seeTeam, p.seeUnassigned]).toEqual([r.seeTeam, r.seeUnassigned]);
    }
    expect(buildVisibility(r, {}, reachOf(r, { visibility: { MANAGER: "all" }, unassigned: { MANAGER: true } }))).toBeNull();
  });
});

describe("ligar ou desligar uma permissão não toca nas outras", () => {
  const cells = MODULES.flatMap((m) => CELL_IDS.map((c) => cellKey(m, c, new Set(KEYS))).filter((k): k is string => !!k));

  it("a tabela só usa permissões que existem, sem repetir", () => {
    expect(new Set(cells).size).toBe(cells.length);
    expect(cells).toContain("conversation:delete_messages");
  });

  it.each(ROLES.filter((r) => r.id !== "admin").map((r) => [r.id, r] as const))("%s", (_, r) => {
    for (const key of cells) {
      const on = !hasKey(r.permissions, key);
      const next = buildUpdate(r, { permissions: setKeys(r.permissions, { [key]: on }, KEYS) });
      const changed = [...new Set([...KEYS, "antiga:desconhecida"])].filter(
        (k) => hasKey(r.permissions, k) !== hasKey(next.permissions, k),
      );
      expect(changed).toEqual([key]);
      expect({ ...next, permissions: null }).toEqual({ ...buildUpdate(r, {}), permissions: null });
    }
  });

  it("não troca a ordem do que fica", () => {
    expect(setKeys(["b:x", "a:y", "c:z"], { "a:y": false, "d:w": true }, [])).toEqual(["b:x", "c:z", "d:w"]);
  });

  it("curinga só abre quando algo dele é desligado, e voltar atrás não deixa rascunho", () => {
    expect(setKeys(["contact:*"], { "contact:view": true }, KEYS)).toEqual(["contact:*"]);
    const off = setKeys(["contact:*"], { "contact:view": false }, KEYS);
    expect(off).not.toContain("contact:*");
    expect(off).toHaveLength(7);
    const back = setKeys(off, { "contact:view": true }, KEYS);
    expect(samePermissions(["contact:*"], back, KEYS)).toBe(true);
    const edits: RoleEdits = withEdit({ permissions: off }, "permissions", back, true);
    expect(isDirty(edits)).toBe(false);
  });
});

describe("clique numa célula (protótipo): ação liga Ver, tirar Ver limpa a linha", () => {
  const SET = new Set(KEYS);
  const mod = (id: string) => MODULES.find((m) => m.id === id)!;
  /** Permissões que mudaram de verdade, com o novo valor. */
  const diff = (before: readonly string[], after: readonly string[]) =>
    Object.fromEntries(
      [...new Set([...KEYS, ...before, ...after])]
        .filter((k) => !k.endsWith("*") && hasKey(before, k) !== hasKey(after, k))
        .map((k) => [k, hasKey(after, k)]),
    );
  const click = (list: readonly string[], id: string, cell: (typeof CELL_IDS)[number], on: boolean) =>
    setKeys(list, cellChanges(mod(id), cell, on, SET), KEYS);
  /** O que a tabela não mostra e outros módulos: nunca pode mudar. */
  const HIDDEN = ["nav:contacts", "settings:billing", "contact:merge", "contact:import", "antiga:desconhecida", "deal:transfer_owner", "conversation:claim", "report:view"];

  const live = MODULES.flatMap((m) => CELL_IDS.filter((c) => cellKey(m, c, SET)).map((c) => [m.id, c] as const));

  it.each(live)("%s/%s: marcar liga só a célula e o Ver do módulo", (id, c) => {
    const m = mod(id);
    const before = HIDDEN.filter((k) => k !== m.cells.v);
    expect(diff(before, click(before, id, c, true))).toEqual({ [m.cells.v!]: true, [m.cells[c]!]: true });
  });

  it.each(MODULES.filter((m) => cellKey(m, "v", SET)).map((m) => [m.id, m] as const))(
    "%s: desmarcar Ver limpa só as células ligadas do módulo",
    (id, m) => {
      const own = CELL_IDS.map((c) => cellKey(m, c, SET)).filter((k): k is string => !!k);
      const others = KEYS.filter((k) => !own.includes(k));
      const before = ["antiga:desconhecida", ...KEYS];
      const after = click(before, id, "v", false);
      expect(diff(before, after)).toEqual(Object.fromEntries(own.map((k) => [k, false])));
      expect(after).toEqual(["antiga:desconhecida", ...others]);
    },
  );

  it("desmarcar outra ação muda só ela, mesmo que Ver já viesse desligado", () => {
    expect(diff(["contact:edit", "contact:export"], click(["contact:edit", "contact:export"], "contatos", "x", false))).toEqual({
      "contact:export": false,
    });
    expect(diff(["contact:view", "contact:edit"], click(["contact:view", "contact:edit"], "contatos", "e", false))).toEqual({
      "contact:edit": false,
    });
  });

  it("curinga do módulo: tirar Ver mantém as ações que a tabela não mostra", () => {
    const after = click(["contact:*", "deal:*"], "contatos", "v", false);
    expect(after).toEqual(["deal:*", "contact:import", "contact:merge", "contact:bulk_edit"]);
  });

  it("célula desligada não muda nada, e o que o servidor não conhece fica como veio", () => {
    expect(cellChanges(mod("inbox"), "c", true, SET)).toEqual({});
    // Módulos que o servidor não controla não estão na tabela.
    expect(MODULES.some((m) => ["config", "faturamento"].includes(m.id))).toBe(false);
    // O papel guarda uma permissão da tabela que o servidor deixou de oferecer: a célula aparece desligada.
    const semExportar = new Set(KEYS.filter((k) => k !== "contact:export"));
    expect(cellChanges(mod("contatos"), "v", false, semExportar)).not.toHaveProperty("contact:export");
    const semVer = new Set(KEYS.filter((k) => k !== "contact:view"));
    expect(cellChanges(mod("contatos"), "e", true, semVer)).toEqual({ "contact:edit": true });
  });

  it.each(MODULES.map((m) => [m.id, m] as const))("%s: Tudo e Limpar batem com o efeito das células", (id, m) => {
    const own = CELL_IDS.filter((c) => cellKey(m, c, SET));
    const all = setKeys(HIDDEN, rowChanges(m, true, SET), KEYS);
    // Tudo = marcar uma a uma; Limpar = desmarcar Ver.
    expect(samePermissions(all, own.reduce<string[]>((l, c) => click(l, id, c, true), HIDDEN), KEYS)).toBe(true);
    const none = setKeys(all, rowChanges(m, false, SET), KEYS);
    expect(none).toEqual(click(all, id, "v", false));
    expect(none).toEqual(HIDDEN.filter((k) => !own.some((c) => m.cells[c] === k)));
  });
});

describe("funis e alcance", () => {
  const pipes = [{ id: "p1", name: "Vendas", stages: ["s1", "s2", "s3"].map((id) => ({ id, name: id })) }];

  it("lê o formato antigo só com os funis carregados", () => {
    const member = ROLES[2]!;
    expect(funnelOf(member, undefined)).toBeNull();
    expect(funnelOf(member, pipes)).toEqual({ pipelineHidden: [], stageHidden: ["s3"] });
  });

  it("mexer nos funis mantém as etapas que o papel edita", () => {
    const p = buildUpdate(ROLES[2]!, { funnel: { pipelineHidden: ["p1"], stageHidden: ["s3"] } });
    expect(p.stageGrants).toEqual([
      { stageId: "s3", canView: false, canEdit: false },
      { stageId: "s2", canView: true, canEdit: true },
    ]);
    expect(p.pipelineGrants).toEqual([{ pipelineId: "p1", canView: false }]);
  });

  it("papel padrão grava o alcance na organização; personalizado, no papel", () => {
    const org = { visibility: { MEMBER: "own" as const }, unassigned: { MEMBER: true } };
    const member = ROLES[2]!;
    expect(buildVisibility(member, { all: true }, reachOf(member, org))).toEqual({
      visibility: { MEMBER: "all" },
      unassigned: { MEMBER: true },
    });
    expect(buildUpdate(ROLES[3]!, { all: false }).seeTeam).toBe(false);
    expect(reachOf(member, undefined)).toEqual({ all: null, unassigned: null });
  });
});

describe("criar", () => {
  it("em branco não tem permissão; cópia leva o que está salvo", () => {
    expect(buildCreate(" Novo ", "", null, null, KEYS)).toMatchObject({ name: "Novo", permissions: [], seeTeam: false, sidebarItems: null });
    const custom = ROLES[3]!;
    expect(buildCreate("X", "", custom, reachOf(custom, undefined), KEYS)).toMatchObject({
      permissions: custom.permissions,
      stageGrants: custom.stageGrants,
      fieldGrants: custom.fieldGrants,
      sidebarItems: custom.sidebarItems,
      seeTeam: true,
      sharedInbox: false,
    });
    expect(buildCreate("X", "", ROLES[0]!, reachOf(ROLES[0]!, undefined), KEYS).permissions).toEqual(KEYS);
  });
});

describe("avisos", () => {
  it("menu: só fala do que a pessoa acabou de mudar", () => {
    expect(menuGaps(["contact:view"], ["contact:view"], KEYS)).toEqual({});
    expect(menuGaps(["contact:view"], ["contact:view", "campaign:view"], KEYS)).toEqual({ "nav:campaigns": true });
    expect(menuGaps(["contact:view", "nav:contacts", "task:view"], ["nav:contacts", "task:view"], KEYS)).toEqual({ "nav:contacts": false });
  });

  it("lista o que se perde por módulo", () => {
    const r = role({ permissions: ["contact:view", "contact:export", "report:view", "deal:transfer_owner"] });
    const losses = lossesOf({
      role: r,
      edits: { permissions: ["contact:view"], all: false },
      reach: reachOf(r, undefined),
      catalog: CATALOG,
      pipelines: [],
    });
    expect(losses).toEqual([
      { where: "Contatos", what: "sem exportar", act: "poder exportar em Contatos" },
      { where: "Relatórios", what: "sem acesso ao módulo", act: "acessar Relatórios" },
      { where: "deal", what: "sem “transfer_owner”" },
      { where: "Inbox e Negócios", what: "só os seus, sem os da equipe" },
    ]);
    expect(losses.map((l) => lossLine(l, ["Marina Alves", "Thiago M"]))).toEqual([
      "Marina e Thiago deixam de poder exportar em Contatos.",
      "Marina e Thiago deixam de acessar Relatórios.",
      "deal: sem “transfer_owner”.",
      "Inbox e Negócios: só os seus, sem os da equipe.",
    ]);
    expect(lossLine(losses[1]!, ["Marina Alves"])).toBe("Marina deixa de acessar Relatórios.");
  });

  it("catálogo: só o texto muda, a chave não; descrição técnica desconhecida some", () => {
    const c = friendlyCatalog({
      ...CATALOG,
      resources: [
        { resource: "api_token", label: "Tokens de API", description: "ADMIN tem `*`", actions: [{ action: "manage", label: "Tokens" }] },
        { resource: "novo", label: "Novo", description: "ADMIN tem por padrão via `*`.", actions: [{ action: "view", label: "Ver" }] },
      ],
    });
    expect(c.resources.map((r) => [r.resource, r.label, r.description, r.actions.map((a) => a.action)])).toEqual([
      ["api_token", "Chaves de acesso para integrações", "Cada chave tem as mesmas permissões de quem a criou. Conceda com cuidado.", ["manage"]],
      ["novo", "Novo", undefined, ["view"]],
    ]);
  });

  it("textos: singular, plural e mensagens do servidor", () => {
    expect([0, 1, 2].map(peopleCount)).toEqual(["Ninguém ainda", "1 pessoa", "2 pessoas"]);
    expect(peopleNames(["Marina Alves", "Thiago M", "Diego S"])).toBe("Marina, Thiago e Diego");
    expect(peopleNames(["Ana Lima", "Ana Souza"])).toBe("Ana Lima e Ana Souza");
    expect(roleErrorText(new Error("Este grupo tem 1 membro. Mova-os para outro grupo antes de excluir."), "x")).toBe(
      "Este papel tem 1 pessoa. Mude o papel dela antes de excluir.",
    );
    expect(roleErrorText(new Error("O role precisa ter ao menos uma permissão."), "x")).toBe("O papel precisa ter ao menos uma permissão.");
    expect(roleErrorText(new Error("Role não encontrado."), "x")).toBe("Papel não encontrado.");
    expect(roleErrorText(new Error("Erro 500"), "Tente de novo.")).toBe("Tente de novo.");
  });
});
