"use client";

import type { ReactNode } from "react";
import { IconBriefcase, IconBuildingStore, IconCash, IconPlus, IconSchool } from "@tabler/icons-react";

import {
  D4Badge,
  D4Field,
  D4FileField,
  D4Input,
  D4MoneyInput,
  D4OptionCard,
  D4OptionGroup,
  D4Section,
  D4Select,
  D4Switch,
  D4Textarea,
} from "@/components/crm/d4";
import { DateInput } from "@/components/ui/date-input";
import { pendingTitle } from "@/components/crm/d4/d4-config-j2";
import { D4O2Remove } from "@/components/crm/d4/d4-config-o2";
import { D4PendingBadge } from "@/components/crm/d4/d4-pending-badge";
import { ButtonGlass } from "@/components/crm/button-glass";
import { FormDialog } from "@/components/ui/form-dialog";
import { MoneyInput } from "@/components/ui/money-input";
import { capabilityMeta } from "@/features/catalogs-v2/constants";
import type { CatalogCapabilityView } from "@/features/catalogs-v2/types";

import {
  COURSE_LEVEL_LABEL,
  COURSE_MODE_LABEL,
  KIND_LABEL,
  PLAN_INTERVAL_LABEL,
  type CourseClass,
  type CourseLevel,
  type CourseMode,
  type PlanInterval,
  type ProductDetail,
  type ProductKind,
  type ProductPlan,
} from "./types";

const PENDING_BILLING = pendingTitle("o cadastro de produto ainda não guarda o tipo de cobrança");

const CREATE_TYPES: { kind: ProductKind; title: string; icon: ReactNode }[] = [
  { kind: "PHYSICAL", title: "Produto", icon: <IconBuildingStore /> },
  { kind: "SERVICE", title: "Serviço", icon: <IconCash /> },
  { kind: "COURSE", title: "Curso", icon: <IconSchool /> },
];

const KIND_ICON: Record<ProductKind, ReactNode> = {
  PHYSICAL: <IconBuildingStore aria-hidden />,
  SERVICE: <IconCash aria-hidden />,
  COURSE: <IconSchool aria-hidden />,
  JOB_OPENING: <IconBriefcase aria-hidden />,
};

const intOnly = (v: string) => v === "" || /^\d+$/.test(v);

export type PricingRowD4 = {
  key: string;
  price: string;
  channel: string;
  discount: string;
  priceWithDiscount: string;
  installments: string;
  months: string;
};

export type ProductDialogD4Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isEdit: boolean;
  saving: boolean;
  onSave: () => void;
  detail: ProductDetail | undefined;

  kind: ProductKind;
  onKind: (k: ProductKind) => void;
  name: string;
  onName: (v: string) => void;
  sku: string;
  onSku: (v: string) => void;
  description: string;
  onDescription: (v: string) => void;
  /** Preço do topo: em curso é o da primeira linha (na pós, o preço base único). */
  price: string;
  onPrice: (v: string) => void;
  unit: string;
  onUnit: (v: string) => void;
  isActive: boolean;
  onActive: (v: boolean) => void;
  weightGrams: string;
  onWeightGrams: (v: string) => void;

  imageUrl: string | null;
  imageName: string | null;
  imageUploading: boolean;
  onImageFile: (f: File) => void;
  onImageRemove: () => void;

  catalogId: string;
  catalogOptions: { value: string; label: string; description?: string }[];
  onCatalogId: (v: string) => void;
  inheritedCaps: CatalogCapabilityView[];

  plans: ProductPlan[];
  onPlans: (fn: (p: ProductPlan[]) => ProductPlan[]) => void;

  courseLevel: CourseLevel | "";
  onCourseLevel: (v: CourseLevel) => void;
  courseGrau: string;
  onCourseGrau: (v: string) => void;
  courseSemester: string;
  onCourseSemester: (v: string) => void;
  courseMode: CourseMode;
  onCourseMode: (v: CourseMode) => void;
  postSalePipelineId: string;
  onPostSalePipelineId: (v: string) => void;
  pipelines: { id: string; name: string }[];
  classes: CourseClass[];
  onClasses: (fn: (c: CourseClass[]) => CourseClass[]) => void;
  pricingRows: PricingRowD4[];
  onPricingRow: (key: string, patch: Partial<PricingRowD4>) => void;
  onPricingAdd: () => void;
  onPricingRemove: (key: string) => void;

  gradeUrl: string | null;
  gradeFileName: string | null;
  gradeUploading: boolean;
  onGradeFile: (f: File) => void;
  onGradeUrl: (v: string) => void;
  onGradeRemove: () => void;

  metaRetailerId: string;
  onMetaRetailerId: (v: string) => void;
  publishingMeta: boolean;
  onPublishMeta: () => void;
  metaMessage: string | null;

  couponsCount: number;
  coupons: ReactNode;
  /** Seções que só existem com o produto salvo; `null` na criação ou sem permissão. */
  preview: ReactNode;
  offers: ReactNode;
  stakeholders: ReactNode;
  inventory: ReactNode;
};

