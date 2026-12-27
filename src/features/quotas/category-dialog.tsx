"use client";

/**
 * CategoryDialog — cria/edita uma Categoria de Desconto e, quando editando,
 * gerencia as alocações de volume por Unidade (grid inline).
 *
 * Categoria = fonte da verdade de % + regras (exclusion group, maxStacks,
 * calcMode, vigência). Alocações = uma cota por (categoria × unidade)
 * com o volume disponível.
 */
import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { IconLoader2, IconPlus, IconTrash } from "@tabler/icons-react";
import { toast } from "sonner";

import { useUiD4Active } from "@/hooks/use-ui-d4-active";
import { Button } from "@/components/ui/button";
import { FormDialog } from "@/components/ui/form-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MoneyInput } from "@/components/ui/money-input";
import { apiUrl } from "@/lib/api";
import { D4Field, D4Input, D4Select } from "@/components/crm/d4";
import { D4O2Group, D4O2Remove } from "@/components/crm/d4/d4-config-o2";

import { SelectSwitch } from "@/components/crm/d4/d4-select-switch";

import { DiscountFieldsD4, DiscountFooterD4 } from "./discount-fields-d4";

type CategoryDetail = {
  id: string;
  name: string;
  discountType: "PERCENT" | "FIXED";
  discountValue: number;
  productId: string | null;
  exclusionGroup: string | null;
  maxStacks: number;
  calcMode: "CASCADE" | "SUM_SIMPLE";
  validFrom: string;
  validTo: string | null;
  active: boolean;
  quotas?: Array<{
    id: string;
    orgUnitId: string | null;
    orgUnit: { id: string; name: string } | null;
    qtyTotal: number | null;
    qtyConsumed: number;
    balance: number | null;
    active: boolean;
  }>;
};

type ProductOption = { id: string; name: string };
type UnitOption = { id: string; name: string };

type AllocRow = {
  orgUnitId: string | null;
  qtyTotal: string; // "" = ilimitado
  qtyConsumed: number;
};

const sectionClass =
  "rounded-[var(--radius-lg)] border border-[var(--glass-border)] bg-[var(--glass-bg-base)] p-4";
const sectionTitleClass =
  "mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]";

function toDateInput(iso: string | null): string {
  if (!iso) return "";
  return new Date(iso).toISOString().slice(0, 10);
}

