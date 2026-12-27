/**
 * Rascunho de um papel na nova interface (D4). Lógica pura, sem React.
 *
 * Regra que não pode quebrar: abrir e salvar um papel não muda permissão nenhuma.
 * Por isso o rascunho guarda só o que a pessoa mexeu (`RoleEdits`); tudo que não
 * foi tocado vai no pedido exatamente como veio, inclusive permissões que a tela
 * não mostra (`settings:*`, `nav:*`, chaves desconhecidas e curingas).
 */
import { toPersistItems, type SidebarEditorItem } from "@/features/sidebar/sidebar-customization";

import { NAV_DERIVATION } from "../level-matrix";
import type {
  FieldGrantEntry,
  PermissionsCatalog,
  PipelineGrantEntry,
  RoleSidebarItem,
  RoleSummary,
  StageGrantEntry,
} from "../types";

/* ───────── Tabela Módulo × ação (protótipo d4-s1.js) ───────── */

export type CellId = "v" | "c" | "e" | "d" | "x";

export const CELL_IDS: readonly CellId[] = ["v", "c", "e", "d", "x"];

export const CELL_LABEL: Record<CellId, string> = {
  v: "Ver",
  c: "Criar",
  e: "Editar",
  d: "Excluir",
  x: "Exportar",
};

export interface ModuleDef {
  id: string;
  name: string;
  desc: string;
  /**
   * Células do protótipo. Ausente = não se aplica ("—"). `null` = o protótipo tem,
   * o CRM ainda não: aparece desligada. Texto = a permissão que a célula liga.
   */
  cells: Partial<Record<CellId, string | null>>;
  /** O alcance existe no CRM (é um só para Inbox e Negócios). */
  scope?: boolean;
}

export const MODULES: readonly ModuleDef[] = [
  { id: "inbox", name: "Inbox", desc: "Conversas e atendimento", scope: true, cells: { v: "conversation:view", c: null, e: null, d: "conversation:delete_messages" } },
  { id: "contatos", name: "Contatos", desc: "Pessoas e leads", cells: { v: "contact:view", c: "contact:create", e: "contact:edit", d: "contact:delete", x: "contact:export" } },
  { id: "empresas", name: "Empresas", desc: "Organizações dos contatos", cells: { v: "company:view", c: "company:create", e: "company:edit", d: "company:delete", x: null } },
  { id: "negocios", name: "Negócios", desc: "Pipeline e propostas", scope: true, cells: { v: "deal:view", c: "deal:create", e: "deal:edit", d: "deal:delete", x: null } },
  { id: "tarefas", name: "Tarefas", desc: "Agenda e follow-ups", cells: { v: "task:view", c: "task:create", e: "task:edit", d: "task:delete" } },
  { id: "automacoes", name: "Automações", desc: "Fluxos e gatilhos", cells: { v: "automation:view", c: "automation:create", e: "automation:edit", d: "automation:delete" } },
  { id: "campanhas", name: "Campanhas", desc: "Envios em massa", cells: { v: "campaign:view", c: "campaign:create", e: "campaign:edit", d: null, x: null } },
  { id: "relatorios", name: "Relatórios", desc: "Vendas e atendimento", cells: { v: "report:view", x: "report:export" } },
  { id: "agentes", name: "Agentes de IA", desc: "Comportamento e conhecimento", cells: { v: "ai_agent:view", c: "ai_agent:create", e: "ai_agent:edit", d: "ai_agent:delete" } },
  { id: "config", name: "Configurações da organização", desc: "Canais, funis, campos e usuários", cells: { v: null, e: null } },
  { id: "faturamento", name: "Faturamento", desc: "Plano, faturas e pagamento", cells: { v: null, e: null, x: null } },
];

export const TABLE_KEYS: ReadonlySet<string> = new Set(
  MODULES.flatMap((m) => Object.values(m.cells).filter((k): k is string => !!k)),
);

/** A célula liga uma permissão que o servidor conhece. */
export function cellKey(m: ModuleDef, cell: CellId, catalogKeys: ReadonlySet<string>): string | null {
  const key = m.cells[cell];
  return key && catalogKeys.has(key) ? key : null;
}

/** Ações do protótipo que o CRM ainda não separa neste módulo. */
export function pendingCells(m: ModuleDef, catalogKeys: ReadonlySet<string>): CellId[] {
  return CELL_IDS.filter((c) => c in m.cells && !cellKey(m, c, catalogKeys));
}

