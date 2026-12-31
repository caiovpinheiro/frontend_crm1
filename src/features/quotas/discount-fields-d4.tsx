"use client";

import type { ReactNode } from "react";

import { DateInput } from "@/components/ui/date-input";
import { D4Field, D4Input, D4MoneyInput, D4Select, D4Switch } from "@/components/crm/d4";
import { D4O2Group } from "@/components/crm/d4/d4-config-o2";
import { ButtonGlass } from "@/components/crm/button-glass";
import { MoneyInput } from "@/components/ui/money-input";

type DiscountType = "PERCENT" | "FIXED";
type CalcMode = "CASCADE" | "SUM_SIMPLE";

/**
 * Campos de "Categoria de desconto" e "Cota avulsa" na nova interface: os
 * mesmos nas duas janelas. Só desenha; estado e gravação ficam em quem usa.
 */
export function DiscountFieldsD4({
  namePlaceholder,
  name,
  onName,
  type,
  onType,
  value,
  onValue,
  productId,
  onProductId,
  products,
  anyProductLabel,
  productHint,
  scopeExtra,
  validFrom,
  onValidFrom,
  validTo,
  onValidTo,
  exclusionGroup,
  onExclusionGroup,
  maxStacks,
  onMaxStacks,
  calcMode,
  onCalcMode,
  active,
  onActive,
  children,
}: {
  namePlaceholder: string;
  name: string;
  onName: (v: string) => void;
  type: DiscountType;
  onType: (v: DiscountType) => void;
  value: string;
  onValue: (v: string) => void;
  productId: string;
  onProductId: (v: string) => void;
  products: { id: string; name: string }[];
  anyProductLabel: string;
  productHint?: string;
  /** Campos a mais depois do produto (cota avulsa: unidade e quantidade). */
  scopeExtra?: ReactNode;
  validFrom: string;
  onValidFrom: (v: string) => void;
  validTo: string;
  onValidTo: (v: string) => void;
  exclusionGroup: string;
  onExclusionGroup: (v: string) => void;
  maxStacks: string;
  onMaxStacks: (v: string) => void;
  calcMode: CalcMode;
  onCalcMode: (v: CalcMode) => void;
  active: boolean;
  onActive: (v: boolean) => void;
  children?: ReactNode;
}) {
  return (
    <div className="d4-o2-form">
      <D4Field label="Nome" required>
        <D4Input value={name} onChange={(e) => onName(e.target.value)} placeholder={namePlaceholder} autoComplete="off" />
      </D4Field>
      <div className="d4-s2-grid2">
        <D4Field label="Tipo">
          <D4Select
            title="Tipo"
            className="w-full"
            options={[
              { value: "PERCENT", label: "Percentual (%)" },
              { value: "FIXED", label: "Valor fixo (R$)" },
            ]}
            value={type}
            onValueChange={(v) => onType(v as DiscountType)}
          />
        </D4Field>
        <D4Field label="Valor" required>
          {type === "FIXED" ? (
            <MoneyInput as={D4MoneyInput} value={value} onValueChange={onValue} />
          ) : (
            <D4Input type="number" step="0.01" min="0.01" value={value} onChange={(e) => onValue(e.target.value)} />
          )}
        </D4Field>
      </div>
      <D4Field label="Produto" hint={productHint}>
        <D4Select
          title="Produto"
          className="w-full"
          searchable={products.length > 6}
          options={[{ value: "", label: anyProductLabel }, ...products.map((p) => ({ value: p.id, label: p.name }))]}
          value={productId}
          onValueChange={onProductId}
        />
      </D4Field>
      {scopeExtra}
      <div className="d4-s2-grid2">
        <D4Field label="Vale desde">
          <DateInput type="date" value={validFrom} onChange={(e) => onValidFrom(e.target.value)} />
        </D4Field>
        <D4Field label="Vale até" optional>
          <DateInput type="date" value={validTo} onChange={(e) => onValidTo(e.target.value)} />
        </D4Field>
      </div>
      <D4O2Group title="Quando há mais de um desconto">
        <div className="d4-s2-grid2">
          <D4Field label="Grupo de exclusão" optional>
            <D4Input value={exclusionGroup} onChange={(e) => onExclusionGroup(e.target.value)} placeholder="Ex.: bolsas" />
          </D4Field>
          <D4Field label="Combina até">
            <D4Input type="number" min="1" value={maxStacks} onChange={(e) => onMaxStacks(e.target.value)} />
          </D4Field>
        </div>
        <D4Field label="Modo de cálculo">
          <D4Select
            title="Modo de cálculo"
            className="w-full"
            options={[
              { value: "CASCADE", label: "Cascata (padrão)" },
              { value: "SUM_SIMPLE", label: "Soma simples" },
            ]}
            value={calcMode}
            onValueChange={(v) => onCalcMode(v as CalcMode)}
          />
        </D4Field>
      </D4O2Group>
      <D4Switch label="Ativa" checked={active} onCheckedChange={onActive} />
      {children}
    </div>
  );
}

/** Rodapé das duas janelas: Cancelar e o botão principal. */
export function DiscountFooterD4({
  isEdit,
  createLabel,
  canSave,
  saving,
  onCancel,
  onSave,
}: {
  isEdit: boolean;
  createLabel: string;
  canSave: boolean;
  saving: boolean;
  onCancel: () => void;
  onSave: () => void;
}) {
  return (
    <>
      <ButtonGlass type="button" variant="glass" data-d4-role="cancel" onClick={onCancel}>
        Cancelar
      </ButtonGlass>
      <ButtonGlass type="button" variant="primary" disabled={!canSave || saving} aria-busy={saving || undefined} onClick={onSave}>
        {saving ? "Salvando…" : isEdit ? "Salvar" : createLabel}
      </ButtonGlass>
    </>
  );
}