/**
 * Novo/Editar produto na nova interface (protótipo d4-s2.js, janela "produto"):
 * Nome, Preço e Cobrança lado a lado, Código e Descrição, nesta ordem. O que é
 * só do CRM vem depois: tipo, situação, imagem, catálogo e, em seções que abrem,
 * planos, curso, turmas, WhatsApp, ofertas, pessoas, cupons e estoque. Só
 * desenha: estado, validação e chamadas continuam no `ProductDialog`.
 */
export function ProductDialogD4(p: ProductDialogD4Props) {
  const course = p.kind === "COURSE";
  const postgrad = course && p.courseLevel === "POSTGRADUATE";
  const metaLink = p.detail?.metaLinks?.[0];
  const setPlan = (i: number, patch: Partial<ProductPlan>) =>
    p.onPlans((arr) => arr.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const setClass = (i: number, patch: Partial<CourseClass>) =>
    p.onClasses((arr) => arr.map((x, j) => (j === i ? { ...x, ...patch } : x)));

  return (
    <FormDialog
      open={p.open}
      onOpenChange={p.onOpenChange}
      size="lg"
      className="d4-o2-dlg"
      title={p.isEdit ? "Editar produto" : "Novo produto"}
      description={
        p.isEdit
          ? "A mudança de preço vale para negócios novos. Os que já existem mantêm o valor combinado."
          : "Aparece para escolha em Novo negócio e no fechamento."
      }
      footer={
        <>
          <ButtonGlass type="button" variant="glass" data-d4-role="cancel" onClick={() => p.onOpenChange(false)}>
            Cancelar
          </ButtonGlass>
          <ButtonGlass
            type="button"
            variant="primary"
            onClick={p.onSave}
            disabled={p.saving || !p.name.trim()}
            aria-busy={p.saving || undefined}
          >
            {p.saving ? "Salvando…" : p.isEdit ? "Salvar" : "Criar produto"}
          </ButtonGlass>
        </>
      }
    >
      <div className="d4-o2-form">
        <D4Field label="Nome">
          <D4Input value={p.name} onChange={(e) => p.onName(e.target.value)} placeholder="Ex.: Plano Pro" autoComplete="off" />
        </D4Field>
        <div className="d4-s2-grid2">
          {/* Graduação só tem preço em "Preços e cotas", como na interface atual. */}
          {course && !postgrad ? null : (
            <D4Field label="Preço">
              <MoneyInput as={D4MoneyInput} value={p.price} onValueChange={p.onPrice} placeholder="0,00" />
            </D4Field>
          )}
          <D4Field label={<>Cobrança <D4PendingBadge title={PENDING_BILLING} className="d4-o2-pend" /></>}>
            <D4Select options={[]} placeholder="" aria-label="Cobrança" disabled className="d4-o2-rec w-full" />
          </D4Field>
        </div>
        <D4Field label="Código" optional>
          <D4Input
            className="d4-o2-mono d4-o2-sku"
            value={p.sku}
            onChange={(e) => p.onSku(e.target.value)}
            placeholder="Ex.: PLN-PRO"
            autoComplete="off"
          />
        </D4Field>
        <D4Field label="Descrição" optional>
          <D4Textarea
            rows={3}
            value={p.description}
            onChange={(e) => p.onDescription(e.target.value)}
            placeholder="O que está incluído"
          />
        </D4Field>

        {/* ── Só do CRM ── */}
        {p.isEdit ? (
          <D4Field label="Tipo de produto" hint="O tipo não muda depois da criação.">
            <span>
              <D4Badge icon={KIND_ICON[p.kind]}>{KIND_LABEL[p.kind]}</D4Badge>
            </span>
          </D4Field>
        ) : (
          <D4OptionGroup
            legend="Tipo de produto"
            className="d4-o2-opt3"
            hint="O catálogo escolhido pode trazer mais campos, como os de vaga."
          >
            {CREATE_TYPES.map((t) => (
              <D4OptionCard
                key={t.kind}
                name="d4-o2-kind"
                title={t.title}
                icon={t.icon}
                checked={p.kind === t.kind}
                onChange={() => p.onKind(t.kind)}
              />
            ))}
          </D4OptionGroup>
        )}

        {course ? (
          <>
            <D4OptionGroup legend="Nível do curso" hint="Graduação e pós usam campos e regras diferentes.">
              {(["GRADUATION", "POSTGRADUATE"] as const).map((l) => (
                <D4OptionCard
                  key={l}
                  name="d4-o2-level"
                  title={COURSE_LEVEL_LABEL[l]}
                  checked={p.courseLevel === l}
                  onChange={() => p.onCourseLevel(l)}
                />
              ))}
            </D4OptionGroup>
            <D4Field label="Grau" optional>
              <D4Input value={p.courseGrau} onChange={(e) => p.onCourseGrau(e.target.value)} />
            </D4Field>
          </>
        ) : null}

        <D4Switch
          label="À venda"
          description="Pausado, o produto sai das seleções e continua na lista."
          checked={p.isActive}
          onCheckedChange={p.onActive}
        />

        {p.kind === "PHYSICAL" ? (
          <div className="d4-s2-grid2">
            <D4Field label="Unidade">
              <D4Input value={p.unit} onChange={(e) => p.onUnit(e.target.value)} />
            </D4Field>
            <D4Field label="Peso em gramas" optional>
              <D4Input
                type="number"
                min="0"
                value={p.weightGrams}
                onChange={(e) => p.onWeightGrams(e.target.value)}
                placeholder="Ex.: 500"
              />
            </D4Field>
          </div>
        ) : null}

        <D4Field label="Imagem" optional hint="Vai no chat antes do texto quando alguém envia o produto. JPG, PNG, WEBP ou GIF, até 16 MB.">
          {p.imageUrl ? (
            <div className="d4-o2-img">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.imageUrl} alt={p.imageName ?? "Produto"} />
              <span>{p.imageUploading ? "Enviando…" : (p.imageName ?? "Imagem")}</span>
              <D4O2Remove label="Remover imagem" onClick={p.onImageRemove} disabled={p.imageUploading} />
            </div>
          ) : null}
          <D4FileField
            accept="image/jpeg,image/png,image/webp,image/gif"
            disabled={p.imageUploading}
            hint={p.imageUploading ? "Enviando…" : p.imageUrl ? "Escolha outra para trocar" : undefined}
            onFiles={(files) => files[0] && p.onImageFile(files[0])}
          />
        </D4Field>

        <D4Field
          label="Catálogo"
          hint={
            p.inheritedCaps.length > 0
              ? undefined
              : p.catalogId
                ? "Este catálogo não liga nenhuma capacidade."
                : "O catálogo define regras para vários produtos: preços, disponibilidade, entrega."
          }
        >
          <D4Select
            options={p.catalogOptions}
            value={p.catalogId}
            onValueChange={p.onCatalogId}
            placeholder="Sem catálogo"
            searchable={p.catalogOptions.length > 6}
            title="Catálogo"
            className="w-full"
          />
          {p.inheritedCaps.length > 0 ? (
            <span className="d4-stag" role="list" aria-label="Capacidades que vêm do catálogo">
              {p.inheritedCaps.map((c) => {
                const meta = capabilityMeta(c.capabilityKey);
                const Icon = meta.icon;
                const locked = c.overridePolicy === "LOCKED";
                return (
                  <span key={c.id} role="listitem" title={locked ? "Travada: vem do catálogo e não muda no produto" : undefined}>
                    <D4Badge icon={<Icon aria-hidden />}>{locked ? `${meta.short} · travada` : meta.short}</D4Badge>
                  </span>
                );
              })}
            </span>
          ) : null}
        </D4Field>

        {p.kind === "JOB_OPENING" ? (
          <p className="d4-fld-hint">
            Produtos do tipo Vaga geram processos seletivos. As vagas são criadas quando um negócio com este produto é ganho,
            ou à mão na tela Vagas.
          </p>
        ) : null}

        {course ? (
          <>
            <D4Section title="Preços e cotas" summary={String(p.pricingRows.length)} defaultOpen>
              <div className="d4-o2-lines">
                {p.pricingRows.map((row, i) => (
                  <div key={row.key} className="d4-o2-line" role="group" aria-label={`Preço ${i + 1}`}>
                    {postgrad ? (
                      <D4Field label="Meses">
                        <D4Input
                          type="number"
                          inputMode="numeric"
                          min={1}
                          step={1}
                          value={row.months}
                          placeholder="Ex.: 18"
                          onChange={(e) => intOnly(e.target.value) && p.onPricingRow(row.key, { months: e.target.value })}
                        />
                      </D4Field>
                    ) : (
                      <D4Field label="Preço">
                        <MoneyInput as={D4MoneyInput} value={row.price} onValueChange={(v) => p.onPricingRow(row.key, { price: v })} />
                      </D4Field>
                    )}
                    <D4Field label="Cota">
                      <D4Input
                        value={row.channel}
                        placeholder="Ex.: WhatsApp"
                        onChange={(e) => p.onPricingRow(row.key, { channel: e.target.value })}
                      />
                    </D4Field>
                    <D4Field label="Desconto (%)">
                      <D4Input
                        type="number"
                        min="0"
                        max="100"
                        step="0.01"
                        value={row.discount}
                        onChange={(e) => p.onPricingRow(row.key, { discount: e.target.value })}
                      />
                    </D4Field>
                    <D4Field label="Com desconto">
                      <MoneyInput
                        as={D4MoneyInput}
                        value={row.priceWithDiscount}
                        onValueChange={(v) => p.onPricingRow(row.key, { priceWithDiscount: v })}
                      />
                    </D4Field>
                    {postgrad ? (
                      <D4Field label="Parcelas">
                        <D4Input
                          type="number"
                          inputMode="numeric"
                          min={1}
                          step={1}
                          value={row.installments}
                          placeholder="Ex.: 12"
                          onChange={(e) => intOnly(e.target.value) && p.onPricingRow(row.key, { installments: e.target.value })}
                        />
                      </D4Field>
                    ) : null}
                    <span className="d4-o2-end">
                      <D4O2Remove
                        label={`Remover preço ${i + 1}`}
                        disabled={p.pricingRows.length <= 1}
                        onClick={() => p.onPricingRemove(row.key)}
                      />
                    </span>
                  </div>
                ))}
              </div>
              <div className="d4-o2-act">
                <button type="button" className="d4-btn" onClick={p.onPricingAdd}>
                  <IconPlus aria-hidden />
                  Adicionar preço ou cota
                </button>
              </div>
            </D4Section>

            <D4Section title="Curso" summary={COURSE_MODE_LABEL[p.courseMode]}>
              <div className="d4-s2-grid2">
                <D4Field label="Modalidade">
                  <D4Select
                    title="Modalidade"
                    className="w-full"
                    options={(Object.keys(COURSE_MODE_LABEL) as CourseMode[]).map((m) => ({ value: m, label: COURSE_MODE_LABEL[m] }))}
                    value={p.courseMode}
                    onValueChange={(v) => p.onCourseMode(v as CourseMode)}
                  />
                </D4Field>
                {!postgrad ? (
                  <D4Field label="Semestre">
                    <D4Input
                      type="number"
                      inputMode="numeric"
                      min={1}
                      step={1}
                      value={p.courseSemester}
                      placeholder="Ex.: 1"
                      onChange={(e) => intOnly(e.target.value) && p.onCourseSemester(e.target.value)}
                    />
                  </D4Field>
                ) : null}
                <D4Field label="Funil pós-venda">
                  <D4Select
                    title="Funil pós-venda"
                    className="w-full"
                    options={[{ value: "", label: "Nenhum" }, ...p.pipelines.map((x) => ({ value: x.id, label: x.name }))]}
                    value={p.postSalePipelineId}
                    onValueChange={p.onPostSalePipelineId}
                  />
                </D4Field>
              </div>
              <D4Field
                label="Grade curricular"
                optional
                hint="Na mensagem do produto, use a variável Grade curricular: ao enviar, o arquivo vai junto. Até 16 MB."
              >
                <D4FileField
                  disabled={p.gradeUploading}
                  hint={p.gradeUploading ? "Enviando…" : undefined}
                  files={p.gradeUrl ? [{ id: "grade", name: p.gradeFileName ?? "Grade curricular" }] : []}
                  onRemove={p.onGradeRemove}
                  onFiles={(files) => files[0] && p.onGradeFile(files[0])}
                />
              </D4Field>
              <D4Field label="Endereço da grade" optional>
                <D4Input
                  value={p.gradeUrl?.startsWith("https://") ? p.gradeUrl : ""}
                  placeholder={
                    p.gradeUrl && !p.gradeUrl.startsWith("https://") ? "Arquivo enviado. Cole um https:// para trocar" : "https://"
                  }
                  onChange={(e) => p.onGradeUrl(e.target.value)}
                />
              </D4Field>
              <p className="d4-fld-hint">
                Duração, público-alvo e observações são campos personalizados de Produto: cadastre em Configurações › Campos
                personalizados.
              </p>
            </D4Section>

            <D4Section title="Turmas" summary={p.classes.length ? String(p.classes.length) : "Nenhuma"}>
              {p.classes.length ? (
                <div className="d4-o2-lines">
                  {p.classes.map((c, i) => (
                    <div key={i} className="d4-o2-line" role="group" aria-label={`Turma ${i + 1}`}>
                      <D4Field label="Nome">
                        <D4Input value={c.name} onChange={(e) => setClass(i, { name: e.target.value })} />
                      </D4Field>
                      <D4Field label="Início">
                        <DateInput
                          type="date"
                          value={(c.startsAt ?? "").slice(0, 10)}
                          onChange={(e) => setClass(i, { startsAt: e.target.value })}
                        />
                      </D4Field>
                      <D4Field label="Local">
                        <D4Input value={c.location ?? ""} onChange={(e) => setClass(i, { location: e.target.value })} />
                      </D4Field>
                      <span className="d4-o2-end">
                        <D4O2Remove
                          label={`Remover turma ${c.name || i + 1}`}
                          onClick={() => p.onClasses((arr) => arr.filter((_, j) => j !== i))}
                        />
                      </span>
                    </div>
                  ))}
                </div>
              ) : null}
              <div className="d4-o2-act">
                <button
                  type="button"
                  className="d4-btn"
                  onClick={() => p.onClasses((c) => [...c, { name: "", startsAt: "", endsAt: "", location: "" }])}
                >
                  <IconPlus aria-hidden />
                  Adicionar turma
                </button>
              </div>
            </D4Section>
          </>
        ) : null}

        {p.kind === "SERVICE" ? (
          <D4Section title="Planos" summary={p.plans.length ? String(p.plans.length) : "Nenhum"} defaultOpen>
            {p.plans.length ? (
              <div className="d4-o2-lines">
                {p.plans.map((pl, i) => (
                  <div key={i} className="d4-o2-line" role="group" aria-label={`Plano ${i + 1}`}>
                    <D4Field label="Nome">
                      <D4Input value={pl.name} onChange={(e) => setPlan(i, { name: e.target.value })} />
                    </D4Field>
                    <D4Field label="Intervalo">
                      <D4Select
                        title="Intervalo"
                        className="w-full"
                        options={(Object.keys(PLAN_INTERVAL_LABEL) as PlanInterval[]).map((iv) => ({
                          value: iv,
                          label: PLAN_INTERVAL_LABEL[iv],
                        }))}
                        value={pl.interval}
                        onValueChange={(v) => setPlan(i, { interval: v as PlanInterval })}
                      />
                    </D4Field>
                    <D4Field label="Valor">
                      <MoneyInput as={D4MoneyInput} value={pl.amount} onValueChange={(v) => setPlan(i, { amount: v })} />
                    </D4Field>
                    <span className="d4-o2-end">
                      <D4O2Remove
                        label={`Remover plano ${pl.name || i + 1}`}
                        onClick={() => p.onPlans((arr) => arr.filter((_, j) => j !== i))}
                      />
                    </span>
                  </div>
                ))}
              </div>
            ) : null}
            <p className="d4-fld-hint">Os planos são referência de preço. O CRM não cobra o cliente sozinho.</p>
            <div className="d4-o2-act">
              <button
                type="button"
                className="d4-btn"
                onClick={() => p.onPlans((arr) => [...arr, { name: "", interval: "MONTHLY", amount: "", active: true }])}
              >
                <IconPlus aria-hidden />
                Adicionar plano
              </button>
            </div>
          </D4Section>
        ) : null}

        {p.offers}
        <D4Section title="Cupons" summary={p.couponsCount ? String(p.couponsCount) : "Nenhum"}>
          {p.coupons}
        </D4Section>
        {p.stakeholders}
        {p.inventory}
        {p.preview}

        {p.isEdit ? (
          <D4Section title="Catálogo do WhatsApp" summary={metaLink?.syncStatus === "SYNCED" ? "Publicado" : undefined}>
            <D4Field
              label="ID do produto na Meta"
              hint="É o código deste produto. Sem código, o CRM usa bwipo e o número. Sem vínculo, o envio continua no formato atual."
              error={metaLink?.syncStatus !== "SYNCED" ? (metaLink?.lastSyncError ?? undefined) : undefined}
            >
              <D4Input
                value={p.metaRetailerId}
                onChange={(e) => p.onMetaRetailerId(e.target.value)}
                placeholder={p.sku.trim() || "Mesmo código do produto"}
              />
            </D4Field>
            {metaLink?.syncStatus === "SYNCED" ? (
              <p className="d4-fld-hint">Publicado no catálogo da Meta com o nome, o preço e a imagem já salvos.</p>
            ) : null}
            {p.metaMessage ? <p className="d4-fld-hint">{p.metaMessage}</p> : null}
            <div className="d4-o2-act">
              <button
                type="button"
                className="d4-btn"
                disabled={p.publishingMeta}
                aria-busy={p.publishingMeta || undefined}
                onClick={p.onPublishMeta}
              >
                {p.publishingMeta ? "Criando…" : "Criar no catálogo da Meta"}
              </button>
            </div>
          </D4Section>
        ) : null}

        {p.detail?.jobOpenings && p.detail.jobOpenings.length > 0 ? (
          <D4Section title="Vagas vinculadas" summary={String(p.detail.jobOpenings.length)}>
            <span className="d4-stag">
              {p.detail.jobOpenings.map((j) => (
                <D4Badge key={j.id}>{j.title}</D4Badge>
              ))}
            </span>
          </D4Section>
        ) : null}
      </div>
    </FormDialog>
  );
}