/**
 * O que um clique numa célula muda (protótipo d4-s1.js, `IN.perm`): marcar qualquer
 * ação liga também Ver; desmarcar Ver limpa a linha; desmarcar outra ação muda só ela.
 * Só entram as células que a tela mostra ligadas neste módulo.
 */
export function cellChanges(
  m: ModuleDef,
  cell: CellId,
  on: boolean,
  catalogKeys: ReadonlySet<string>,
): Record<string, boolean> {
  const key = cellKey(m, cell, catalogKeys);
  if (!key) return {};
  if (!on && cell === "v") return rowChanges(m, false, catalogKeys);
  const view = on ? cellKey(m, "v", catalogKeys) : null;
  return view ? { [view]: true, [key]: true } : { [key]: on };
}

/** "Tudo" e "Limpar": todas as células ligadas da linha. */
export function rowChanges(m: ModuleDef, on: boolean, catalogKeys: ReadonlySet<string>): Record<string, boolean> {
  const keys = CELL_IDS.map((c) => cellKey(m, c, catalogKeys)).filter((k): k is string => !!k);
  return Object.fromEntries(keys.map((k) => [k, on]));
}

/* ───────── Lista de permissões ───────── */

export function catalogKeysOf(catalog: PermissionsCatalog | undefined): string[] {
  return (catalog?.resources ?? []).flatMap((r) => r.actions.map((a) => `${r.resource}:${a.action}`));
}

const resourceOf = (key: string) => key.slice(0, key.indexOf(":"));

/** O papel tem a permissão, direto ou pelo curinga ("*" ou "recurso:*"). */
export function hasKey(list: readonly string[], key: string): boolean {
  return list.includes("*") || list.includes(key) || list.includes(`${resourceOf(key)}:*`);
}

/**
 * Liga ou desliga permissões sem tocar nas outras e sem trocar a ordem das que
 * ficam. Um curinga só é aberto quando a pessoa desliga algo que ele dava.
 */
export function setKeys(
  list: readonly string[],
  changes: Readonly<Record<string, boolean>>,
  catalogKeys: readonly string[],
): string[] {
  let next = [...list];
  for (const [key, on] of Object.entries(changes)) {
    if (hasKey(next, key) === on) continue;
    if (on) {
      next.push(key);
      continue;
    }
    const res = `${resourceOf(key)}:*`;
    const open = (wild: string, keys: readonly string[]) => {
      if (!next.includes(wild)) return;
      const rest = next.filter((k) => k !== wild);
      next = [...rest, ...keys.filter((k) => !rest.includes(k))];
    };
    open("*", catalogKeys);
    open(res, catalogKeys.filter((k) => resourceOf(k) === resourceOf(key)));
    next = next.filter((k) => k !== key);
  }
  return next;
}

const isWild = (k: string) => k === "*" || k.endsWith(":*");

/** As duas listas dão o mesmo acesso. */
export function samePermissions(a: readonly string[], b: readonly string[], catalogKeys: readonly string[]): boolean {
  const all = new Set([...catalogKeys, ...a, ...b].filter((k) => !isWild(k)));
  for (const k of all) if (hasKey(a, k) !== hasKey(b, k)) return false;
  return true;
}

/* ───────── Funis e etapas ───────── */

export type FunnelPipeline = { id: string; name: string; stages: { id: string; name: string }[] };
export type FunnelDraft = { pipelineHidden: string[]; stageHidden: string[] };

/**
 * Funis e etapas bloqueados. O formato antigo (lista do que o papel VÊ) só pode ser
 * lido com os funis carregados; até lá devolve `null` e a tela não deixa mexer.
 */
export function funnelOf(role: RoleSummary, pipelines: readonly FunnelPipeline[] | undefined): FunnelDraft | null {
  if (!pipelines) return null;
  const grants = role.stageGrants ?? [];
  const pipelineHidden = (role.pipelineGrants ?? []).filter((g) => !g.canView).map((g) => g.pipelineId);
  const denied = grants.filter((g) => !g.canView && !g.canEdit).map((g) => g.stageId);
  if (denied.length > 0 || grants.length === 0) return { pipelineHidden, stageHidden: denied };
  const allow = new Set(grants.map((g) => g.stageId));
  return {
    pipelineHidden,
    stageHidden: pipelines.flatMap((p) => p.stages.map((s) => s.id)).filter((id) => !allow.has(id)),
  };
}

const sameSet = (a: readonly string[], b: readonly string[]) => {
  const x = new Set(a);
  return x.size === new Set(b).size && b.every((k) => x.has(k));
};

