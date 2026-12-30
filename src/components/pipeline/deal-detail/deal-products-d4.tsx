"use client";

/**
 * Produtos do negócio na nova interface (D4). Mesma regra e mesmas chamadas da
 * versão atual (`DealProductsClassic`, em sidebar.tsx): buscar, adicionar, escolher
 * cota/preço, editar quantidade e desconto, remover e enviar a oferta. Só muda o desenho.
 * CSS: src/styles/d4-ficha-produtos.css.
 */
import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  IconCheck,
  IconPackage,
  IconPencil,
  IconPlus,
  IconSearch,
  IconSend,
  IconX,
} from "@tabler/icons-react";
import { toast } from "sonner";

import { D4Field, D4Input } from "@/components/crm/d4/d4-field";
import { D4FichaBlock, D4FichaButton } from "@/components/crm/d4/d4-ficha";
import { D4ListSkeleton } from "@/components/crm/d4/d4-skeleton";
import { D4State } from "@/components/crm/d4/d4-state";
import { useConfirm } from "@/hooks/use-confirm";
import { useCan } from "@/hooks/use-my-permissions";
import { apiUrl } from "@/lib/api";
import { insertComposerSequence } from "@/lib/composer-insert";
import { AvailabilityBadge } from "@/features/products-v2/availability-badge";
import {
  COURSE_LEVEL_LABEL,
  COURSE_MODE_LABEL,
  type CourseLevel,
  type CourseMode,
} from "@/features/products-v2/types";
import { formatCurrency } from "@/lib/utils";

import { useProductMessageReview } from "./product-message-review-dialog";
import { SendGradeButton } from "./send-grade-button";
import { sendProductsWithButtons } from "./send-product-with-buttons";
import {
  buildCourseOfferMessage,
  buildSimpleProductMessage,
  matchCoursePricingOption,
  normalizeCoursePricingOptions,
  pricingOptionFinal,
  type CoursePricingPick,
  type DealProductsSectionProps,
  type ProductCustomFieldValue,
} from "./sidebar";
import { type CatalogProduct, catalogProductSubtitle, type DealProductItem } from "./shared";

