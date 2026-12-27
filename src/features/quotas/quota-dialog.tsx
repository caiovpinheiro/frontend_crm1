"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { IconLoader2 } from "@tabler/icons-react";
import { toast } from "sonner";

import { useUiD4Active } from "@/hooks/use-ui-d4-active";
import { Button } from "@/components/ui/button";
import { FormDialog } from "@/components/ui/form-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MoneyInput } from "@/components/ui/money-input";
import { apiUrl } from "@/lib/api";
import { D4Field, D4Input, D4Select } from "@/components/crm/d4";

import { SelectSwitch } from "@/components/crm/d4/d4-select-switch";

import { DiscountFieldsD4, DiscountFooterD4 } from "./discount-fields-d4";

type QuotaDetail = {
  id: string;
  name: string;
  discountType: "PERCENT" | "FIXED";
  discountValue: number;
  productId: string | null;
  orgUnitId: string | null;
  qtyTotal: number | null;
  qtyConsumed: number;
  validFrom: string;
  validTo: string | null;
  exclusionGroup: string | null;
  maxStacks: number;
  calcMode: "CASCADE" | "SUM_SIMPLE";
  active: boolean;
};

type ProductOption = { id: string; name: string };
type UnitOption = { id: string; name: string };

const sectionClass =
  "rounded-[var(--radius-lg)] border border-[var(--glass-border)] bg-[var(--glass-bg-base)] p-4";
const sectionTitleClass =
  "mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]";

function toDateInput(iso: string | null): string {
  if (!iso) return "";
  return new Date(iso).toISOString().slice(0, 10);
}