export const sameFunnel = (a: FunnelDraft, b: FunnelDraft) =>
  sameSet(a.pipelineHidden, b.pipelineHidden) && sameSet(a.stageHidden, b.stageHidden);

/** O servidor devolveu os bloqueios pedidos (mesma conferência da interface clássica). */
export function funnelStuck(saved: RoleSummary, want: FunnelDraft): boolean {
  const stages = new Set((saved.stageGrants ?? []).filter((g) => !g.canView && !g.canEdit).map((g) => g.stageId));
  const pipes = new Set((saved.pipelineGrants ?? []).filter((g) => !g.canView).map((g) => g.pipelineId));
  return want.stageHidden.every((id) => stages.has(id)) && want.pipelineHidden.every((id) => pipes.has(id));
}

/* ───────── Alcance (Inbox e Negócios) ───────── */

export type VisibilityPreset = "MEMBER" | "MANAGER";
export type OrgVisibility = {
  visibility?: Record<string, "own" | "all">;
  unassigned?: Record<string, boolean>;
};
/** `null` = ainda não carregou: a tela mostra desligado e não grava. */
export type RoleReach = { all: boolean | null; unassigned: boolean | null };

export function visibilityPresetOf(role: Pick<RoleSummary, "systemPreset">): VisibilityPreset | null {
  return role.systemPreset === "MEMBER" || role.systemPreset === "MANAGER" ? role.systemPreset : null;
}

/** Papel padrão: configuração da organização. Personalizado: o próprio papel. Administrador vê tudo. */
export function reachOf(role: RoleSummary, org: OrgVisibility | undefined): RoleReach {
  if (role.systemPreset === "ADMIN") return { all: true, unassigned: true };
  const preset = visibilityPresetOf(role);
  if (!preset) return { all: role.seeTeam ?? false, unassigned: role.seeUnassigned ?? false };
  return {
    all: org?.visibility ? org.visibility[preset] === "all" : null,
    unassigned: org?.unassigned ? org.unassigned[preset] === true : null,
  };
}

/* ───────── Rascunho e pedidos ───────── */

/** Só o que a pessoa mudou. Objeto vazio = nada a salvar. */
export interface RoleEdits {
  permissions?: string[];
  all?: boolean;
  unassigned?: boolean;
  sharedInbox?: boolean;
  mediaAccess?: boolean;
  funnel?: FunnelDraft;
  fieldGrants?: FieldGrantEntry[];
  sidebar?: { override: boolean; items: SidebarEditorItem[] };
}

export const isDirty = (e: RoleEdits) => Object.keys(e).length > 0;

/** Guarda a mudança; se ela volta ao valor carregado, some do rascunho. */
export function withEdit<K extends keyof RoleEdits>(
  edits: RoleEdits,
  key: K,
  value: RoleEdits[K],
  isOriginal: boolean,
): RoleEdits {
  const next = { ...edits };
  if (isOriginal) delete next[key];
  else next[key] = value;
  return next;
}

export type RoleUpdatePayload = {
  id: string;
  name?: string;
  description?: string;
  permissions: string[];
  sidebarItems: RoleSidebarItem[] | null;
  sharedInbox: boolean;
  mediaAccess: boolean;
  seeTeam?: boolean;
  seeUnassigned?: boolean;
  stageGrants: StageGrantEntry[];
  pipelineGrants: PipelineGrantEntry[];
  fieldGrants: FieldGrantEntry[];
};

/** Corpo do PUT do papel: a mesma forma da interface clássica. */
export function buildUpdate(role: RoleSummary, edits: RoleEdits): RoleUpdatePayload {
  const f = edits.funnel;
  const hidden = new Set(f?.stageHidden);
  const custom = role.systemPreset !== "ADMIN" && !visibilityPresetOf(role);
  return {
    id: role.id,
    ...(role.isSystem
      ? {}
      : { name: role.name, ...(role.description != null ? { description: role.description } : {}) }),
    permissions: edits.permissions ?? role.permissions,
    sidebarItems: edits.sidebar
      ? edits.sidebar.override
        ? toPersistItems(edits.sidebar.items)
        : null
      : (role.sidebarItems ?? null),
    sharedInbox: edits.sharedInbox ?? role.sharedInbox ?? true,
    mediaAccess: edits.mediaAccess ?? role.mediaAccess ?? true,
    ...(custom
      ? {
          seeTeam: edits.all ?? role.seeTeam ?? false,
          seeUnassigned: edits.unassigned ?? role.seeUnassigned ?? false,
        }
      : {}),
    stageGrants: f
      ? [
          ...f.stageHidden.map((stageId) => ({ stageId, canView: false, canEdit: false })),
          ...(role.stageGrants ?? [])
            .filter((g) => g.canEdit && !hidden.has(g.stageId))
            .map((g) => ({ stageId: g.stageId, canView: true, canEdit: true })),
        ]
      : (role.stageGrants ?? []),
    pipelineGrants: f
      ? f.pipelineHidden.map((pipelineId) => ({ pipelineId, canView: false }))
      : (role.pipelineGrants ?? []),
    fieldGrants: edits.fieldGrants ?? role.fieldGrants ?? [],
  };
}