function PricingOptions({
  options,
  disabled,
  currentOf,
  onPick,
}: {
  options: CoursePricingPick[];
  disabled: boolean;
  currentOf?: (option: CoursePricingPick) => boolean;
  onPick: (option: CoursePricingPick) => void;
}) {
  return (
    <ul className="d4-prod-opts">
      {options.map((option, idx) => {
        const disc = option.discountPercent ?? 0;
        const current = currentOf?.(option) ?? false;
        return (
          <li key={`${option.channel ?? "canal"}-${option.price}-${idx}`}>
            <button type="button" className="d4-prod-opt" disabled={disabled} data-current={current || undefined} onClick={() => onPick(option)}>
              <span className="d4-prod-opt-t">
                <b>{option.channel || "Sem cota"}</b>
                {current ? <em>atual</em> : null}
                <small>
                  Base {formatCurrency(option.price)}
                  {disc > 0 ? ` · -${disc}%` : ""}
                </small>
              </span>
              <span className="d4-prod-price">{formatCurrency(pricingOptionFinal(option))}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function ProductFields({
  values,
  omitDuration,
  omitMode,
}: {
  values?: ProductCustomFieldValue[];
  omitDuration: boolean;
  omitMode: boolean;
}) {
  const filled = (values ?? []).filter((v) => {
    if (!v.value?.trim()) return false;
    if (omitDuration && /dura/i.test(v.label)) return false;
    if (omitMode && /modalidade/i.test(v.label)) return false;
    return true;
  });
  if (filled.length === 0) return null;
  return (
    <p className="d4-prod-cf">
      {filled.map((v) => (
        <span key={v.fieldId}>
          <b>{v.label}:</b> {v.value}
        </span>
      ))}
    </p>
  );
}

export function DealProductsD4({ dealId, hideTitle = false, d4Block }: DealProductsSectionProps) {
  const queryClient = useQueryClient();
  const confirmDialog = useConfirm();
  const { review: reviewProductMessage, dialog: productMessageReviewDialog } = useProductMessageReview();
  const [showAdd, setShowAdd] = React.useState(false);
  const [search, setSearch] = React.useState("");
  const [editingItem, setEditingItem] = React.useState<string | null>(null);
  const [editQty, setEditQty] = React.useState("");
  const [editDiscount, setEditDiscount] = React.useState("");
  // Preço/desconto/quantidade livres: só com esta permissão (Administrador e Gestor).
  const canEditDealPrice = useCan("product:edit_deal_price");
  const [pendingPricing, setPendingPricing] = React.useState<{
    productId: string;
    productName: string;
    options: CoursePricingPick[];
  } | null>(null);
  const [editPricing, setEditPricing] = React.useState<{
    itemId: string;
    productId: string;
    productName: string;
    options: CoursePricingPick[];
  } | null>(null);
  const [loadingCatalogId, setLoadingCatalogId] = React.useState<string | null>(null);
  const [loadingEditId, setLoadingEditId] = React.useState<string | null>(null);
  const [sendingCourseOfferId, setSendingCourseOfferId] = React.useState<string | null>(null);
  const [pickedIds, setPickedIds] = React.useState<string[]>([]);

  const itemsKey = ["deal-products", dealId] as const;

  const { data: items = [], isPending, isError, refetch } = useQuery({
    queryKey: itemsKey,
    queryFn: async () => {
      const res = await fetch(apiUrl(`/api/deals/${dealId}/products`));
      if (!res.ok) return [];
      const data = await res.json();
      return (data.items ?? []) as DealProductItem[];
    },
  });

  const productIds = React.useMemo(
    () => Array.from(new Set(items.map((i) => i.productId).filter(Boolean))).sort(),
    [items],
  );

  const { data: customFieldsByProduct = {} } = useQuery({
    queryKey: ["product-cf-values-batch", productIds],
    queryFn: async () => {
      const res = await fetch(apiUrl(`/api/products/custom-fields?ids=${productIds.join(",")}`));
      if (!res.ok) return {};
      return res.json() as Promise<Record<string, ProductCustomFieldValue[]>>;
    },
    enabled: productIds.length > 0,
    staleTime: 60_000,
  });

  const { data: catalog = [] } = useQuery({
    queryKey: ["products-catalog", search],
    queryFn: async () => {
      const params = new URLSearchParams({ perPage: "20" });
      if (search) params.set("search", search);
      const res = await fetch(apiUrl(`/api/products?${params}`));
      if (!res.ok) return [];
      const data = await res.json();
      return (data.products ?? []) as CatalogProduct[];
    },
    enabled: showAdd && !pendingPricing,
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: itemsKey });
    queryClient.invalidateQueries({ queryKey: ["deal", dealId] });
    queryClient.invalidateQueries({ queryKey: ["pipeline-board"] });
  };

  async function readErrorMessage(res: Response, fallback: string): Promise<string> {
    try {
      const data = await res.json();
      const msg = (data as { message?: unknown })?.message;
      if (typeof msg === "string" && msg.trim()) return msg;
    } catch {
      /* ignore */
    }
    return fallback;
  }

  type AddProductPayload = {
    productId: string;
    unitPrice?: number;
    discount?: number;
    channel?: string | null;
  };

  const addMutation = useMutation({
    mutationFn: async (payload: AddProductPayload) => {
      const body: Record<string, unknown> = { productId: payload.productId };
      if (payload.unitPrice !== undefined) body.unitPrice = payload.unitPrice;
      if (payload.discount !== undefined) body.discount = payload.discount;
      if (payload.channel !== undefined) body.channel = payload.channel;
      const res = await fetch(apiUrl(`/api/deals/${dealId}/products`), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error(await readErrorMessage(res, "Falha ao adicionar produto."));
    },
    onSuccess: () => {
      invalidate();
      setShowAdd(false);
      setSearch("");
      setPendingPricing(null);
    },
    onError: (err: Error) => toast.error(err.message),
  });

  async function handleCatalogProductClick(p: CatalogProduct) {
    if (addMutation.isPending || loadingCatalogId) return;
    setLoadingCatalogId(p.id);
    try {
      const res = await fetch(apiUrl(`/api/products/${p.id}`));
      if (!res.ok) {
        addMutation.mutate({ productId: p.id });
        return;
      }
      const data = (await res.json()) as {
        product?: Parameters<typeof normalizeCoursePricingOptions>[0] & { kind?: string; name?: string };
      };
      const product = data.product;
      if (!product) {
        addMutation.mutate({ productId: p.id });
        return;
      }
      const options = normalizeCoursePricingOptions(product);
      if (options.length > 1) {
        setPendingPricing({ productId: p.id, productName: product.name ?? p.name, options });
        return;
      }
      if (options.length === 1) {
        const option = options[0];
        addMutation.mutate({
          productId: p.id,
          unitPrice: option.price,
          discount: option.discountPercent ?? 0,
          channel: option.channel,
        });
        return;
      }
      addMutation.mutate({ productId: p.id });
    } catch {
      addMutation.mutate({ productId: p.id });
    } finally {
      setLoadingCatalogId(null);
    }
  }

  const updateMutation = useMutation({
    mutationFn: async ({ itemId, data }: { itemId: string; data: Record<string, unknown> }) => {
      const res = await fetch(apiUrl(`/api/deals/${dealId}/products/${itemId}`), {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error(await readErrorMessage(res, "Falha ao atualizar item."));
    },
    onSuccess: () => {
      invalidate();
      setEditingItem(null);
      setEditPricing(null);
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const removeMutation = useMutation({
    mutationFn: async (itemId: string) => {
      const res = await fetch(apiUrl(`/api/deals/${dealId}/products/${itemId}`), { method: "DELETE" });
      if (!res.ok) throw new Error(await readErrorMessage(res, "Falha ao remover produto."));
    },
    onSuccess: () => {
      invalidate();
      toast.success("Produto removido.");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const totalValue = items.reduce((s, i) => s + i.total, 0);
  const showTotal = items.length > 1 || items.some((i) => i.quantity !== 1 || i.discount > 0);

  const startQtyDiscountEdit = (item: DealProductItem) => {
    if (!canEditDealPrice) {
      toast.info("Só Administrador e Gestor podem alterar preço, desconto ou quantidade.");
      return;
    }
    setEditPricing(null);
    setEditingItem(item.id);
    setEditQty(String(item.quantity));
    setEditDiscount(String(item.discount));
  };

  async function startEdit(item: DealProductItem) {
    if (item.productType === "SERVICE" || loadingEditId || updateMutation.isPending) return;
    setLoadingEditId(item.id);
    try {
      const res = await fetch(apiUrl(`/api/products/${item.productId}`));
      if (res.ok) {
        const data = (await res.json()) as {
          product?: Parameters<typeof normalizeCoursePricingOptions>[0] & { name?: string };
        };
        const options = data.product ? normalizeCoursePricingOptions(data.product) : [];
        if (options.length > 1) {
          setEditingItem(null);
          setEditPricing({
            itemId: item.id,
            productId: item.productId,
            productName: data.product?.name ?? item.productName,
            options,
          });
          return;
        }
      }
      startQtyDiscountEdit(item);
    } catch {
      startQtyDiscountEdit(item);
    } finally {
      setLoadingEditId(null);
    }
  }

  const saveEdit = (itemId: string) => {
    updateMutation.mutate({
      itemId,
      data: { quantity: parseFloat(editQty) || 1, discount: parseFloat(editDiscount) || 0 },
    });
  };

  const applyEditPricingOption = (option: CoursePricingPick) => {
    if (!editPricing) return;
    updateMutation.mutate({
      itemId: editPricing.itemId,
      data: { quantity: 1, unitPrice: option.price, discount: option.discountPercent ?? 0 },
    });
  };

  const courseItems = items.filter((i) => i.productKind === "COURSE");
  const canSelectProducts = items.length >= 2;
  // Ids de itens que saíram da lista deixam de contar (sem efeito para limpar).
  const selectedItems = items.filter((i) => pickedIds.includes(i.id));

  function toggleCourseSelect(item: DealProductItem) {
    if (!canSelectProducts) return;
    setPickedIds((prev) => (prev.includes(item.id) ? prev.filter((id) => id !== item.id) : [...prev, item.id]));
  }

  async function loadCourseOfferMessage(item: DealProductItem): Promise<string | null> {
    const res = await fetch(apiUrl(`/api/products/${item.productId}`));
    if (!res.ok) return buildSimpleProductMessage(item);
    const data = (await res.json()) as {
      product?: Parameters<typeof normalizeCoursePricingOptions>[0] & {
        name?: string;
        courseConfig?: {
          level?: CourseLevel | null;
          grau?: string | null;
          mode?: CourseMode | null;
          semester?: number | null;
        } | null;
      };
    };
    const product = data.product;
    if (!product?.courseConfig) return buildSimpleProductMessage(item);
    const cc = product.courseConfig;
    const level = cc.level ? COURSE_LEVEL_LABEL[cc.level] : "—";
    const mode = cc.mode ? COURSE_MODE_LABEL[cc.mode] : "—";
    const grau = cc.grau?.trim() || "—";
    const matched =
      cc.level === "POSTGRADUATE"
        ? matchCoursePricingOption(
            normalizeCoursePricingOptions(product),
            Number(item.unitPrice) || 0,
            Number(item.discount) || 0,
          )
        : null;
    const semesterLabel =
      cc.level === "POSTGRADUATE" && matched?.months != null
        ? `${matched.months} meses`
        : cc.semester != null && Number.isFinite(Number(cc.semester))
          ? cc.level === "POSTGRADUATE"
            ? `${cc.semester} meses`
            : Number(cc.semester) === 1
              ? "1 semestre"
              : `${cc.semester} semestres`
          : "—";
    const basePrice = Number(item.unitPrice) || 0;
    const promoPrice = basePrice * (1 - Math.min(100, Math.max(0, Number(item.discount) || 0)) / 100);

    return buildCourseOfferMessage({
      name: product.name ?? item.productName,
      levelLabel: level,
      grau,
      modeLabel: mode,
      semesterLabel,
      basePrice,
      promoPrice,
      installments: cc.level === "POSTGRADUATE" ? matched?.installments ?? null : null,
    });
  }

  function usesCourseOfferCopy(item: DealProductItem) {
    return item.productKind === "COURSE" && item.productType !== "SERVICE";
  }

  async function loadConfiguredProductMessage(item: DealProductItem): Promise<{
    text?: string | null;
    buttons?: unknown[] | null;
    gradeUrl?: string | null;
    gradeFileName?: string | null;
    gradeMime?: string | null;
  } | null> {
    const params = new URLSearchParams();
    if (item.unitPrice != null) params.set("unitPrice", String(item.unitPrice));
    if (item.discount != null) params.set("discount", String(item.discount));
    if (item.quantity != null) params.set("quantity", String(item.quantity));
    const res = await fetch(apiUrl(`/api/products/${item.productId}/message?${params}`));
    if (!res.ok) return null;
    return (await res.json()) as {
      text?: string | null;
      buttons?: unknown[] | null;
      gradeUrl?: string | null;
      gradeFileName?: string | null;
      gradeMime?: string | null;
    };
  }

  async function messageForProductItem(item: DealProductItem): Promise<string> {
    if (usesCourseOfferCopy(item)) {
      try {
        const message = await loadCourseOfferMessage(item);
        if (message?.trim()) return message;
      } catch {
        // cai no bloco simples abaixo
      }
    }
    return buildSimpleProductMessage(item);
  }

  async function handleSendCourseOffers(targets: DealProductItem[]) {
    const list = targets;
    if (list.length === 0 || sendingCourseOfferId) return;
    setSendingCourseOfferId(list[0].id);
    try {
      const result = await sendProductsWithButtons({
        dealId,
        items: list,
        loadConfigured: loadConfiguredProductMessage,
        fallbackText: messageForProductItem,
        review: reviewProductMessage,
        post: (path, body) =>
          fetch(apiUrl(path), {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
          }),
      });
      if (result.cancelled) return;
      if (result.sentCount > 0) {
        toast.success(
          result.sentCount === 1
            ? "Mensagem com botões enviada ao lead."
            : "Mensagens com botões enviadas ao lead.",
        );
      }
      if (result.sessionClosed) toast.error(result.sessionClosed);
      for (const msg of new Set(result.errors)) toast.error(msg);
      const steps = result.steps;
      if (steps.length === 0) return;
      insertComposerSequence(steps);
      toast.success(
        steps.length === 1
          ? "Mensagem do produto pronta no chat — confira e envie."
          : "Cada produto está sendo enviado em uma mensagem separada.",
      );
    } catch {
      toast.error("Falha ao preparar a mensagem dos produtos.");
    } finally {
      setSendingCourseOfferId(null);
    }
  }

  const addButton = (
    <button
      type="button"
      className="d4-btn d4-prod-add"
      onClick={() => {
        setShowAdd((v) => !v);
        setPendingPricing(null);
      }}
      aria-label={showAdd ? "Fechar busca de produto" : "Adicionar produto"}
      aria-expanded={showAdd}
    >
      {showAdd ? <IconX aria-hidden /> : <IconPlus aria-hidden />}
      <span>{showAdd ? "Fechar" : "Adicionar"}</span>
    </button>
  );

  const body = (
    <div className="d4-prod">
      {productMessageReviewDialog}
      {hideTitle ? (
        <div className="d4-prod-bar">
          <span className="d4-prod-count">{items.length > 0 ? (items.length === 1 ? "1 produto" : `${items.length} produtos`) : ""}</span>
          {addButton}
        </div>
      ) : null}

      {showAdd ? (
        <div className="d4-prod-add-pane">
          {pendingPricing ? (
            <>
              <div className="d4-prod-pick-h">
                <div>
                  <p className="d4-prod-eyebrow">Escolha o preço / cota</p>
                  <p className="d4-prod-pick-n" title={pendingPricing.productName}>
                    {pendingPricing.productName}
                  </p>
                </div>
                <button type="button" className="d4-btn" data-variant="ghost" onClick={() => setPendingPricing(null)}>
                  Voltar
                </button>
              </div>
              <PricingOptions
                options={pendingPricing.options}
                disabled={addMutation.isPending}
                onPick={(option) =>
                  addMutation.mutate({
                    productId: pendingPricing.productId,
                    unitPrice: option.price,
                    discount: option.discountPercent ?? 0,
                    channel: option.channel,
                  })
                }
              />
            </>
          ) : (
            <>
              <D4Field label="Buscar produto">
                <D4Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar produto…"
                  autoComplete="off"
                  autoFocus
                />
              </D4Field>
              {catalog.length === 0 ? (
                <p className="d4-ficha-none d4-prod-none">
                  <IconSearch aria-hidden /> Nenhum produto encontrado
                </p>
              ) : (
                <ul className="d4-prod-opts">
                  {catalog.map((p) => {
                    const subtitle = catalogProductSubtitle(p);
                    return (
                      <li key={p.id}>
                        <button
                          type="button"
                          className="d4-prod-opt"
                          onClick={() => handleCatalogProductClick(p)}
                          disabled={addMutation.isPending || loadingCatalogId === p.id}
                        >
                          <span className="d4-prod-opt-t">
                            <b>{p.name}</b>
                            {p.type === "SERVICE" ? <em>Serviço</em> : null}
                            {subtitle ? <small>{subtitle}</small> : null}
                          </span>
                          <span className="d4-prod-price">
                            {loadingCatalogId === p.id ? "…" : formatCurrency(Number(p.price))}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </>
          )}
        </div>
      ) : null}

      {isPending ? (
        <D4ListSkeleton rows={2} label="Carregando produtos…" />
      ) : isError ? (
        <div className="d4-prod-state">
          <D4State
            kind="error"
            headingLevel={4}
            title="Não deu para carregar os produtos"
            text="Confira a conexão e tente de novo."
            actions={
              <button type="button" className="d4-btn" onClick={() => void refetch()}>
                Tentar de novo
              </button>
            }
          />
        </div>
      ) : items.length === 0 ? (
        showAdd ? null : <p className="d4-ficha-none">Nenhum produto vinculado.</p>
      ) : (
        <>
          <ul className="d4-prod-list">
            {items.map((item) => {
              const picked = pickedIds.includes(item.id);
              const tile = <IconPackage aria-hidden />;
              return (
                <li key={item.id} className="d4-prod-item">
                  {editPricing?.itemId === item.id ? (
                    <div className="d4-prod-edit">
                      <div className="d4-prod-pick-h">
                        <div>
                          <p className="d4-prod-eyebrow">Escolha o preço / cota</p>
                          <p className="d4-prod-pick-n" title={editPricing.productName}>
                            {editPricing.productName}
                          </p>
                        </div>
                        <D4FichaButton label="Cancelar edição" onClick={() => setEditPricing(null)}>
                          <IconX aria-hidden />
                        </D4FichaButton>
                      </div>
                      <PricingOptions
                        options={editPricing.options}
                        disabled={updateMutation.isPending}
                        currentOf={(o) => Number(item.unitPrice) === o.price && Number(item.discount) === (o.discountPercent ?? 0)}
                        onPick={applyEditPricingOption}
                      />
                    </div>
                  ) : editingItem === item.id && item.productType !== "SERVICE" ? (
                    <form
                      className="d4-prod-edit"
                      // Quem valida quantidade e desconto é o servidor, como hoje.
                      noValidate
                      onSubmit={(e) => {
                        e.preventDefault();
                        saveEdit(item.id);
                      }}
                    >
                      <p className="d4-prod-pick-n">{item.productName}</p>
                      <div className="d4-prod-edit-g">
                        <D4Field label="Qtd">
                          <D4Input type="number" step="0.01" min="0.01" inputMode="decimal" value={editQty} onChange={(e) => setEditQty(e.target.value)} />
                        </D4Field>
                        <D4Field label="Desc %">
                          <D4Input type="number" step="0.01" min="0" max="100" inputMode="decimal" value={editDiscount} onChange={(e) => setEditDiscount(e.target.value)} />
                        </D4Field>
                      </div>
                      <div className="d4-prod-edit-a">
                        <button type="button" className="d4-btn" onClick={() => setEditingItem(null)}>
                          <IconX aria-hidden />
                          <span>Cancelar</span>
                        </button>
                        <button type="submit" className="d4-btn d4-btn-primary" disabled={updateMutation.isPending}>
                          <IconCheck aria-hidden />
                          <span>Salvar</span>
                        </button>
                      </div>
                    </form>
                  ) : (
                    <div className="d4-prod-row">
                      {canSelectProducts ? (
                        <button
                          type="button"
                          className="d4-prod-tile"
                          onClick={() => toggleCourseSelect(item)}
                          aria-pressed={picked}
                          aria-label={picked ? `Desmarcar ${item.productName}` : `Selecionar ${item.productName}`}
                        >
                          {tile}
                        </button>
                      ) : (
                        <span className="d4-prod-tile" data-static aria-hidden>
                          {tile}
                        </span>
                      )}
                      <div className="d4-prod-info">
                        <p className="d4-prod-name" title={item.productName}>
                          {item.productName}
                        </p>
                        <p className="d4-prod-sub">
                          <span>{item.quantity} un.</span>
                          {item.courseMode ? <span>{item.courseMode}</span> : null}
                          {item.courseDuration ? <span>{item.courseDuration}</span> : null}
                          {item.productType === "SERVICE" ? <span>Serviço</span> : null}
                          {item.discount > 0 ? <span className="d4-prod-disc">-{item.discount}%</span> : null}
                          <AvailabilityBadge productId={item.productId} />
                        </p>
                        <ProductFields
                          values={customFieldsByProduct[item.productId]}
                          omitDuration={!!item.courseDuration}
                          omitMode={!!item.courseMode}
                        />
                      </div>
                      <span className="d4-prod-total">{formatCurrency(item.total)}</span>
                      <div className="d4-prod-acts">
                        {item.productKind === "COURSE" ? <SendGradeButton item={item} /> : null}
                        {item.productKind === "COURSE" ? (
                          <D4FichaButton
                            label={`Enviar mensagem de ${item.productName}`}
                            title="Enviar mensagem deste curso"
                            disabled={sendingCourseOfferId != null}
                            onClick={() => void handleSendCourseOffers([item])}
                          >
                            <IconSend aria-hidden />
                          </D4FichaButton>
                        ) : null}
                        {item.productType !== "SERVICE" ? (
                          <D4FichaButton
                            label="Editar item"
                            disabled={loadingEditId === item.id || updateMutation.isPending}
                            onClick={() => void startEdit(item)}
                          >
                            <IconPencil aria-hidden />
                          </D4FichaButton>
                        ) : null}
                        <D4FichaButton
                          label="Remover item"
                          onClick={async () => {
                            const ok = await confirmDialog({
                              title: "Remover produto",
                              description: "Remover este produto do negócio?",
                              confirmLabel: "Remover",
                              variant: "destructive",
                            });
                            if (ok) removeMutation.mutate(item.id);
                          }}
                        >
                          <IconX aria-hidden />
                        </D4FichaButton>
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>

          {showTotal ? (
            <p className="d4-prod-totalrow">
              <span>Total</span>
              <b>{formatCurrency(totalValue)}</b>
            </p>
          ) : null}

          {courseItems.length > 0 || canSelectProducts ? (
            <div className="d4-prod-send">
              <button
                type="button"
                className="d4-btn d4-btn-primary"
                disabled={sendingCourseOfferId != null || items.length === 0}
                onClick={() => {
                  if (canSelectProducts && selectedItems.length === 0) {
                    toast.error("Selecione pelo menos um produto pelo ícone ao lado do nome.");
                    return;
                  }
                  const targets =
                    selectedItems.length > 0 ? selectedItems : courseItems[0] ? [courseItems[0]] : items.slice(0, 1);
                  void handleSendCourseOffers(targets);
                }}
              >
                <IconSend aria-hidden />
                {/* Sem <span>: no celular a regra geral esconderia o nome. */}
                {sendingCourseOfferId != null ? "Preparando…" : selectedItems.length > 1 ? "Enviar produtos" : "Enviar produto"}
              </button>
              {canSelectProducts ? (
                <p className="d4-prod-help">
                  Toque no ícone do produto para selecionar vários — cada um vai em uma mensagem, com a própria imagem.
                </p>
              ) : null}
            </div>
          ) : null}
        </>
      )}
    </div>
  );

  // Dentro de um bloco que já tem título (ficha do contato): só o conteúdo.
  if (hideTitle) return body;
  // Protótipo (`.pr-head`): quantidade e "Adicionar" na linha do título.
  return (
    <D4FichaBlock
      title="Produtos"
      icon={<IconPackage />}
      {...d4Block}
      meta={
        d4Block?.meta || items.length > 0 ? (
          <>
            {d4Block?.meta}
            {items.length > 0 ? (
              <span>
                {items.length}
                <span className="d4-sr">{items.length === 1 ? " produto" : " produtos"}</span>
              </span>
            ) : null}
          </>
        ) : undefined
      }
      actions={addButton}
    >
      {body}
    </D4FichaBlock>
  );
}
