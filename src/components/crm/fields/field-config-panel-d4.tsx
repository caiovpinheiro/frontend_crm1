"use client";

/**
 * "Configurar campos" na nova interface (D4). Só apresentação: usa as mesmas
 * chamadas, as mesmas invalidações e as mesmas regras do `FieldConfigPanel`
 * clássico (`field-config-panel.tsx`). CSS em `src/styles/d4-campos.css`.
 */

import * as React from "react";
import { D4Tip } from "@/components/crm/d4/d4-tip";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { DragDropContext, Droppable, Draggable, type DropResult } from "@hello-pangea/dnd";
import {
  IconAlertCircle,
  IconCheck,
  IconEye,
  IconEyeOff,
  IconGripVertical,
  IconLoader2,
  IconPencil,
  IconPlus,
  IconSparkles,
  IconTrash,
  IconX,
} from "@tabler/icons-react";

import { d4DragStyle } from "@/lib/d4-drag-style";
import { cn } from "@/lib/utils";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { useFieldLayout } from "@/hooks/use-field-layout";
import { type SectionConfig } from "@/lib/field-layout";
import { SEVERITY_COLORS, OP_LABELS, parseHighlightRules, type HighlightOp, type HighlightRule } from "@/lib/highlight";
import { D4Field, D4Input } from "@/components/crm/d4/d4-field";
import { D4Checkbox } from "@/components/crm/d4/d4-field-controls";
import { D4Select } from "@/components/crm/d4/d4-select";
import { D4State } from "@/components/crm/d4/d4-state";
import {
  ENTITY_LABEL,
  OP_OPTIONS,
  SEVERITY_OPTIONS,
  TYPES,
  TYPE_LABEL,
  contextFromLayout,
  createField,
  deleteField,
  fetchFields,
  sortedFields,
  updateField,
  type CustomFieldItem,
  type FieldConfigEntity,
  type FieldConfigPanelProps,
  type PanelConfigContext,
} from "@/components/crm/fields/field-config-panel";