/** Corpo do PUT de visibilidade dos papéis padrão; `null` = nada mudou, não chama. */
export function buildVisibility(role: RoleSummary, edits: RoleEdits, reach: RoleReach) {
  const preset = visibilityPresetOf(role);
  if (!preset || (edits.all === undefined && edits.unassigned === undefined)) return null;
  const all = edits.all ?? reach.all;
  const unassigned = edits.unassigned ?? reach.unassigned;
  return {
    ...(all === null ? {} : { visibility: { [preset]: all ? ("all" as const) : ("own" as const) } }),
    ...(unassigned === null ? {} : { unassigned: { [preset]: unassigned } }),
  };
}

/** Corpo do POST: em branco ou cópia do que está salvo no papel de partida. */
export function buildCreate(
  name: string,
  description: string,
  base: RoleSummary | null,
  reach: RoleReach | null,
  catalogKeys: readonly string[],
) {
  return {
    name: name.trim(),
    description: description.trim(),
    permissions: base ? (base.permissions.includes("*") ? [...catalogKeys] : base.permissions) : [],
    sidebarItems: base?.sidebarItems ?? null,
    sharedInbox: base?.sharedInbox ?? true,
    mediaAccess: base?.mediaAccess ?? true,
    seeTeam: reach?.all ?? false,
    seeUnassigned: reach?.unassigned ?? false,
    stageGrants: base?.stageGrants ?? [],
    pipelineGrants: base?.pipelineGrants ?? [],
    fieldGrants: base?.fieldGrants ?? [],
  };
}

/* ───────── Atalhos do menu ───────── */

/**
 * Atalhos do menu lateral que não acompanham o que a pessoa acabou de mudar.
 * Cada célula muda só a permissão dela; ligar o atalho junto é escolha da pessoa.
 */
export function menuGaps(
  original: readonly string[],
  current: readonly string[],
  catalogKeys: readonly string[],
): Record<string, boolean> {
  const out: Record<string, boolean> = {};
  if (current.includes("*")) return out;
  const known = new Set(catalogKeys);
  const visible = (l: readonly string[]) => l.some((k) => !k.startsWith("nav:"));
  for (const [nav, sources] of Object.entries(NAV_DERIVATION)) {
    const key = `nav:${nav}`;
    if (!known.has(key)) continue;
    const want = (l: readonly string[]) => (sources.length ? sources.some((s) => hasKey(l, s)) : visible(l));
    if (want(original) !== want(current) && hasKey(current, key) !== want(current)) out[key] = want(current);
  }
  return out;
}

/* ───────── O que as pessoas perdem ───────── */

/** `act`: a perda dita como "deixa de …", quando é de um módulo da tabela. */
export type Loss = { where: string; what: string; act?: string };

