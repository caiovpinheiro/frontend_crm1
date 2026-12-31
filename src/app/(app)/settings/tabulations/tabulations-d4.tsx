"use client";

import Link from "next/link";
import { useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import {
  IconCheck,
  IconChevronRight,
  IconCircleDot,
  IconDots,
  IconDownload,
  IconListTree,
  IconPencil,
  IconPlus,
  IconRefresh,
  IconSearch,
  IconTrash,
  IconUpload,
  IconUsersGroup,
  IconX,
} from "@tabler/icons-react";

import { D4Tip } from "@/components/crm/d4/d4-tip";
import { ButtonGlass } from "@/components/crm/button-glass";
import {
  D4Badge,
  D4Field,
  D4Input,
  D4ListSkeleton,
  D4Menu,
  D4Select,
  D4SettingsCard,
  D4State,
  D4Switch,
} from "@/components/crm/d4";
import { D4DeniedState } from "@/components/crm/d4/d4-denied-state";
import { D4ErrorState } from "@/components/crm/d4/d4-error-state";
import { useConfirm } from "@/components/ui/confirm-dialog";
import {
  FormDialog,
  formDialogCancelClass,
  formDialogPrimaryClass,
} from "@/components/ui/form-dialog";
import { isDeniedError } from "@/lib/load-error";
import { DeptGlyph } from "@/features/conversations-settings/department-icons";

/**
 * Tabulações na nova interface. O protótipo não tem esta tela: a moldura é a de
 * Configurações e as linhas seguem "Motivos de perda" (d4-s2.js `lossHtml`):
 * regras no alto, lista em linhas tingidas e o formulário de novo item no fim.
 * Só apresentação: dados, gravação e CSV continuam em `client-page.tsx`.
 */

export type TabulationNodeD4 = {
  id: string;
  number?: number;
  name: string;
  active: boolean;
  children: TabulationNodeD4[];
};

type DepartmentD4 = { id: string; name: string; icon?: string | null; color?: string | null };

function plural(n: number, one: string, many: string) {
  return `${n.toLocaleString("pt-BR")} ${n === 1 ? one : many}`;
}

function countAll(nodes: TabulationNodeD4[]): number {
  return nodes.reduce((sum, n) => sum + 1 + countAll(n.children), 0);
}

function hasId(node: TabulationNodeD4, id: string): boolean {
  return node.id === id || node.children.some((c) => hasId(c, id));
}

/** O que a remoção leva junto (cascata e referências do banco). */
export function removalConsequences(node: TabulationNodeD4, autoCloseId: string): string[] {
  const below = countAll(node.children);
  return [
    ...(below
      ? [`${plural(below, "subnível também é removido", "subníveis também são removidos")}.`]
      : []),
    "As conversas que usam esta tabulação continuam no histórico, mas ficam sem tabulação.",
    ...(autoCloseId && hasId(node, autoCloseId)
      ? ["O encerramento automático deste departamento volta para “Não tabular”."]
      : []),
  ];
}

/** Enter confirma e Esc desiste; ignora o Enter que só fecha a composição de acento. */
function onFieldKeys(e: KeyboardEvent<HTMLInputElement>, commit: () => void, cancel?: () => void) {
  if (e.nativeEvent.isComposing) return;
  if (e.key === "Enter") {
    e.preventDefault();
    commit();
  } else if (e.key === "Escape" && cancel) {
    e.preventDefault();
    e.stopPropagation();
    cancel();
  }
}

export type TabulationsD4Props = {
  departments: DepartmentD4[];
  departmentsLoading: boolean;
  departmentsError: unknown;
  onRetryDepartments: () => void;
  departmentId: string | null;
  onDepartment: (id: string) => void;
  /** Árvore já filtrada pela busca. */
  tree: TabulationNodeD4[];
  loading: boolean;
  error: unknown;
  /** Busca a árvore de novo (também o "Atualizar" do cartão). */
  onRetry: () => void;
  refreshing: boolean;
  counts: { total: number; active: number; leaves: number };
  search: string;
  onSearch: (value: string) => void;
  requireOnClose: boolean;
  requirePending: boolean;
  onRequire: (next: boolean) => void;
  leaves: { id: string; path: string }[];
  autoCloseId: string;
  autoClosePending: boolean;
  onAutoClose: (id: string | null) => void;
  importing: boolean;
  onImport: () => void;
  onExport: () => void;
  onNew: () => void;
  onCreate: (parentId: string | null, name: string) => void;
  onRename: (id: string, name: string) => void;
  onToggleActive: (id: string, active: boolean) => void;
  onDelete: (id: string) => void;
};

export function TabulationsD4(p: TabulationsD4Props) {
  const { confirm, dialog } = useConfirm();
  const [rootName, setRootName] = useState("");
  const dept = p.departments.find((d) => d.id === p.departmentId) ?? null;
  const ready = !!dept && !p.loading && !p.error;
  const inactive = p.counts.total - p.counts.active;

  const addRoot = () => {
    const name = rootName.trim();
    if (!name) return;
    p.onCreate(null, name);
    setRootName("");
  };

  const remove = async (node: TabulationNodeD4) => {
    const ok = await confirm({
      title: `Remover “${node.name}”?`,
      confirmLabel: "Remover",
      destructive: true,
      consequences: removalConsequences(node, p.autoCloseId),
    });
    if (ok) p.onDelete(node.id);
  };

  let meta: string;
  if (!dept || p.error) meta = "Motivos escolhidos ao encerrar conversas";
  else if (p.loading) meta = "Carregando…";
  else if (!p.counts.total) meta = "Nenhum nível ainda";
  else
    meta = [
      plural(p.counts.total, "nível", "níveis"),
      plural(p.counts.leaves, "nível final", "níveis finais"),
      plural(p.counts.active, "ativo", "ativos"),
      plural(inactive, "inativo", "inativos"),
    ].join(" · ");

  const newButton = (
    <button type="button" className="d4-btn d4-btn-primary" onClick={p.onNew}>
      <IconPlus aria-hidden />
      Nova tabulação
    </button>
  );

  let body: ReactNode;
  if (!dept) {
    body = p.departmentsLoading ? (
      <D4ListSkeleton rows={4} />
    ) : isDeniedError(p.departmentsError) ? (
      <D4DeniedState to="a Tabulações" card={false} headingLevel={3} />
    ) : p.departmentsError ? (
      <D4ErrorState error={p.departmentsError} onRetry={p.onRetryDepartments} headingLevel={3} />
    ) : (
      <D4State
        icon={IconUsersGroup}
        title="Nenhum departamento ainda"
        text="Cada departamento tem a sua árvore de tabulações. Cadastre o primeiro para começar."
        headingLevel={3}
        actions={
          <Link href="/settings/departments" className="d4-btn d4-btn-primary">
            Cadastrar departamento
          </Link>
        }
      />
    );
  } else {
    body = (
      <>
        <div className="d4-o1-deps">
          <div className="d4-o1-deplist" role="group" aria-label="Departamento das tabulações">
            {p.departments.map((d) => (
              <button
                key={d.id}
                type="button"
                className="d4-o1-dep"
                aria-pressed={d.id === dept.id}
                onClick={() => p.onDepartment(d.id)}
              >
                <DeptGlyph icon={d.icon} size={18} />
                <span>{d.name}</span>
              </button>
            ))}
          </div>
          <p className="d4-meta">
            Cada departamento tem sua própria árvore. Tudo que você criar abaixo vale somente para{" "}
            <strong>{dept.name}</strong>.
          </p>
        </div>

        {isDeniedError(p.error) ? (
          <D4DeniedState to="a Tabulações" card={false} headingLevel={3} />
        ) : p.error ? (
          <D4ErrorState error={p.error} onRetry={p.onRetry} headingLevel={3} />
        ) : p.loading ? (
          <D4ListSkeleton rows={5} />
        ) : (
          <>
            <D4Switch
              className="d4-o1-setrow"
              label="Exigir tabulação ao encerrar"
              description={`O agente escolhe um nível final antes de resolver a conversa de ${dept.name}.`}
              checked={p.requireOnClose}
              disabled={p.requirePending}
              onCheckedChange={p.onRequire}
            />
            <div className="d4-o1-setrow">
              <div className="d4-o1-setrow-t">
                <span className="d4-flabel">Tabulação no encerramento automático</span>
                <span className="d4-meta">
                  {p.leaves.length
                    ? "Vale quando quem encerra é a IA ou uma automação. Sem definir, essas conversas ficam sem tabulação e fora do dashboard."
                    : "Crie ao menos um nível final na lista abaixo para poder escolher."}
                </span>
              </div>
              <D4Select
                className="d4-o1-auto"
                aria-label="Tabulação no encerramento automático"
                value={p.autoCloseId}
                disabled={p.autoClosePending || p.leaves.length === 0}
                searchable={p.leaves.length > 6}
                onValueChange={(v) => p.onAutoClose(v || null)}
                options={[
                  { value: "", label: "Não tabular" },
                  ...p.leaves.map((l) => ({ value: l.id, label: l.path })),
                ]}
              />
            </div>

            {p.counts.total > 0 ? (
              <label className="d4-search d4-o1-search">
                <IconSearch aria-hidden />
                <input
                  type="search"
                  value={p.search}
                  placeholder="Buscar tabulação"
                  aria-label="Buscar tabulação"
                  autoComplete="off"
                  onChange={(e) => p.onSearch(e.target.value)}
                />
                {p.search ? (
                  <button
                    type="button"
                    className="d4-search-clear"
                    aria-label="Limpar busca"
                    onClick={() => p.onSearch("")}
                  >
                    <IconX aria-hidden />
                  </button>
                ) : null}
              </label>
            ) : null}

            {p.counts.total === 0 ? (
              <D4State
                icon={IconListTree}
                title="Nenhuma tabulação ainda"
                text={`Crie o primeiro nível de ${dept.name}. O agente escolhe um nível final ao encerrar a conversa.`}
                headingLevel={3}
                actions={newButton}
              />
            ) : p.tree.length === 0 ? (
              <D4State
                kind="noresults"
                title={`Nada encontrado para “${p.search.trim()}”`}
                text="Confira a grafia ou limpe a busca para ver todas as tabulações."
                headingLevel={3}
                onClear={() => p.onSearch("")}
                clearLabel="Limpar busca"
              />
            ) : (
              <ul className="d4-o1-tree" aria-label={`Tabulações de ${dept.name}`}>
                {p.tree.map((n) => (
                  <TreeNodeD4
                    key={n.id}
                    node={n}
                    depth={1}
                    onCreate={p.onCreate}
                    onRename={p.onRename}
                    onToggleActive={p.onToggleActive}
                    onRemove={remove}
                  />
                ))}
              </ul>
            )}

            <form
              className="d4-o1-add"
              onSubmit={(e) => {
                e.preventDefault();
                addRoot();
              }}
            >
              <D4Field label="Novo nível raiz">
                <D4Input
                  value={rootName}
                  placeholder="Ex.: Financeiro"
                  autoComplete="off"
                  onChange={(e) => setRootName(e.target.value)}
                />
              </D4Field>
              <button type="submit" className="d4-btn" disabled={!rootName.trim()}>
                <IconPlus aria-hidden />
                Adicionar
              </button>
            </form>
          </>
        )}
      </>
    );
  }

  return (
    <div className="d4-o1-page">
      <D4SettingsCard
        icon={IconListTree}
        title="Tabulações"
        meta={meta}
        actions={
          dept ? (
            <>
              <D4Tip>
                <button
                  type="button"
                  className="d4-btn d4-o1-refresh"
                  data-variant="icon"
                  aria-label="Atualizar tabulações"
                  title="Atualizar"
                  disabled={p.refreshing}
                  onClick={p.onRetry}
                >
                  <IconRefresh aria-hidden />
                </button>
              </D4Tip>
              {newButton}
              <D4Menu
                icon={IconDots}
                label="Mais ações de tabulações"
                tip
                menuLabel="Tabulações"
                align="end"
                items={[
                  {
                    label: "Importar CSV",
                    icon: IconUpload,
                    description: `Cria e atualiza níveis em ${dept.name}`,
                    loading: p.importing,
                    onSelect: p.onImport,
                  },
                  {
                    label: "Exportar CSV",
                    icon: IconDownload,
                    description: `Baixa a árvore de ${dept.name}`,
                    disabled: !ready || p.counts.total === 0,
                    onSelect: p.onExport,
                  },
                ]}
              />
            </>
          ) : undefined
        }
        foot={
          ready ? (
            <p className="d4-meta">
              Só os níveis finais ativos aparecem para o agente ao encerrar a conversa.
            </p>
          ) : undefined
        }
      >
        {body}
      </D4SettingsCard>
      {dialog}
    </div>
  );
}

/* ─── Linha da árvore ─────────────────────────────────────────────── */

function TreeNodeD4({
  node,
  depth,
  onCreate,
  onRename,
  onToggleActive,
  onRemove,
}: {
  node: TabulationNodeD4;
  depth: number;
  onCreate: (parentId: string | null, name: string) => void;
  onRename: (id: string, name: string) => void;
  onToggleActive: (id: string, active: boolean) => void;
  onRemove: (node: TabulationNodeD4) => void;
}) {
  const [open, setOpen] = useState(true);
  const [draft, setDraft] = useState<string | null>(null);
  const [child, setChild] = useState<string | null>(null);
  const actsRef = useRef<HTMLDivElement>(null);
  const kids = node.children;
  const leaf = kids.length === 0;
  const kidsId = `d4-o1-kids-${node.id}`;

  const focusAction = (selector: string) =>
    actsRef.current?.querySelector<HTMLElement>(selector)?.focus();
  const endRename = () => {
    setDraft(null);
    focusAction('[aria-haspopup="menu"]');
  };
  const commitRename = () => {
    const t = (draft ?? "").trim();
    if (t && t !== node.name) onRename(node.id, t);
    endRename();
  };
  const endAdd = () => {
    setChild(null);
    focusAction("[data-d4-add]");
  };
  const commitAdd = () => {
    const t = (child ?? "").trim();
    if (!t) return;
    onCreate(node.id, t);
    setOpen(true);
    endAdd();
  };

  return (
    <li>
      <div className="d4-o1-node" data-d4-off={node.active ? undefined : ""}>
        {leaf ? (
          <span className="d4-o1-mark" aria-hidden>
            <IconCircleDot />
          </span>
        ) : (
          <button
            type="button"
            className="d4-o1-mark"
            aria-expanded={open}
            aria-controls={open ? kidsId : undefined}
            aria-label={`Subníveis de ${node.name}`}
            onClick={() => setOpen((v) => !v)}
          >
            <IconChevronRight aria-hidden />
          </button>
        )}

        {draft !== null ? (
          <div className="d4-o1-edit">
            <D4Input
              autoFocus
              aria-label={`Novo nome de ${node.name}`}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => onFieldKeys(e, commitRename, endRename)}
            />
            <button type="button" className="d4-btn" data-variant="icon" aria-label="Salvar nome" onClick={commitRename}>
              <IconCheck aria-hidden />
            </button>
            <button type="button" className="d4-btn" data-variant="icon" aria-label="Cancelar" onClick={endRename}>
              <IconX aria-hidden />
            </button>
          </div>
        ) : (
          <div className="d4-o1-node-t">
            <span className="d4-o1-name">
              {node.name}
              {node.number != null ? <span className="d4-meta d4-num"> #{node.number}</span> : null}
            </span>
            <span className="d4-meta">
              Nível {depth} · {leaf ? "nível final" : plural(kids.length, "subnível", "subníveis")}
            </span>
          </div>
        )}

        <div className="d4-o1-node-act" ref={actsRef}>
          {node.active ? null : <D4Badge>Inativa</D4Badge>}
          <button
            type="button"
            role="switch"
            className="d4-sw d4-o1-sw"
            aria-checked={node.active}
            aria-label={`${node.name} ativa`}
            title={node.active ? "Desativar" : "Ativar"}
            onClick={() => onToggleActive(node.id, !node.active)}
          />
          <D4Tip>
            <button
              type="button"
              className="d4-btn"
              data-variant="icon"
              data-d4-add=""
              aria-label={`Adicionar subnível em ${node.name}`}
              title="Adicionar subnível"
              onClick={() => setChild("")}
            >
              <IconPlus aria-hidden />
            </button>
          </D4Tip>
          <D4Menu
                icon={IconDots}
            label={`Mais ações de ${node.name}`}
            menuLabel={node.name}
            align="end"
            items={[
              { label: "Renomear", icon: IconPencil, onSelect: () => setDraft(node.name) },
              { label: "Remover", icon: IconTrash, tone: "danger", onSelect: () => onRemove(node) },
            ]}
          />
        </div>
      </div>

      {child !== null ? (
        <div className="d4-o1-child">
          <D4Input
            autoFocus
            aria-label={`Nome do subnível de ${node.name}`}
            placeholder="Nome do subnível"
            value={child}
            onChange={(e) => setChild(e.target.value)}
            onKeyDown={(e) => onFieldKeys(e, commitAdd, endAdd)}
          />
          <button type="button" className="d4-btn" disabled={!child.trim()} onClick={commitAdd}>
            Adicionar
          </button>
          <button type="button" className="d4-btn" data-variant="icon" aria-label="Cancelar" onClick={endAdd}>
            <IconX aria-hidden />
          </button>
        </div>
      ) : null}

      {!leaf && open ? (
        <ul className="d4-o1-kids" id={kidsId} aria-label={`Subníveis de ${node.name}`}>
          {kids.map((c) => (
            <TreeNodeD4
              key={c.id}
              node={c}
              depth={depth + 1}
              onCreate={onCreate}
              onRename={onRename}
              onToggleActive={onToggleActive}
              onRemove={onRemove}
            />
          ))}
        </ul>
      ) : null}
    </li>
  );
}

/* ─── Janela "Nova tabulação" ─────────────────────────────────────── */

export type DraftNodeD4 = { id: string; name: string; children: DraftNodeD4[] };

export function NewTabulationD4({
  open,
  onOpenChange,
  enabled,
  departmentName,
  rootName,
  onRootName,
  nodes,
  onNodes,
  makeNode,
  saving,
  canSave,
  onSave,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Há departamento escolhido. */
  enabled: boolean;
  departmentName: string | null;
  rootName: string;
  onRootName: (value: string) => void;
  nodes: DraftNodeD4[];
  onNodes: (nodes: DraftNodeD4[]) => void;
  makeNode: () => DraftNodeD4;
  saving: boolean;
  canSave: boolean;
  onSave: () => void;
}) {
  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      busy={saving}
      dirty={rootName.trim() !== "" || nodes.length > 0}
      size="lg"
      title="Nova tabulação"
      description={
        enabled
          ? `Monte os níveis e subníveis${departmentName ? ` de ${departmentName}` : ""} antes de salvar.`
          : "Escolha um departamento para criar uma tabulação."
      }
      footer={
        <>
          <ButtonGlass
            type="button"
            variant="glass"
            className={formDialogCancelClass}
            disabled={saving}
            onClick={() => onOpenChange(false)}
          >
            Cancelar
          </ButtonGlass>
          <ButtonGlass
            type="button"
            variant="primary"
            className={formDialogPrimaryClass}
            disabled={!canSave}
            onClick={onSave}
          >
            {saving ? "Criando…" : "Criar tabulação"}
          </ButtonGlass>
        </>
      }
    >
      <D4Field label="Nível raiz" required disabled={!enabled}>
        <D4Input
          autoFocus
          value={rootName}
          placeholder="Ex.: Financeiro"
          autoComplete="off"
          onChange={(e) => onRootName(e.target.value)}
        />
      </D4Field>
      <div className="d4-o1-drafts">
        <div className="d4-o1-drafts-h">
          <h3 className="d4-flabel">Subníveis</h3>
          <button
            type="button"
            className="d4-btn"
            disabled={!enabled}
            onClick={() => onNodes([...nodes, makeNode()])}
          >
            <IconPlus aria-hidden />
            Adicionar subnível
          </button>
        </div>
        {nodes.length === 0 ? (
          <p className="d4-o1-note">Nenhum subnível. A tabulação será criada só com o nível raiz.</p>
        ) : (
          <DraftListD4 nodes={nodes} depth={2} onNodes={onNodes} makeNode={makeNode} />
        )}
      </div>
    </FormDialog>
  );
}

