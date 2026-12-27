"use client";

import * as React from "react";
import { IconPlus, IconTrash } from "@tabler/icons-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DropdownGlass, type DropdownOption } from "@/components/crm/dropdown-glass";

import { D4Badge, D4Field, D4Input, D4Select } from "@/components/crm/d4";
import { D4O2Remove, D4O2Row } from "@/components/crm/d4/d4-config-o2";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";

import type { ProductCoupon, ProductCouponMode } from "./types";

/** Linha do modal: `id` = já salvo; sem `id` = novo, vai no próximo Salvar. */
export type CouponRow = {
  id?: string;
  code: string;
  mode: ProductCouponMode;
  quantity: number | null;
  discountPct: number | null;
};

const MODE_OPTIONS: DropdownOption[] = [
  { value: "UNLIMITED", label: "Sem limite" },
  { value: "LIMITED", label: "Quantidade" },
];

export function couponRowsFromDetail(coupons: ProductCoupon[] | undefined): CouponRow[] {
  return (coupons ?? []).map((c) => ({
    id: c.id,
    code: c.code,
    mode: c.mode,
    quantity: c.quantity,
    discountPct: c.discountPct == null ? null : Number(c.discountPct),
  }));
}

/** Corpo do PUT: cupom salvo vai só com `id` (o saldo fica como está no servidor). */
export function couponsPayload(rows: CouponRow[]) {
  return rows.map((r) =>
    r.id
      ? { id: r.id }
      : { code: r.code, mode: r.mode, quantity: r.quantity, discountPct: r.discountPct },
  );
}