/** Perdas ao salvar, para o aviso da tela e a confirmação. */
export function lossesOf(args: {
  role: RoleSummary;
  edits: RoleEdits;
  reach: RoleReach;
  catalog: PermissionsCatalog | undefined;
  pipelines: readonly FunnelPipeline[] | undefined;
}): Loss[] {
  const { role, edits, reach, catalog, pipelines } = args;
  const out: Loss[] = [];
  const next = edits.permissions;
  if (next) {
    const lost = (k: string) => hasKey(role.permissions, k) && !hasKey(next, k);
    for (const m of MODULES) {
      const gone = CELL_IDS.filter((c) => {
        const k = m.cells[c];
        return !!k && lost(k);
      });
      if (gone.includes("v")) out.push({ where: m.name, what: "sem acesso ao módulo", act: `acessar ${m.name}` });
      else if (gone.length) {
        const verbs = listText(gone.map((c) => CELL_LABEL[c].toLowerCase()));
        out.push({ where: m.name, what: `sem ${verbs}`, act: `poder ${verbs} em ${m.name}` });
      }
    }
    for (const r of catalog?.resources ?? []) {
      const gone = r.actions.filter((a) => {
        const k = `${r.resource}:${a.action}`;
        return !TABLE_KEYS.has(k) && lost(k);
      });
      if (gone.length) {
        const where = r.resource === "nav" ? "Menu lateral" : r.label;
        out.push({ where, what: `sem ${gone.map((a) => `“${a.label}”`).join(", ")}` });
      }
    }
  }
  if (edits.all === false && reach.all) out.push({ where: "Inbox e Negócios", what: "só os seus, sem os da equipe" });
  if (edits.unassigned === false && reach.unassigned)
    out.push({ where: "Inbox e Negócios", what: "sem os que estão sem responsável" });
  if (edits.sharedInbox === false) out.push({ where: "Caixa de entrada compartilhada", what: "sem acesso" });
  if (edits.mediaAccess === false) out.push({ where: "Mídia", what: "sem baixar e ver arquivos" });
  if (edits.funnel) {
    const before = funnelOf(role, pipelines);
    for (const p of pipelines ?? []) {
      if (edits.funnel.pipelineHidden.includes(p.id)) {
        if (!before?.pipelineHidden.includes(p.id)) out.push({ where: `Funil ${p.name}`, what: "deixa de aparecer" });
        continue;
      }
      const st = p.stages.filter((s) => edits.funnel!.stageHidden.includes(s.id) && !before?.stageHidden.includes(s.id));
      if (st.length) out.push({ where: `Funil ${p.name}`, what: `sem ${st.map((s) => `“${s.name}”`).join(", ")}` });
    }
  }
  if (edits.fieldGrants) {
    const before = new Map((role.fieldGrants ?? []).map((g) => [`${g.entity}.${g.fieldKey}`, g]));
    const tighter = edits.fieldGrants.filter((g) => {
      const b = before.get(`${g.entity}.${g.fieldKey}`);
      return (!g.canView && (b?.canView ?? true)) || (!g.canEdit && (b?.canEdit ?? true));
    }).length;
    if (tighter) out.push({ where: "Campos", what: tighter === 1 ? "1 campo com nova restrição" : `${tighter} campos com nova restrição` });
  }
  return out;
}

/* ───────── Textos ───────── */

const listText = (xs: readonly string[]) => (xs.length < 2 ? (xs[0] ?? "") : `${xs.slice(0, -1).join(", ")} e ${xs[xs.length - 1]}`);

/** Linha do aviso da tela (protótipo): "Marina e Thiago deixam de acessar Relatórios." */
export function lossLine(l: Loss, names: readonly string[]): string {
  if (!l.act || !names.length) return `${l.where}: ${l.what}.`;
  return `${peopleNames(names)} ${names.length === 1 ? "deixa" : "deixam"} de ${l.act}.`;
}

export const peopleCount = (n: number) => (n === 0 ? "Ninguém ainda" : n === 1 ? "1 pessoa" : `${n} pessoas`);

/** "Marina, Thiago e Diego"; acima de `max`, "… e mais 3 pessoas". */
export function peopleNames(names: readonly string[], max = 6): string {
  const first = names.map((n) => n.trim().split(/\s+/)[0] ?? n);
  const short = new Set(first).size === first.length ? first : [...names];
  if (short.length <= 1) return short[0] ?? "";
  if (short.length <= max) return `${short.slice(0, -1).join(", ")} e ${short[short.length - 1]}`;
  const rest = short.length - (max - 1);
  return `${short.slice(0, max - 1).join(", ")} e mais ${rest} pessoas`;
}

/** Mensagem do servidor sem palavra de programador. */
export function roleErrorText(error: unknown, fallback: string): string {
  const msg = error instanceof Error ? error.message : "";
  if (/unique constraint/i.test(msg)) return "Já existe um papel com esse nome. Escolha outro nome.";
  if (/ao menos uma permiss/i.test(msg)) return "O papel precisa ter ao menos uma permissão.";
  const members = /tem (\d+) membros?/i.exec(msg);
  if (members) {
    const n = Number(members[1]);
    return `Este papel tem ${peopleCount(n)}. Mude o papel ${n === 1 ? "dela" : "delas"} antes de excluir.`;
  }
  if (!msg || /^Erro \d+|failed to fetch|networkerror|load failed|json|prisma|dados inválidos/i.test(msg)) return fallback;
  return msg.replace(/\bRoles\b/g, "Papéis").replace(/\broles\b/g, "papéis").replace(/\bRole\b/g, "Papel").replace(/\brole\b/g, "papel");
}