function DraftListD4({
  nodes,
  depth,
  onNodes,
  makeNode,
}: {
  nodes: DraftNodeD4[];
  depth: number;
  onNodes: (nodes: DraftNodeD4[]) => void;
  makeNode: () => DraftNodeD4;
}) {
  const replace = (i: number, next: DraftNodeD4) => onNodes(nodes.map((n, j) => (j === i ? next : n)));
  return (
    <ul className={depth === 2 ? "d4-o1-tree" : "d4-o1-kids"}>
      {nodes.map((n, i) => {
        const what = n.name.trim() || `subnível ${i + 1}`;
        return (
          <li key={n.id}>
            <div className="d4-o1-draft">
              <D4Badge tone="info">Nível {depth}</D4Badge>
              <D4Input
                aria-label={`Nome do subnível ${i + 1}, nível ${depth}`}
                placeholder="Nome do subnível"
                value={n.name}
                autoComplete="off"
                onChange={(e) => replace(i, { ...n, name: e.target.value })}
              />
              <D4Tip>
                <button
                  type="button"
                  className="d4-btn"
                  data-variant="icon"
                  aria-label={`Adicionar subnível em ${what}`}
                  title="Adicionar subnível"
                  onClick={() => replace(i, { ...n, children: [...n.children, makeNode()] })}
                >
                  <IconPlus aria-hidden />
                </button>
              </D4Tip>
              <D4Tip>
                <button
                  type="button"
                  className="d4-btn"
                  data-variant="icon"
                  aria-label={`Remover ${what}`}
                  title="Remover"
                  onClick={() => onNodes(nodes.filter((_, j) => j !== i))}
                >
                  <IconTrash aria-hidden />
                </button>
              </D4Tip>
            </div>
            {n.children.length ? (
              <DraftListD4
                nodes={n.children}
                depth={depth + 1}
                onNodes={(children) => replace(i, { ...n, children })}
                makeNode={makeNode}
              />
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