export function CouponsSection({
  value,
  onChange,
}: {
  value: CouponRow[];
  onChange: (rows: CouponRow[]) => void;
}) {
  const d4 = useUiD4Active();
  const [code, setCode] = React.useState("");
  const [mode, setMode] = React.useState<ProductCouponMode>("UNLIMITED");
  const [quantity, setQuantity] = React.useState("");
  const [discount, setDiscount] = React.useState("");

  const handleAdd = () => {
    const trimmed = code.trim();
    if (!trimmed) {
      toast.error("Informe o código do cupom.");
      return;
    }
    if (value.some((r) => r.code.toLowerCase() === trimmed.toLowerCase())) {
      toast.error("Este cupom já está no produto.");
      return;
    }
    const qty = Number(quantity);
    if (mode === "LIMITED" && (quantity === "" || !Number.isInteger(qty) || qty < 0)) {
      toast.error("Informe a quantidade do cupom.");
      return;
    }
    const pct = discount === "" ? null : Number(discount);
    if (pct != null && (!Number.isFinite(pct) || pct < 0 || pct > 100)) {
      toast.error("Desconto deve ficar entre 0 e 100%.");
      return;
    }
    onChange([
      ...value,
      {
        code: trimmed,
        mode,
        quantity: mode === "LIMITED" ? qty : null,
        discountPct: pct,
      },
    ]);
    setCode("");
    setQuantity("");
    setDiscount("");
  };

  if (d4) {
    return (
      <>
        {value.length ? (
          <ul className="d4-o2-list">
            {value.map((r, i) => (
              <D4O2Row
                key={r.id ?? `new-${i}`}
                title={r.code}
                badge={r.id ? undefined : <D4Badge tone="warning">Não salvo</D4Badge>}
                meta={`${
                  r.mode === "UNLIMITED" ? "Sem limite" : r.quantity === 0 ? "Esgotado" : `Restam ${r.quantity}`
                }${r.discountPct != null ? ` · ${Number(r.discountPct).toLocaleString("pt-BR")}% de desconto` : ""}`}
              >
                <D4O2Remove label={`Remover cupom ${r.code}`} onClick={() => onChange(value.filter((_, j) => j !== i))} />
              </D4O2Row>
            ))}
          </ul>
        ) : null}
        <div className="d4-o2-line">
          <D4Field label="Código do cupom">
            <D4Input value={code} onChange={(e) => setCode(e.target.value)} placeholder="Ex.: POS10" maxLength={64} />
          </D4Field>
          <D4Field label="Uso">
            <D4Select
              title="Uso"
              className="w-full"
              options={[
                { value: "UNLIMITED", label: "Sem limite" },
                { value: "LIMITED", label: "Quantidade" },
              ]}
              value={mode}
              onValueChange={(v) => setMode(v as ProductCouponMode)}
            />
          </D4Field>
          {mode === "LIMITED" ? (
            <D4Field label="Quantidade">
              <D4Input
                type="number"
                min={0}
                step={1}
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                placeholder="Ex.: 50"
              />
            </D4Field>
          ) : null}
          <D4Field label="Desconto (%)">
            <D4Input
              type="number"
              min={0}
              max={100}
              step="0.01"
              value={discount}
              onChange={(e) => setDiscount(e.target.value)}
              placeholder="Opcional"
            />
          </D4Field>
        </div>
        <p className="d4-fld-hint">
          Cupom com quantidade diminui 1 a cada envio do produto. Os cupons são gravados junto com o produto.
        </p>
        <div className="d4-o2-act">
          <button type="button" className="d4-btn" onClick={handleAdd}>
            <IconPlus aria-hidden />
            Adicionar cupom
          </button>
        </div>
      </>
    );
  }

  return (
    <div>
      {value.length === 0 ? (
        <p className="text-[11px] text-[var(--text-secondary)]">
          Nenhum cupom. Cupons com quantidade diminuem 1 a cada envio do produto. Salvos ao clicar
          em Salvar.
        </p>
      ) : (
        <div className="space-y-2">
          {value.map((r, i) => (
            <div
              key={r.id ?? `new-${i}`}
              data-d4-part="pitem" className="flex flex-wrap items-center gap-3 rounded-[var(--radius-md)] border border-[var(--glass-border)] bg-[var(--glass-bg-subtle)] px-3 py-2"
            >
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-[var(--text-primary)]">
                  {r.code}
                  {!r.id && (
                    <Badge variant="outline" className="ml-2 text-[10px]">
                      não salvo
                    </Badge>
                  )}
                </p>
                <p className="truncate text-[11px] text-[var(--text-secondary)]">
                  {r.mode === "UNLIMITED"
                    ? "Sem limite"
                    : r.quantity === 0
                      ? "Esgotado"
                      : `Restam ${r.quantity}`}
                  {r.discountPct != null && ` · ${r.discountPct}% de desconto`}
                </p>
              </div>
              <Button
                size="icon"
                variant="ghost"
                className="size-7"
                onClick={() => onChange(value.filter((_, j) => j !== i))}
              >
                <IconTrash size={14} className="text-[var(--color-danger)]" />
              </Button>
            </div>
          ))}
        </div>
      )}

      <div data-d4-part="pitem" className="mt-3 rounded-[var(--radius-md)] border border-[var(--glass-border)] bg-[var(--glass-bg-subtle)] p-3">
        <div className="grid gap-2 sm:grid-cols-12">
          <div className="sm:col-span-3">
            <Label className="text-[11px]">Código</Label>
            <Input
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="ex.: POS10"
              maxLength={64}
              className="mt-1 h-9"
            />
          </div>
          <div className="sm:col-span-3">
            <Label className="text-[11px]">Uso</Label>
            <DropdownGlass
              options={MODE_OPTIONS}
              value={mode}
              onValueChange={(v) => setMode(v as ProductCouponMode)}
              triggerClassName="mt-1 h-9 w-full"
            />
          </div>
          <div className="sm:col-span-2">
            <Label className="text-[11px]">Quantidade</Label>
            <Input
              type="number"
              min={0}
              step={1}
              value={mode === "LIMITED" ? quantity : ""}
              onChange={(e) => setQuantity(e.target.value)}
              disabled={mode !== "LIMITED"}
              placeholder={mode === "LIMITED" ? "ex.: 50" : "—"}
              className="mt-1 h-9"
            />
          </div>
          <div className="sm:col-span-2">
            <Label className="text-[11px]">Desc. %</Label>
            <Input
              type="number"
              min={0}
              max={100}
              step="0.01"
              value={discount}
              onChange={(e) => setDiscount(e.target.value)}
              placeholder="opcional"
              className="mt-1 h-9"
            />
          </div>
          <div className="flex items-end sm:col-span-2">
            <Button size="sm" variant="outline" className="w-full" onClick={handleAdd}>
              <IconPlus size={14} /> Add
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