export function CategoryDialog({
  open,
  onOpenChange,
  categoryId,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  categoryId: string | null;
}) {
  const isEdit = Boolean(categoryId);
  const queryClient = useQueryClient();
  const d4 = useUiD4Active();

  const { data: category } = useQuery({
    queryKey: ["discount-category", categoryId],
    queryFn: async () => {
      if (!categoryId) return null;
      const res = await fetch(apiUrl(`/api/discount-categories/${categoryId}`));
      if (!res.ok) return null;
      const data = (await res.json()) as { category: CategoryDetail };
      return data.category;
    },
    enabled: open && Boolean(categoryId),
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
      const data = (await res.json()) as {
        items?: UnitOption[];
        orgUnits?: UnitOption[];
      };
      return data.items ?? data.orgUnits ?? [];
    },
    enabled: open,
  });

  const [name, setName] = React.useState("");
  const [discountType, setDiscountType] =
    React.useState<"PERCENT" | "FIXED">("PERCENT");
  const [discountValue, setDiscountValue] = React.useState("25");
  const [productId, setProductId] = React.useState<string>("");
  const [exclusionGroup, setExclusionGroup] = React.useState("");
  const [maxStacks, setMaxStacks] = React.useState("1");
  const [calcMode, setCalcMode] =
    React.useState<"CASCADE" | "SUM_SIMPLE">("CASCADE");
  const [validFrom, setValidFrom] = React.useState(() =>
    new Date().toISOString().slice(0, 10),
  );
  const [validTo, setValidTo] = React.useState("");
  const [active, setActive] = React.useState(true);
  const [allocs, setAllocs] = React.useState<AllocRow[]>([]);

  React.useEffect(() => {
    if (!open) return;
    if (category) {
      setName(category.name);
      setDiscountType(category.discountType);
      setDiscountValue(String(category.discountValue));
      setProductId(category.productId ?? "");
      setExclusionGroup(category.exclusionGroup ?? "");
      setMaxStacks(String(category.maxStacks));
      setCalcMode(category.calcMode);
      setValidFrom(toDateInput(category.validFrom));
      setValidTo(toDateInput(category.validTo));
      setActive(category.active);
      setAllocs(
        (category.quotas ?? []).map((q) => ({
          orgUnitId: q.orgUnitId,
          qtyTotal: q.qtyTotal === null ? "" : String(q.qtyTotal),
          qtyConsumed: q.qtyConsumed,
        })),
      );
    } else if (!isEdit) {
      setName("");
      setDiscountType("PERCENT");
      setDiscountValue("25");
      setProductId("");
      setExclusionGroup("");
      setMaxStacks("1");
      setCalcMode("CASCADE");
      setValidFrom(new Date().toISOString().slice(0, 10));
      setValidTo("");
      setActive(true);
      setAllocs([]);
    }
  }, [open, category, isEdit]);

  const saveMut = useMutation({
    mutationFn: async () => {
      // 1) Cria/atualiza a categoria.
      const payload = {
        name,
        discountType,
        discountValue: Number(discountValue),
        productId: productId || null,
        exclusionGroup: exclusionGroup || null,
        maxStacks: Number(maxStacks) || 1,
        calcMode,
        validFrom: validFrom || undefined,
        validTo: validTo || null,
        active,
      };
      const url = categoryId
        ? `/api/discount-categories/${categoryId}`
        : `/api/discount-categories`;
      const method = categoryId ? "PATCH" : "POST";
      const res = await fetch(apiUrl(url), {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { message?: string };
        throw new Error(data.message || "Erro ao salvar categoria");
      }
      const created = (await res.json().catch(() => ({}))) as { id?: string };
      const targetId = categoryId ?? created.id;
      if (!targetId) return;

      // 2) Envia alocações (upsert em batch).
      const allocPayload = {
        allocations: allocs
          // Evita duplicatas (o backend valida também).
          .filter((a, idx, arr) => {
            const key = a.orgUnitId ?? "__global__";
            return arr.findIndex((x) => (x.orgUnitId ?? "__global__") === key) === idx;
          })
          .map((a) => ({
            orgUnitId: a.orgUnitId,
            qtyTotal: a.qtyTotal === "" ? null : Number(a.qtyTotal),
          })),
      };
      const allocRes = await fetch(
        apiUrl(`/api/discount-categories/${targetId}/allocations`),
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(allocPayload),
        },
      );
      if (!allocRes.ok) {
        const data = (await allocRes.json().catch(() => ({}))) as {
          message?: string;
        };
        throw new Error(data.message || "Erro ao salvar alocações");
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["discount-categories"] });
      queryClient.invalidateQueries({
        queryKey: ["discount-category", categoryId],
      });
      queryClient.invalidateQueries({ queryKey: ["quotas"] });
      toast.success(isEdit ? "Categoria atualizada." : "Categoria criada.");
      onOpenChange(false);
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Erro"),
  });

  const canSave = name.trim().length > 0 && Number(discountValue) > 0;

  const addAlloc = React.useCallback(() => {
    // Sugere a primeira unidade ainda sem alocação.
    const usedIds = new Set(allocs.map((a) => a.orgUnitId));
    const nextUnit = units.find((u) => !usedIds.has(u.id));
    setAllocs((arr) => [
      ...arr,
      {
        orgUnitId: nextUnit?.id ?? null,
        qtyTotal: "",
        qtyConsumed: 0,
      },
    ]);
  }, [allocs, units]);

  if (d4) {
    return (
      <FormDialog
        open={open}
        onOpenChange={onOpenChange}
        size="lg"
        className="d4-o2-dlg"
        title={isEdit ? "Editar categoria" : "Nova categoria de desconto"}
        description="Defina o desconto e as regras uma vez e diga quanto cada unidade pode usar."
        footer={
          <DiscountFooterD4
            isEdit={isEdit}
            createLabel="Criar categoria"
            canSave={canSave}
            saving={saveMut.isPending}
            onCancel={() => onOpenChange(false)}
            onSave={() => saveMut.mutate()}
          />
        }
      >
        <DiscountFieldsD4
          namePlaceholder="Ex.: Balcão 25%"
          anyProductLabel="Qualquer produto"
          productHint="Sem produto, o desconto vale para qualquer um."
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
        >
          <D4O2Group
            title="Quantidade por unidade"
            action={
              <button type="button" className="d4-btn" onClick={addAlloc}>
                <IconPlus aria-hidden />
                Adicionar unidade
              </button>
            }
            hint={
              allocs.length
                ? "Ao tirar uma unidade, a quantidade dela é desativada e o histórico de uso fica. O total nunca cai abaixo do que já foi usado."
                : "Nenhuma unidade ainda. Diga quantos descontos cada unidade pode dar; em branco, não há limite."
            }
          >
            {allocs.length ? (
              <div className="d4-o2-lines">
                {allocs.map((a, i) => {
                  const total = a.qtyTotal === "" ? null : Number(a.qtyTotal);
                  const over = total !== null && total < a.qtyConsumed;
                  const setAlloc = (patch: Partial<AllocRow>) =>
                    setAllocs((arr) => arr.map((x, j) => (j === i ? { ...x, ...patch } : x)));
                  return (
                    <div key={i} className="d4-o2-line" role="group" aria-label={`Unidade ${i + 1}`}>
                      <D4Field label="Unidade">
                        <D4Select
                          title="Unidade"
                          className="w-full"
                          searchable={units.length > 6}
                          options={[{ value: "", label: "Todas (global)" }, ...units.map((u) => ({ value: u.id, label: u.name }))]}
                          value={a.orgUnitId ?? ""}
                          onValueChange={(v) => setAlloc({ orgUnitId: v || null })}
                        />
                      </D4Field>
                      <D4Field label="Total">
                        <D4Input
                          type="number"
                          min="0"
                          value={a.qtyTotal}
                          placeholder="Sem limite"
                          onChange={(e) => setAlloc({ qtyTotal: e.target.value })}
                        />
                      </D4Field>
                      <span className="d4-o2-end">
                        <span className={over ? "d4-o2-neg" : undefined}>
                          {total === null ? "Sem limite" : `${a.qtyConsumed} de ${total} usados`}
                        </span>
                        <D4O2Remove
                          label={`Remover unidade ${i + 1}`}
                          onClick={() => setAllocs((arr) => arr.filter((_, j) => j !== i))}
                        />
                      </span>
                    </div>
                  );
                })}
              </div>
            ) : null}
          </D4O2Group>
        </DiscountFieldsD4>
      </FormDialog>
    );
  }

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      size="md"
      title={isEdit ? "Editar categoria" : "Nova categoria de desconto"}
      description="Defina o percentual/regras uma única vez e aloque o volume por unidade."
      footer={
        <>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {isEdit ? "Fechar" : "Cancelar"}
          </Button>
          <Button
            onClick={() => saveMut.mutate()}
            disabled={!canSave || saveMut.isPending}
          >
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
                placeholder="Ex.: Balcão 25%"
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
          <p className={sectionTitleClass}>Escopo por produto</p>
          <div>
            <Label>Produto (opcional)</Label>
            <SelectSwitch
              d4Label="Produto"
              d4ClassName="mt-1 w-full"
              value={productId}
              onValueChange={setProductId}
              className="mt-1 h-9 w-full rounded-md border border-[var(--glass-border)] bg-white px-2 text-sm"
              options={[{ value: "", label: "Qualquer produto/curso" }, ...products.map((p) => ({ value: p.id, label: p.name }))]}
            />
            <p className="mt-1 text-[11px] text-[var(--text-secondary)]">
              Deixe em branco para valer independente do curso (ex.: “Balcão”,
              “Estratégico” aplicam a qualquer curso).
            </p>
          </div>
        </div>

        <div className={sectionClass}>
          <p className={sectionTitleClass}>Vigência e cumulatividade</p>
          <div className="grid gap-3 sm:grid-cols-2">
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
            <div className="sm:col-span-2">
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
              id="cat-active"
              type="checkbox"
              checked={active}
              onChange={(e) => setActive(e.target.checked)}
            />
            <Label htmlFor="cat-active">Ativa</Label>
          </div>
        </div>

        {/* Alocação de volume por unidade */}
        <div className={sectionClass}>
          <div className="mb-3 flex items-center justify-between">
            <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
              Alocação por unidade
            </p>
            <Button size="sm" variant="outline" onClick={addAlloc}>
              <IconPlus size={14} /> Alocação
            </Button>
          </div>
          {allocs.length === 0 ? (
            <p className="text-[11px] text-[var(--text-secondary)]">
              Sem alocações. Adicione o volume disponível por unidade (ex.: BF =
              50, Sapopemba = 35). Deixe em branco para volume ilimitado.
            </p>
          ) : (
            <div className="space-y-2">
              {allocs.map((a, i) => {
                const consumed = a.qtyConsumed;
                const total = a.qtyTotal === "" ? null : Number(a.qtyTotal);
                const balance = total === null ? null : total - consumed;
                return (
                  <div key={i} className="grid grid-cols-12 items-end gap-2">
                    <div className="col-span-6">
                      <Label className="text-[11px]">Unidade</Label>
                      <SelectSwitch
                        d4Label="Unidade"
                        d4ClassName="mt-1 w-full"
                        value={a.orgUnitId ?? ""}
                        onValueChange={(v) =>
                          setAllocs((arr) =>
                            arr.map((x, j) =>
                              j === i
                                ? {
                                    ...x,
                                    orgUnitId: v || null,
                                  }
                                : x,
                            ),
                          )
                        }
                        className="mt-1 h-9 w-full rounded-md border border-[var(--glass-border)] bg-white px-2 text-sm"
                        options={[{ value: "", label: "— Global —" }, ...units.map((u) => ({ value: u.id, label: u.name }))]}
                      />
                    </div>
                    <div className="col-span-3">
                      <Label className="text-[11px]">Volume total</Label>
                      <Input
                        type="number"
                        min="0"
                        value={a.qtyTotal}
                        onChange={(e) =>
                          setAllocs((arr) =>
                            arr.map((x, j) =>
                              j === i ? { ...x, qtyTotal: e.target.value } : x,
                            ),
                          )
                        }
                        placeholder="Ilimitado"
                        className="mt-1 h-9"
                      />
                    </div>
                    <div className="col-span-2 pb-1 text-right text-[12px] tabular-nums text-[var(--text-secondary)]">
                      {total === null ? (
                        <span>—</span>
                      ) : (
                        <span>
                          {consumed}/{total}
                          {balance !== null && balance < 0 ? (
                            <span className="ml-1 text-[var(--color-danger)]">!</span>
                          ) : null}
                        </span>
                      )}
                    </div>
                    <div className="col-span-1">
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-9"
                        onClick={() =>
                          setAllocs((arr) => arr.filter((_, j) => j !== i))
                        }
                      >
                        <IconTrash size={14} className="text-[var(--color-danger)]" />
                      </Button>
                    </div>
                  </div>
                );
              })}
              <p className="mt-2 text-[11px] text-[var(--text-secondary)]">
                Ao remover uma alocação, ela é desativada (histórico de consumo é
                preservado). Volume total nunca cai abaixo do já consumido.
              </p>
            </div>
          )}
        </div>
      </div>
    </FormDialog>
  );
}
