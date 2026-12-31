"use client";

import {
  D4Badge,
  D4Callout,
  D4Field,
  D4Input,
  D4OptionCard,
  D4OptionGroup,
  D4Select,
  D4State,
  D4StepPanel,
  D4Steps,
  D4StepsFooter,
  D4Switch,
  D4Textarea,
} from "@/components/crm/d4";
import { D4O2Group, D4O2Row } from "@/components/crm/d4/d4-config-o2";
import { FormDialog } from "@/components/ui/form-dialog";
import { D4FormSkeleton } from "@/components/crm/d4/d4-skeleton";

import { capabilityMeta } from "./constants";
import { SchemaFields } from "./schema-fields";
import type { CatalogTemplate, OverridePolicy, SerializedCapability } from "./types";

const STEPS = [
  { id: "inicio", label: "Início" },
  { id: "capacidades", label: "O que tem" },
  { id: "revisao", label: "Revisão" },
] as const;

/** O que o produto pode fazer com o que o catálogo definiu (`overridePolicy` da API). */
const POLICY_OPTIONS: { value: OverridePolicy; label: string; description: string }[] = [
  { value: "DEFAULT", label: "Pode mudar", description: "O produto começa com isto e pode mudar" },
  { value: "LOCKED", label: "Não pode mudar", description: "O produto segue sempre o catálogo" },
  { value: "OPEN", label: "Cada produto decide", description: "O catálogo não impõe; o produto define do zero" },
];

export type CapStateD4 = {
  enabled: boolean;
  mode: string;
  config: Record<string, unknown>;
  overridePolicy: OverridePolicy;
};

/**
 * Novo/Editar catálogo na nova interface: a janela inteira (passos, corpo e
 * rodapé D4). O protótipo não desenhou esta janela; segue o assistente de
 * "Nova automação". Estado, validação e chamadas ficam no `CatalogWizard`.
 */