export function QuotaDialog({
  open,
  onOpenChange,
  quotaId,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  quotaId: string | null;
}) {
  const isEdit = Boolean(quotaId);
  const queryClient = useQueryClient();
  const d4 = useUiD4Active();

  const { data: quota } = useQuery({
    queryKey: ["quota", quotaId],
    queryFn: async () => {
      if (!quotaId) return null;
      const res = await fetch(apiUrl(`/api/quotas/${quotaId}`));
      if (!res.ok) return null;
      const data = (await res.json()) as { quota: QuotaDetail };
      return data.quota;
    },
    enabled: open && Boolean(quotaId),
  });

  const { data: products = [] } = useQuery({
    queryKey: ["quotas-products"],
    queryFn: async () => {
      const res = await fetch(apiUrl(`/api/products?perPage=200`));
      if (!res.ok) return [] as ProductOption[];
      const data = (await res.json()) as { products: ProductOption[] };
      return data.products;
    },
    enabled: open,
  });
  const { data: units = [] } = useQuery({
    queryKey: ["quotas-org-units"],
    queryFn: async () => {
      const res = await fetch(apiUrl(`/api/org-units`));
      if (!res.ok) return [] as UnitOption[];
      const data = (await res.json()) as { items?: UnitOption[]; orgUnits?: UnitOption[] };
      return data.items ?? data.orgUnits ?? [];
    },
    enabled: open,
  });

  const [name, setName] = React.useState("");
  const [discountType, setDiscountType] = React.useState<"PERCENT" | "FIXED">("PERCENT");
  const [discountValue, setDiscountValue] = React.useState("10");
  const [productId, setProductId] = React.useState<string>("");
  const [orgUnitId, setOrgUnitId] = React.useState<string>("");
  const [qtyTotal, setQtyTotal] = React.useState<string>("");
  const [validFrom, setValidFrom] = React.useState(() =>
    new Date().toISOString().slice(0, 10),
  );
  const [validTo, setValidTo] = React.useState("");
  const [exclusionGroup, setExclusionGroup] = React.useState("");
  const [maxStacks, setMaxStacks] = React.useState("1");
  const [calcMode, setCalcMode] = React.useState<"CASCADE" | "SUM_SIMPLE">("CASCADE");
  const [active, setActive] = React.useState(true);

  React.useEffect(() => {
    if (!open) return;
    if (quota) {
      setName(quota.name);
      setDiscountType(quota.discountType);
      setDiscountValue(String(quota.discountValue));
      setProductId(quota.productId ?? "");
      setOrgUnitId(quota.orgUnitId ?? "");
      setQtyTotal(quota.qtyTotal === null ? "" : String(quota.qtyTotal));
      setValidFrom(toDateInput(quota.validFrom));
      setValidTo(toDateInput(quota.validTo));
      setExclusionGroup(quota.exclusionGroup ?? "");
      setMaxStacks(String(quota.maxStacks));
      setCalcMode(quota.calcMode);
      setActive(quota.active);
    } else if (!isEdit) {
      setName("");
      setDiscountType("PERCENT");
      setDiscountValue("10");
      setProductId("");
      setOrgUnitId("");
      setQtyTotal("");
      setValidFrom(new Date().toISOString().slice(0, 10));
      setValidTo("");
      setExclusionGroup("");
      setMaxStacks("1");
      setCalcMode("CASCADE");
      setActive(true);
    }
  }, [open, quota, isEdit]);

  const saveMut = useMutation({
    mutationFn: async () => {
      const payload = {
        name,
        discountType,
        discountValue: Number(discountValue),
        productId: productId || null,
        orgUnitId: orgUnitId || null,
        qtyTotal: qtyTotal === "" ? null : Number(qtyTotal),
        validFrom: validFrom || undefined,
        validTo: validTo || null,
        exclusionGroup: exclusionGroup || null,
        maxStacks: Number(maxStacks) || 1,
        calcMode,
        active,
      };
      const url = quotaId ? `/api/quotas/${quotaId}` : `/api/quotas`;
      const method = quotaId ? "PATCH" : "POST";
      const res = await fetch(apiUrl(url), {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { message?: string };
        throw new Error(data.message || "Erro ao salvar cota");
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["quotas"] });
      queryClient.invalidateQueries({ queryKey: ["quota", quotaId] });
      toast.success(isEdit ? "Cota atualizada." : "Cota criada.");
      onOpenChange(false);
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Erro"),
  });

  const canSave = name.trim().length > 0 && Number(discountValue) > 0;

  if (d4) {
    return (
      <FormDialog
        open={open}
        onOpenChange={onOpenChange}
        size="lg"
        className="d4-o2-dlg"
        title={isEdit ? "Editar cota" : "Nova cota de desconto"}
        description="Desconto com quantidade, validade e regras para somar com outros."
        footer={
          <DiscountFooterD4
            isEdit={isEdit}
            createLabel="Criar cota"
            canSave={canSave}
            saving={saveMut.isPending}
            onCancel={() => onOpenChange(false)}
            onSave={() => saveMut.mutate()}
          />
        }
      >
        <DiscountFieldsD4
          namePlaceholder="Ex.: Cupom Estudante 20%"
          anyProductLabel="Qualquer produto"
          scopeExtra={
            <div className="d4-s2-grid2">
              <D4Field label="Unidade">
                <D4Select
                  title="Unidade"
                  className="w-full"
                  searchable={units.length > 6}
                  options={[{ value: "", label: "Qualquer unidade" }, ...units.map((u) => ({ value: u.id, label: u.name }))]}
                  value={orgUnitId}
                  onValueChange={setOrgUnitId}
                />
              </D4Field>
              <D4Field label="Total" optional>
                <D4Input
                  type="number"
                  min="0"
                  value={qtyTotal}
                  placeholder="Sem limite"
                  onChange={(e) => setQtyTotal(e.target.value)}
                />
              </D4Field>
            </div>
          }
          name={name}
          onName={setName}
          type={discountType}
          onType={setDiscountType}
          value={discountValue}
          onValue={setDiscountValue}
          productId={productId}
          onProductId={setProductId}
          products={products}
          validFrom={validFrom}
          onValidFrom={setValidFrom}
          validTo={validTo}
          onValidTo={setValidTo}
          exclusionGroup={exclusionGroup}
          onExclusionGroup={setExclusionGroup}
          maxStacks={maxStacks}
          onMaxStacks={setMaxStacks}
          calcMode={calcMode}
          onCalcMode={setCalcMode}
          active={active}
          onActive={setActive}
        />
      </FormDialog>
    );
  }

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      size="md"
      title={isEdit ? "Editar cota" : "Nova cota de desconto"}
      description="Cupom de desconto com estoque, vigência e regras de cumulatividade."
      footer={
        <>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {isEdit ? "Fechar" : "Cancelar"}
          </Button>
          <Button onClick={() => saveMut.mutate()} disabled={!canSave || saveMut.isPending}>
            {saveMut.isPending && (
              <IconLoader2 size={14} className="mr-1.5 animate-spin" />
            )}
            {isEdit ? "Salvar" : "Criar"}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className={sectionClass}>
          <p className={sectionTitleClass}>Dados gerais</p>
          <div className="grid gap-3">
            <div>
              <Label>Nome *</Label>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1"
                placeholder="Ex.: Cupom Estudante 20%"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Tipo</Label>
                <SelectSwitch
                  d4Label="Tipo"
                  d4ClassName="mt-1 w-full"
                  value={discountType}
                  onValueChange={(v) => setDiscountType(v as "PERCENT" | "FIXED")}
                  className="mt-1 h-9 w-full rounded-md border border-[var(--glass-border)] bg-white px-2 text-sm"
                  options={[
                    { value: "PERCENT", label: "Percentual (%)" },
                    { value: "FIXED", label: "Valor fixo (R$)" },
                  ]}
                />
              </div>
              <div>
                <Label>Valor *</Label>
                {discountType === "FIXED" ? (
                  <MoneyInput
                    value={discountValue}
                    onValueChange={setDiscountValue}
                    className="mt-1"
                  />
                ) : (
                  <Input
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={discountValue}
                    onChange={(e) => setDiscountValue(e.target.value)}
                    className="mt-1"
                  />
                )}
              </div>
            </div>
          </div>
        </div>

        <div className={sectionClass}>
          <p className={sectionTitleClass}>Escopo</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label>Produto</Label>
              <SelectSwitch
                d4Label="Produto"
                d4ClassName="mt-1 w-full"
                value={productId}
                onValueChange={setProductId}
                className="mt-1 h-9 w-full rounded-md border border-[var(--glass-border)] bg-white px-2 text-sm"
                options={[{ value: "", label: "Qualquer" }, ...products.map((p) => ({ value: p.id, label: p.name }))]}
              />
            </div>
            <div>
              <Label>Unidade</Label>
              <SelectSwitch
                d4Label="Unidade"
                d4ClassName="mt-1 w-full"
                value={orgUnitId}
                onValueChange={setOrgUnitId}
                className="mt-1 h-9 w-full rounded-md border border-[var(--glass-border)] bg-white px-2 text-sm"
                options={[{ value: "", label: "Qualquer" }, ...units.map((u) => ({ value: u.id, label: u.name }))]}
              />
            </div>
          </div>
        </div>

        <div className={sectionClass}>
          <p className={sectionTitleClass}>Estoque e vigência</p>
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <Label>Total (vazio = ilimitado)</Label>
              <Input
                type="number"
                min="0"
                value={qtyTotal}
                onChange={(e) => setQtyTotal(e.target.value)}
                className="mt-1"
              />
            </div>
            <div>
              <Label>Válida desde</Label>
              <Input
                type="date"
                value={validFrom}
                onChange={(e) => setValidFrom(e.target.value)}
                className="mt-1"
              />
            </div>
            <div>
              <Label>Válida até</Label>
              <Input
                type="date"
                value={validTo}
                onChange={(e) => setValidTo(e.target.value)}
                className="mt-1"
              />
            </div>
          </div>
        </div>

        <div className={sectionClass}>
          <p className={sectionTitleClass}>Cumulatividade e cálculo</p>
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <Label>Grupo de exclusão</Label>
              <Input
                value={exclusionGroup}
                onChange={(e) => setExclusionGroup(e.target.value)}
                className="mt-1"
                placeholder="Ex.: bolsas"
              />
            </div>
            <div>
              <Label>Máx. empilhadas</Label>
              <Input
                type="number"
                min="1"
                value={maxStacks}
                onChange={(e) => setMaxStacks(e.target.value)}
                className="mt-1"
              />
            </div>
            <div>
              <Label>Modo de cálculo</Label>
              <SelectSwitch
                d4Label="Modo de cálculo"
                d4ClassName="mt-1 w-full"
                value={calcMode}
                onValueChange={(v) => setCalcMode(v as "CASCADE" | "SUM_SIMPLE")}
                className="mt-1 h-9 w-full rounded-md border border-[var(--glass-border)] bg-white px-2 text-sm"
                options={[
                  { value: "CASCADE", label: "Cascata (padrão)" },
                  { value: "SUM_SIMPLE", label: "Soma simples" },
                ]}
              />
            </div>
          </div>
          <div className="mt-3 flex items-center gap-2">
            <input
              id="quota-active"
              type="checkbox"
              checked={active}
              onChange={(e) => setActive(e.target.checked)}
            />
            <Label htmlFor="quota-active">Ativa</Label>
          </div>
        </div>
      </div>
    </FormDialog>
  );
}