export function FieldConfigPanelD4({ entities, context, onClose }: FieldConfigPanelProps) {
  const { sections, isAdmin, saveAdmin, saveAdminPending } = useFieldLayout(context);
  const [localSections, setLocalSections] = React.useState<SectionConfig[] | null>(null);
  const effectiveSections = localSections ?? sections;

  const [activeEntity, setActiveEntity] = React.useState<FieldConfigEntity>(entities[0]);
  const panelCtx = contextFromLayout(context, activeEntity);

  const toggleSection = (id: string) => {
    setLocalSections(effectiveSections.map((s) => (s.id === id && !s.fixed ? { ...s, hidden: !s.hidden } : s)));
  };

  const saveSections = () => {
    if (!localSections) return;
    saveAdmin(localSections);
    toast.success("Layout salvo");
  };

  return (
    <div className="d4-cfg" data-d4-part="field-config">
      <div className="d4-cfg-head">
        <div className="d4-cfg-headtxt">
          <h2 className="d4-cfg-title">Configurar campos</h2>
          <p className="d4-cfg-sub">Visível apenas para admin e gestor</p>
        </div>
        {onClose ? (
          <button type="button" className="d4-btn" data-variant="icon" onClick={onClose} aria-label="Fechar configurações">
            <IconX aria-hidden="true" />
          </button>
        ) : null}
      </div>

      {entities.length > 1 ? (
        <div className="d4-seg" role="group" aria-label="Campos de">
          {entities.map((ent) => (
            <button
              key={ent}
              type="button"
              className="d4-seg-item"
              aria-pressed={activeEntity === ent}
              onClick={() => setActiveEntity(ent)}
            >
              {ENTITY_LABEL[ent]}
            </button>
          ))}
        </div>
      ) : null}

      <EntityFieldsSectionD4 entity={activeEntity} panelCtx={panelCtx} />

      {isAdmin ? (
        <EntityGroupsSectionD4 entity={activeEntity} sections={effectiveSections} onSectionsChange={setLocalSections} />
      ) : null}

      {isAdmin && effectiveSections.length > 0 ? (
        <section className="d4-cfg-sec">
          <h3 className="d4-cfg-eyebrow">Blocos do painel</h3>
          <ul className="d4-cfg-list">
            {effectiveSections.map((s) => (
              <li key={s.id} className="d4-cfg-row">
                <span className="d4-cfg-main">
                  <span className="d4-cfg-name" data-hidden={s.hidden ? "true" : undefined}>
                    {s.label}
                  </span>
                </span>
                {s.fixed ? (
                  <span className="d4-cfg-meta">Fixo</span>
                ) : (
                  <button
                    type="button"
                    className="d4-cfg-ib"
                    data-on={s.hidden ? undefined : "true"}
                    onClick={() => toggleSection(s.id)}
                    aria-label={s.hidden ? "Mostrar bloco" : "Ocultar bloco"}
                  >
                    {s.hidden ? <IconEyeOff aria-hidden="true" /> : <IconEye aria-hidden="true" />}
                  </button>
                )}
              </li>
            ))}
          </ul>
          {localSections ? (
            <div className="d4-cfg-foot">
              <button type="button" className="d4-btn" data-variant="ghost" onClick={() => setLocalSections(null)}>
                Cancelar
              </button>
              <button type="button" className="d4-btn d4-btn-primary" onClick={saveSections} disabled={saveAdminPending}>
                {saveAdminPending ? <IconLoader2 aria-hidden="true" className="animate-spin" /> : <IconCheck aria-hidden="true" />}
                Salvar layout
              </button>
            </div>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}

/* ─────────── campos por entidade, com arrastar ─────────── */

function EntityFieldsSectionD4({ entity, panelCtx }: { entity: FieldConfigEntity; panelCtx: PanelConfigContext }) {
  const qc = useQueryClient();
  const queryKey = ["field-config-fields", entity];

  const invalidatePanels = () => {
    qc.invalidateQueries({ queryKey });
    qc.invalidateQueries({ queryKey: ["contact-sidebar"] });
    qc.invalidateQueries({ queryKey: ["deal-detail-v2"] });
  };

  const { data: rawFields = [], isLoading, error } = useQuery({
    queryKey,
    queryFn: () => fetchFields(entity),
  });

  // Ordem otimista do arraste: vale até o servidor devolver a lista nova (outra referência de `rawFields`).
  const [localOrder, setLocalOrder] = React.useState<{ base: CustomFieldItem[]; list: CustomFieldItem[] } | null>(null);
  const fields = localOrder && localOrder.base === rawFields ? localOrder.list : sortedFields(rawFields, panelCtx);

  const [formOpen, setFormOpen] = React.useState(false);
  const [editItem, setEditItem] = React.useState<CustomFieldItem | null>(null);
  const formRef = React.useRef<HTMLDivElement | null>(null);

  const openCreate = () => {
    setEditItem(null);
    setFormOpen(true);
  };
  const openEdit = (f: CustomFieldItem) => {
    setEditItem(f);
    setFormOpen(true);
  };
  const closeForm = () => {
    setFormOpen(false);
    setEditItem(null);
  };

  const { confirm, dialog: confirmDialog } = useConfirm();
  const askDelete = async (f: CustomFieldItem) => {
    const ok = await confirm({
      title: `Excluir o campo "${f.label}"?`,
      description: "Todos os valores preenchidos nele serão perdidos.",
      confirmLabel: "Excluir campo",
      destructive: true,
    });
    if (ok) deleteMutation.mutate(f.id);
  };
  const deleteMutation = useMutation({
    mutationFn: deleteField,
    onSuccess: () => {
      invalidatePanels();
      toast.success("Campo excluído");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const reorderMutation = useMutation({
    mutationFn: async (ordered: CustomFieldItem[]) => {
      const visible = ordered.filter((f) => f.inboxLeadPanelOrder !== null && f.inboxLeadPanelOrder !== undefined);
      await Promise.all(visible.map((f, idx) => updateField(f.id, { inboxLeadPanelOrder: idx })));
    },
    onSuccess: () => invalidatePanels(),
    onError: (e: Error) => {
      toast.error(e.message);
      setLocalOrder(null);
    },
  });

  const visibilityMutation = useMutation({
    mutationFn: async ({ id, visible, maxOrder }: { id: string; visible: boolean; maxOrder: number }) => {
      if (panelCtx === "deal") return updateField(id, { showInDealPanel: visible });
      return updateField(id, {
        showInInboxLeadPanel: visible,
        inboxLeadPanelOrder: visible ? maxOrder : null,
      });
    },
    onSuccess: () => invalidatePanels(),
    onError: (e: Error) => toast.error(e.message),
  });

  const toggleVisibility = (f: CustomFieldItem) => {
    const isVisible = panelCtx === "deal" ? f.showInDealPanel === true : f.showInInboxLeadPanel === true;
    const maxOrder = fields.reduce((acc, cur) => {
      const o = cur.inboxLeadPanelOrder ?? -1;
      return o > acc ? o : acc;
    }, -1);
    visibilityMutation.mutate({ id: f.id, visible: !isVisible, maxOrder: maxOrder + 1 });
  };

  const onDragEnd = (result: DropResult) => {
    if (!result.destination) return;
    const src = result.source.index;
    const dst = result.destination.index;
    if (src === dst) return;
    const reordered = [...fields];
    const [moved] = reordered.splice(src, 1);
    reordered.splice(dst, 0, moved);
    setLocalOrder({ base: rawFields, list: reordered });
    reorderMutation.mutate(reordered);
  };

  const panelLabel = panelCtx === "deal" ? "Painel do Negócio" : "Inbox";

  return (
    <section className="d4-cfg-sec">
      {confirmDialog}
      <div className="d4-cfg-sechead">
        <div className="d4-cfg-headtxt">
          <h3 className="d4-cfg-eyebrow">Campos de {ENTITY_LABEL[entity]}</h3>
          <p className="d4-cfg-sub">Visibilidade: {panelLabel}</p>
        </div>
        <button type="button" className="d4-btn d4-btn-primary" onClick={openCreate}>
          <IconPlus aria-hidden="true" />
          Adicionar
        </button>
      </div>

      {isLoading ? (
        <D4State kind="loading" title="Carregando campos" headingLevel={4} />
      ) : error ? (
        <div className="d4-cfg-error" role="alert">
          <IconAlertCircle aria-hidden="true" />
          <span>Erro ao carregar campos</span>
        </div>
      ) : fields.length === 0 ? (
        <div className="d4-cfg-empty">
          <p>Nenhum campo criado ainda.</p>
          <button type="button" className="d4-btn" onClick={openCreate}>
            <IconPlus aria-hidden="true" /> Criar campo
          </button>
        </div>
      ) : (
        <DragDropContext onDragEnd={onDragEnd}>
          <Droppable droppableId={`fields-${entity}`}>
            {(provided, snapshot) => (
              <div
                ref={provided.innerRef}
                {...provided.droppableProps}
                className="d4-cfg-list"
                data-over={snapshot.isDraggingOver ? "true" : undefined}
              >
                {fields.map((f, i) => (
                  <Draggable key={f.id} draggableId={f.id} index={i}>
                    {(dragProvided, dragSnapshot) => {
                      const isVisible = panelCtx === "deal" ? f.showInDealPanel === true : f.showInInboxLeadPanel === true;
                      return (
                        <div
                          ref={dragProvided.innerRef}
                          {...dragProvided.draggableProps}
                          style={d4DragStyle(dragProvided.draggableProps.style)}
                          className="d4-cfg-row"
                          data-off={isVisible ? undefined : "true"}
                          data-dragging={dragSnapshot.isDragging ? "true" : undefined}
                        >
                          <div {...dragProvided.dragHandleProps} className="d4-cfg-grip" aria-label="Arrastar para reordenar">
                            <IconGripVertical aria-hidden="true" />
                          </div>
                          <div className="d4-cfg-main">
                            <span className="d4-cfg-name" data-muted={isVisible ? undefined : "true"}>
                              {f.label}
                            </span>
                            <span className="d4-cfg-meta">
                              {TYPE_LABEL[f.type] ?? f.type}
                              {f.required ? <span className="d4-cfg-req">Obrigatório</span> : null}
                            </span>
                          </div>
                          <D4Tip>
                            <button
                              type="button"
                              className="d4-cfg-ib"
                              data-on={isVisible ? "true" : undefined}
                              onClick={() => toggleVisibility(f)}
                              disabled={visibilityMutation.isPending}
                              aria-label={isVisible ? "Ocultar do painel" : "Exibir no painel"}
                              title={isVisible ? "Visível no painel" : "Oculto do painel"}
                            >
                              {isVisible ? <IconEye aria-hidden="true" /> : <IconEyeOff aria-hidden="true" />}
                            </button>
                          </D4Tip>
                          <button type="button" className="d4-cfg-ib" onClick={() => openEdit(f)} aria-label="Editar campo">
                            <IconPencil aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            className="d4-cfg-ib"
                            data-danger="true"
                            onClick={() => void askDelete(f)}
                            aria-label="Excluir campo"
                            disabled={deleteMutation.isPending}
                          >
                            <IconTrash aria-hidden="true" />
                          </button>
                        </div>
                      );
                    }}
                  </Draggable>
                ))}
                {provided.placeholder}
              </div>
            )}
          </Droppable>
        </DragDropContext>
      )}

      {formOpen ? (
        <div ref={formRef}>
          <FieldFormD4
            entity={entity}
            initial={editItem}
            onCancel={closeForm}
            onSaved={() => {
              invalidatePanels();
              closeForm();
              toast.success(editItem ? "Campo atualizado" : "Campo criado");
            }}
          />
        </div>
      ) : null}
    </section>
  );
}

/* ─────────── grupos de campos personalizados ─────────── */

function EntityGroupsSectionD4({
  entity,
  sections,
  onSectionsChange,
}: {
  entity: FieldConfigEntity;
  sections: SectionConfig[];
  onSectionsChange: (next: SectionConfig[]) => void;
}) {
  const { data: allFields = [] } = useQuery({
    queryKey: ["field-config-fields", entity],
    queryFn: () => fetchFields(entity),
  });

  const groups = sections.filter((s) => s.kind === "custom_fields_group" && s.entity === entity);
  const assigned = new Set(groups.flatMap((g) => g.fields.map((f) => f.id)));
  const orphans = allFields.filter((f) => !assigned.has(f.id));

  const [newName, setNewName] = React.useState("");

  const genGroupId = () => `cfg_${entity}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;

  const addGroup = () => {
    const label = newName.trim();
    if (!label) return;
    const next: SectionConfig = {
      id: genGroupId(),
      label,
      kind: "custom_fields_group",
      entity,
      fields: [],
      collapsedDefault: false,
    };
    onSectionsChange([...sections, next]);
    setNewName("");
  };

  const renameGroup = (groupId: string, label: string) => {
    onSectionsChange(sections.map((s) => (s.id === groupId ? { ...s, label } : s)));
  };
  const { confirm, dialog: confirmDialog } = useConfirm();
  const deleteGroup = async (groupId: string) => {
    const group = sections.find((s) => s.id === groupId);
    const ok = await confirm({
      title: `Excluir o grupo "${group?.label ?? ""}"?`,
      description: "Os campos do grupo continuam existindo e voltam para “Sem grupo”.",
      confirmLabel: "Excluir grupo",
      destructive: true,
    });
    if (!ok) return;
    onSectionsChange(sections.filter((s) => s.id !== groupId));
  };
  const assignField = (groupId: string, fieldId: string, fieldLabel: string) => {
    onSectionsChange(
      sections.map((s) => {
        if (s.id === groupId) {
          if (s.fields.some((f) => f.id === fieldId)) return s;
          return { ...s, fields: [...s.fields, { id: fieldId, label: fieldLabel }] };
        }
        if (s.kind === "custom_fields_group" && s.entity === entity) {
          return { ...s, fields: s.fields.filter((f) => f.id !== fieldId) };
        }
        return s;
      }),
    );
  };
  const removeFieldFromGroup = (groupId: string, fieldId: string) => {
    onSectionsChange(sections.map((s) => (s.id === groupId ? { ...s, fields: s.fields.filter((f) => f.id !== fieldId) } : s)));
  };

  return (
    <section className="d4-cfg-sec">
      {confirmDialog}
      <h3 className="d4-cfg-eyebrow">Grupos de campos personalizados</h3>
      <div className="d4-cfg-stack">
        {groups.map((g) => (
          <GroupCardD4
            key={g.id}
            group={g}
            allFields={allFields}
            orphans={orphans}
            onRename={(label) => renameGroup(g.id, label)}
            onDelete={() => void deleteGroup(g.id)}
            onAssign={(fieldId, fieldLabel) => assignField(g.id, fieldId, fieldLabel)}
            onRemoveField={(fieldId) => removeFieldFromGroup(g.id, fieldId)}
          />
        ))}

        {orphans.length > 0 ? (
          <div className="d4-cfg-card" data-dashed="true">
            <p className="d4-cfg-meta">Sem grupo ({orphans.length})</p>
            <div className="d4-cfg-chips">
              {orphans.map((f) => (
                <span key={f.id} className="d4-cfg-chip">
                  {f.label}
                </span>
              ))}
            </div>
          </div>
        ) : null}

        <div className="d4-cfg-add">
          <D4Input
            type="text"
            className="d4-cfg-addin"
            aria-label="Nome do novo grupo"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addGroup();
              }
            }}
            placeholder="Nome do novo grupo (ex.: Documentos)"
          />
          <button type="button" className="d4-btn d4-btn-primary" onClick={addGroup} disabled={!newName.trim()}>
            <IconPlus aria-hidden="true" /> Grupo
          </button>
        </div>
      </div>
    </section>
  );
}

function GroupCardD4({
  group,
  allFields,
  orphans,
  onRename,
  onDelete,
  onAssign,
  onRemoveField,
}: {
  group: SectionConfig;
  allFields: CustomFieldItem[];
  orphans: CustomFieldItem[];
  onRename: (label: string) => void;
  onDelete: () => void;
  onAssign: (fieldId: string, fieldLabel: string) => void;
  onRemoveField: (fieldId: string) => void;
}) {
  const [editingName, setEditingName] = React.useState(false);
  const [draft, setDraft] = React.useState(group.label);
  const nameBtn = React.useRef<HTMLButtonElement | null>(null);
  const backToName = React.useRef(false);

  React.useEffect(() => {
    if (!editingName && backToName.current) {
      backToName.current = false;
      nameBtn.current?.focus();
    }
  }, [editingName]);

  const commitRename = () => {
    const v = draft.trim();
    if (v && v !== group.label) onRename(v);
    setEditingName(false);
  };

  const fieldsById = new Map(allFields.map((f) => [f.id, f] as const));

  return (
    <div className="d4-cfg-card">
      <div className="d4-cfg-cardhead">
        {editingName ? (
          <D4Input
            autoFocus
            type="text"
            className="d4-cfg-addin"
            aria-label="Nome do grupo"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commitRename}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                backToName.current = true;
                commitRename();
              } else if (e.key === "Escape") {
                e.preventDefault();
                e.stopPropagation();
                backToName.current = true;
                setDraft(group.label);
                setEditingName(false);
              }
            }}
          />
        ) : (
          <button
            type="button"
            ref={nameBtn}
            className="d4-cfg-gname"
            onClick={() => {
              setDraft(group.label);
              setEditingName(true);
            }}
          >
            {group.label}
          </button>
        )}
        <button type="button" className="d4-cfg-ib" data-danger="true" onClick={onDelete} aria-label="Excluir grupo">
          <IconTrash aria-hidden="true" />
        </button>
      </div>

      <div className="d4-cfg-chips">
        {group.fields.length === 0 ? <span className="d4-cfg-meta">Nenhum campo neste grupo.</span> : null}
        {group.fields.map((f) => {
          const def = fieldsById.get(f.id);
          const label = def?.label ?? f.label;
          const missing = !def;
          return (
            <span key={f.id} className="d4-cfg-chip" data-missing={missing ? "true" : undefined} title={missing ? "Campo excluído (será ignorado)" : undefined}>
              {label}
              <button type="button" className="d4-cfg-chipx" onClick={() => onRemoveField(f.id)} aria-label={`Remover ${label} deste grupo`}>
                <IconX aria-hidden="true" />
              </button>
            </span>
          );
        })}
      </div>

      <div className="d4-cfg-pick">
        <D4Select
          aria-label={`Adicionar campo ao grupo ${group.label}`}
          className="d4-cfg-pickbtn"
          placeholder={orphans.length === 0 ? "Sem campos disponíveis" : "Adicionar campo"}
          disabled={orphans.length === 0}
          value={null}
          options={orphans.map((f) => ({ value: f.id, label: f.label, trailing: TYPE_LABEL[f.type] ?? f.type }))}
          onValueChange={(id) => {
            const f = orphans.find((o) => o.id === id);
            if (f) onAssign(f.id, f.label);
          }}
        />
      </div>
    </div>
  );
}

/* ─────────── formulário de campo ─────────── */

function FieldFormD4({
  entity,
  initial,
  onCancel,
  onSaved,
}: {
  entity: FieldConfigEntity;
  initial: CustomFieldItem | null;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const isEdit = !!initial;
  const [activeTab, setActiveTab] = React.useState<"campos" | "formatacao">("campos");
  const [label, setLabel] = React.useState(initial?.label ?? "");
  const [type, setType] = React.useState(initial?.type ?? "TEXT");
  const [required, setRequired] = React.useState(initial?.required ?? false);
  const [options, setOptions] = React.useState<string[]>(initial?.options ?? []);
  const [optionsError, setOptionsError] = React.useState<string | null>(null);
  const [optionDraft, setOptionDraft] = React.useState("");
  const [highlightRules, setHighlightRules] = React.useState<HighlightRule[]>(() => parseHighlightRules(initial?.highlightRules ?? []));
  const root = React.useRef<HTMLDivElement | null>(null);

  // Abre o formulário já com o cursor no nome (ele surge no fim da lista).
  React.useEffect(() => {
    root.current?.scrollIntoView?.({ block: "nearest" });
    root.current?.querySelector<HTMLInputElement>("input")?.focus();
  }, []);

  const showOptions = type === "SELECT" || type === "MULTI_SELECT";

  function addOption() {
    const value = optionDraft.trim();
    if (!value || options.includes(value)) {
      setOptionDraft("");
      return;
    }
    setOptions((prev) => [...prev, value]);
    setOptionDraft("");
    setOptionsError(null);
  }

  function removeOption(index: number) {
    setOptions((prev) => prev.filter((_, i) => i !== index));
  }

  const mutation = useMutation({
    mutationFn: async () => {
      if (isEdit && initial) {
        return updateField(initial.id, { label, type, options, required, highlightRules });
      }
      return createField({ label, type, options, required, entity });
    },
    onSuccess: onSaved,
    onError: (e: Error) => toast.error(e.message),
  });

  function handleSubmit() {
    if (showOptions && options.length === 0) {
      setOptionsError("Adicione pelo menos uma alternativa");
      return;
    }
    setOptionsError(null);
    mutation.mutate();
  }

  return (
    <div
      ref={root}
      className="d4-cfg-form"
      role="group"
      aria-label={isEdit ? "Editar campo" : "Novo campo"}
      onKeyDown={(e) => {
        // Esc fecha só o formulário (nunca a janela de trás); lista aberta por cima fecha a si mesma.
        if (e.key !== "Escape" || e.defaultPrevented || e.nativeEvent.isComposing) return;
        e.preventDefault();
        e.stopPropagation();
        onCancel();
      }}
    >
      <div className="d4-cfg-formhead">
        <h4 className="d4-cfg-formtitle">{isEdit ? "Editar campo" : "Novo campo"}</h4>
        {isEdit ? (
          <div className="d4-seg" role="group" aria-label="Seção do campo">
            {(["campos", "formatacao"] as const).map((tab) => (
              <button key={tab} type="button" className="d4-seg-item" aria-pressed={activeTab === tab} onClick={() => setActiveTab(tab)}>
                {tab === "formatacao" ? <IconSparkles aria-hidden="true" /> : null}
                {tab === "campos" ? "Campos" : "Formatação"}
                {tab === "formatacao" && highlightRules.length > 0 ? <span className="d4-cfg-count">{highlightRules.length}</span> : null}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      {activeTab === "campos" ? (
        <div className="d4-cfg-fields">
          <D4Field label="Label (exibição)">
            <D4Input type="text" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Ex.: Tipo de Inscrição" />
          </D4Field>

          {!isEdit ? (
            <D4Field label="Tipo">
              <D4Select options={TYPES.map((t) => ({ value: t.value, label: t.label }))} value={type} onValueChange={setType} />
            </D4Field>
          ) : null}

          {showOptions ? (
            <D4Field
              label="Alternativas"
              hint="Opções exibidas na lista de seleção"
              error={optionsError ?? undefined}
            >
              <div className="d4-cfg-chips">
                {options.length === 0 ? <span className="d4-cfg-meta">Adicione pelo menos uma alternativa</span> : null}
                {options.map((opt, i) => (
                  <span key={`${opt}-${i}`} className="d4-cfg-chip">
                    {opt}
                    <D4Tip>
                      <button type="button" className="d4-cfg-chipx" onClick={() => removeOption(i)} aria-label={`Remover "${opt}"`} title={`Remover "${opt}"`}>
                        <IconX aria-hidden="true" />
                      </button>
                    </D4Tip>
                  </span>
                ))}
              </div>
              <div className="d4-cfg-add">
                <D4Input
                  type="text"
                  value={optionDraft}
                  onChange={(e) => setOptionDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addOption();
                    }
                  }}
                  placeholder="Nova alternativa"
                />
                <button type="button" className="d4-btn" onClick={addOption}>
                  Adicionar
                </button>
              </div>
            </D4Field>
          ) : null}

          <D4Checkbox label="Campo obrigatório" checked={required} onChange={(e) => setRequired(e.target.checked)} />
        </div>
      ) : (
        <HighlightRuleEditorD4 rules={highlightRules} onChange={setHighlightRules} />
      )}

      <div className="d4-cfg-foot">
        <button type="button" className="d4-btn" data-variant="ghost" onClick={onCancel}>
          Cancelar
        </button>
        <button type="button" className="d4-btn d4-btn-primary" onClick={handleSubmit} disabled={mutation.isPending || !label.trim()}>
          {mutation.isPending ? <IconLoader2 aria-hidden="true" className="animate-spin" /> : <IconCheck aria-hidden="true" />}
          {isEdit ? "Salvar" : "Criar"}
        </button>
      </div>
    </div>
  );
}

/* ─────────── regras de destaque ─────────── */

function HighlightRuleEditorD4({ rules, onChange }: { rules: HighlightRule[]; onChange: (rules: HighlightRule[]) => void }) {
  const addRule = () => onChange([...rules, { op: "equals", value: "", severity: "danger" }]);
  const updateRule = (idx: number, patch: Partial<HighlightRule>) => onChange(rules.map((r, i) => (i === idx ? { ...r, ...patch } : r)));
  const removeRule = (idx: number) => onChange(rules.filter((_, i) => i !== idx));
  const needsValue = (op: HighlightOp) => op !== "empty" && op !== "notEmpty";

  return (
    <div className="d4-cfg-fields">
      <p className="d4-cfg-sub">
        Quando uma condição for verdadeira, o valor será exibido como um badge colorido. A primeira regra que casar prevalece.
      </p>

      {rules.length === 0 ? (
        <div className="d4-cfg-empty">
          <p>Nenhuma regra configurada</p>
          <button type="button" className="d4-btn" onClick={addRule}>
            <IconPlus aria-hidden="true" /> Adicionar primeira regra
          </button>
        </div>
      ) : null}

      {rules.map((rule, idx) => {
        const colors = SEVERITY_COLORS[rule.severity];
        return (
          <div key={idx} className="d4-cfg-card">
            <div className="d4-cfg-rulerow">
              <D4Select
                aria-label={`Condição da regra ${idx + 1}`}
                className="d4-cfg-op"
                options={OP_OPTIONS.map((op) => ({ value: op, label: OP_LABELS[op] }))}
                value={rule.op}
                onValueChange={(v) => updateRule(idx, { op: v as HighlightOp, value: "" })}
              />
              {needsValue(rule.op) ? (
                <D4Input
                  type="text"
                  aria-label={`Valor da regra ${idx + 1}`}
                  value={rule.value ?? ""}
                  onChange={(e) => updateRule(idx, { value: e.target.value })}
                  placeholder="valor..."
                />
              ) : null}
              <button type="button" className="d4-cfg-ib" data-danger="true" onClick={() => removeRule(idx)} aria-label="Remover regra">
                <IconTrash aria-hidden="true" />
              </button>
            </div>

            <div className="d4-cfg-sev" role="group" aria-label={`Cor da regra ${idx + 1}`}>
              {SEVERITY_OPTIONS.map((s) => {
                const c = SEVERITY_COLORS[s.value];
                const active = rule.severity === s.value;
                return (
                  <button
                    key={s.value}
                    type="button"
                    className={cn("d4-cfg-sevbtn")}
                    aria-pressed={active}
                    onClick={() => updateRule(idx, { severity: s.value })}
                    title={c.label}
                    aria-label={c.label}
                  >
                    <span aria-hidden="true">{s.icon}</span> {c.label}
                  </button>
                );
              })}
            </div>

            <D4Field label="Badge" optional>
              <D4Input
                type="text"
                value={rule.label ?? ""}
                onChange={(e) => updateRule(idx, { label: e.target.value || undefined })}
                placeholder="Padrão: usa o valor do campo"
              />
            </D4Field>

            <div className="d4-cfg-preview">
              <span className="d4-cfg-meta">Preview</span>
              <span
                style={{ backgroundColor: colors.bg, color: colors.text, border: `1px solid ${colors.border}` }}
                className="d4-cfg-badge"
              >
                {rule.label?.trim() || rule.value?.trim() || "valor do campo"}
              </span>
            </div>
          </div>
        );
      })}

      {rules.length > 0 ? (
        <button type="button" className="d4-btn" onClick={addRule}>
          <IconPlus aria-hidden="true" /> Adicionar regra
        </button>
      ) : null}
    </div>
  );
}