export function CatalogWizardD4({
  isEdit,
  step,
  onStep,
  name,
  onName,
  description,
  onDescription,
  templates,
  activeTemplateId,
  onTemplate,
  capabilities,
  capsLoading,
  capsError,
  onRetry,
  stateOf,
  onToggle,
  onConfig,
  onMode,
  onPolicy,
  affectedProducts,
  saving,
  onCancel,
  onSave,
}: {
  isEdit: boolean;
  step: number;
  onStep: (n: number) => void;
  name: string;
  onName: (v: string) => void;
  description: string;
  onDescription: (v: string) => void;
  templates: CatalogTemplate[];
  activeTemplateId: string | null;
  onTemplate: (id: string | null) => void;
  capabilities: SerializedCapability[];
  capsLoading: boolean;
  capsError: boolean;
  onRetry: () => void;
  stateOf: (cap: SerializedCapability) => CapStateD4;
  onToggle: (key: string) => void;
  onConfig: (key: string, cfg: Record<string, unknown>) => void;
  onMode: (key: string, mode: string, cfg: Record<string, unknown>) => void;
  onPolicy: (key: string, p: OverridePolicy) => void;
  affectedProducts: number;
  saving: boolean;
  onCancel: () => void;
  onSave: () => void;
}) {
  const current = STEPS[step].id;
  const enabled = capabilities.filter((c) => stateOf(c).enabled);
  return (
    <FormDialog
      open
      onOpenChange={(o) => !o && onCancel()}
      size="lg"
      className="d4-o2-dlg"
      busy={saving}
      title={isEdit ? "Editar catálogo" : "Novo catálogo"}
      description={
        isEdit
          ? "Mude o que os produtos deste catálogo têm em comum."
          : "Responda sobre o seu negócio e o catálogo monta as regras dos produtos."
      }
      footer={
        <D4StepsFooter
          index={step}
          count={STEPS.length}
          onCancel={onCancel}
          onBack={() => onStep(step - 1)}
          onNext={() => onStep(step + 1)}
          onFinish={onSave}
          busy={saving}
          blockedReason={name.trim() ? undefined : "Dê um nome ao catálogo"}
          labels={{ finish: isEdit ? "Salvar" : "Criar catálogo" }}
        />
      }
    >
      <div className="d4-o2-form">
        <D4Steps
          steps={STEPS}
          current={current}
          busy={saving}
          onSelect={(id) => onStep(STEPS.findIndex((s) => s.id === id))}
          aria-label="Passos do catálogo"
        />

        <D4StepPanel step="inicio" current={current} title="Início" titleHidden>
          <D4Field label="Nome">
            <D4Input
              value={name}
              onChange={(e) => onName(e.target.value)}
              placeholder="Ex.: Cursos 2026, Loja online"
              autoComplete="off"
            />
          </D4Field>
          <D4Field label="Descrição" optional>
            <D4Textarea
              rows={3}
              value={description}
              onChange={(e) => onDescription(e.target.value)}
              placeholder="Para que serve este catálogo"
            />
          </D4Field>
          {!isEdit && templates.length > 0 ? (
            <D4OptionGroup legend="Começar de um modelo" hint="O modelo já marca as respostas mais comuns. Você ajusta no próximo passo.">
              <D4OptionCard
                name="d4-o2-tpl"
                title="Do zero"
                checked={activeTemplateId === null}
                onChange={() => onTemplate(null)}
              />
              {templates.map((t) => (
                <D4OptionCard
                  key={t.id}
                  name="d4-o2-tpl"
                  title={t.name}
                  checked={activeTemplateId === t.id}
                  onChange={() => onTemplate(t.id)}
                />
              ))}
            </D4OptionGroup>
          ) : null}
        </D4StepPanel>

        <D4StepPanel step="capacidades" current={current} title="O que os produtos deste catálogo têm?">
          {capsLoading ? (
            <D4FormSkeleton fields={3} />
          ) : capsError ? (
            <D4State
              kind="error"
              title="Não deu para carregar as perguntas"
              text="Confira a conexão e tente de novo."
              headingLevel={4}
              actions={
                <button type="button" className="d4-btn" onClick={onRetry}>
                  Tentar de novo
                </button>
              }
            />
          ) : (
            capabilities.map((cap) => {
              const st = stateOf(cap);
              const question = capabilityMeta(cap.key).question || cap.label;
              return (
                <div key={cap.key} className="d4-o2-cap" role="group" aria-label={question}>
                  <D4Switch label={question} description={cap.description} checked={st.enabled} onCheckedChange={() => onToggle(cap.key)} />
                  {st.enabled ? (
                    <div className="d4-o2-capbody">
                      <SchemaFields
                        schema={cap.configSchema}
                        mode={st.mode}
                        config={st.config}
                        onChange={(cfg) => onConfig(cap.key, cfg)}
                        onModeChange={(m, cfg) => onMode(cap.key, m, cfg)}
                      />
                      <D4Field label="O produto pode mudar isto?">
                        <D4Select
                          title="O produto pode mudar isto?"
                          className="w-full"
                          options={POLICY_OPTIONS}
                          value={st.overridePolicy}
                          onValueChange={(v) => onPolicy(cap.key, v as OverridePolicy)}
                        />
                      </D4Field>
                    </div>
                  ) : null}
                </div>
              );
            })
          )}
        </D4StepPanel>

        <D4StepPanel step="revisao" current={current} title={name.trim() || "Catálogo sem nome"}>
          {description.trim() ? <p className="d4-fld-hint">{description}</p> : null}
          {isEdit && affectedProducts > 0 ? (
            <D4Callout tone="warning">
              {affectedProducts === 1 ? "1 produto usa este catálogo." : `${affectedProducts} produtos usam este catálogo.`} O que
              está como “Não pode mudar” passa a valer para {affectedProducts === 1 ? "ele" : "todos"} na hora.
            </D4Callout>
          ) : null}
          <D4O2Group title={`O que tem (${enabled.length})`}>
            {enabled.length ? (
              <ul className="d4-o2-list">
                {enabled.map((c) => {
                  const Icon = capabilityMeta(c.key).icon;
                  return (
                    <D4O2Row
                      key={c.key}
                      title={c.label}
                      badge={<D4Badge icon={<Icon aria-hidden />}>{POLICY_OPTIONS.find((o) => o.value === stateOf(c).overridePolicy)?.label}</D4Badge>}
                      meta={c.description}
                    />
                  );
                })}
              </ul>
            ) : (
              <p className="d4-fld-hint">Nada ligado: o catálogo só agrupa os produtos. Dá para ligar depois.</p>
            )}
          </D4O2Group>
        </D4StepPanel>
      </div>
    </FormDialog>
  );
}
