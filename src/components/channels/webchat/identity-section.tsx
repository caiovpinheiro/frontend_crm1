"use client";

/**
 * Seção "Identificação pelo site" (frente A) do painel Webchat: chave de
 * identidade (assina o `userHash`), campo do contato que guarda o
 * `externalId` do site e mapeamento atributo → campo personalizado.
 * Contrato: `backend_crm1/docs/decisoes/webchat-widget.md` §9.4/§9.7.
 */
import { IconPlus as Plus, IconX as X } from "@tabler/icons-react";
import { useQuery } from "@tanstack/react-query";

import { ButtonSwitch as Button, InputSwitch as Input, LabelSwitch as Label, SelectNativeSwitch } from "@/components/crm/d4/d4-controls-switch";

import { WebchatSecretField } from "./secret-field";
import { fetchCustomFieldOptions } from "./options";
import { WEBCHAT_ATTRIBUTE_RE, type WebchatV2SectionProps } from "./v2-config";

export function WebchatIdentitySection({
  channelId,
  value,
  onChange,
  secrets,
  onSecretsChange,
}: WebchatV2SectionProps) {
  const { data: fields = [] } = useQuery({
    queryKey: ["webchat-v2-options", "custom-fields", "contact"],
    queryFn: () => fetchCustomFieldOptions("contact"),
    staleTime: 60_000,
  });
  const identity = value.identity;
  const setIdentity = (p: Partial<typeof identity>) => onChange({ ...value, identity: { ...identity, ...p } });
  const matchValue = identity.matchField.type === "customField" ? identity.matchField.customFieldId : "";
  const attributeCount = new Map<string, number>();
  for (const row of identity.attributeMap) {
    if (row.attribute) attributeCount.set(row.attribute, (attributeCount.get(row.attribute) ?? 0) + 1);
  }

  return (
    <section className="space-y-3" aria-labelledby="wc-identity-title">
      <p
        id="wc-identity-title"
        className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]"
      >
        Identificação pelo site
      </p>
      <p className="text-xs text-[var(--text-muted)]">
        O site informa quem é o visitante logado com <code>identify</code> e uma assinatura
        (<code>userHash</code>) feita no servidor dele com esta chave. Sem assinatura válida, nada
        é ligado a um contato existente.
      </p>
      <WebchatSecretField
        channelId={channelId}
        kind="identity"
        label="Chave de identidade"
        status={secrets.identity}
        onRotated={onSecretsChange}
      />
      <div className="space-y-1 rounded-md bg-[var(--glass-bg-subtle)] p-2 text-xs text-[var(--text-muted)]">
        <p>
          No servidor do site: <code>userHash = hex(HMAC-SHA256(chave, externalId))</code>. A chave
          nunca vai para o navegador.
        </p>
        <p>
          Na página: <code>BwipoWebchat.identify({"{ externalId, userHash, name, email, phone, attributes }"})</code>
        </p>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="wc-match-field" className="text-xs">
          Onde fica o identificador do site no contato
        </Label>
        <SelectNativeSwitch
          id="wc-match-field"
          d4Label="Onde fica o identificador do site no contato"
          value={matchValue}
          onValueChange={(v) =>
            setIdentity({
              matchField: v
                ? { type: "customField", customFieldId: v }
                : { type: "externalId" },
            })
          }
          options={[{ value: "", label: "ID externo do contato" }, ...fields.map((f) => ({ value: f.id, label: `Campo: ${f.label}` }))]}
        />
      </div>
      <div className="space-y-1.5">
        <Label className="text-xs">Atributos do site → campos do contato</Label>
        {identity.attributeMap.map((row, i) => (
          <div key={i} className="flex gap-2">
            <Input
              aria-label={`Atributo ${i + 1}`}
              placeholder="nome_do_atributo"
              value={row.attribute}
              aria-invalid={
                row.attribute !== "" &&
                (!WEBCHAT_ATTRIBUTE_RE.test(row.attribute) || (attributeCount.get(row.attribute) ?? 0) > 1)
              }
              className="font-mono text-xs"
              onChange={(e) => {
                const next = [...identity.attributeMap];
                next[i] = { ...row, attribute: e.target.value.trim() };
                setIdentity({ attributeMap: next });
              }}
            />
            <SelectNativeSwitch
              aria-label={`Campo do atributo ${i + 1}`}
              value={row.customFieldId}
              onValueChange={(v) => {
                const next = [...identity.attributeMap];
                next[i] = { ...row, customFieldId: v };
                setIdentity({ attributeMap: next });
              }}
              options={[{ value: "", label: "Escolha o campo" }, ...fields.map((f) => ({ value: f.id, label: f.label }))]}
            />
            <Button
              d4Icon
              type="button"
              variant="ghost"
              size="sm"
              aria-label={`Remover atributo ${i + 1}`}
              onClick={() => setIdentity({ attributeMap: identity.attributeMap.filter((_, j) => j !== i) })}
            >
              <X className="size-3.5" />
            </Button>
          </div>
        ))}
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="gap-1"
          onClick={() =>
            setIdentity({ attributeMap: [...identity.attributeMap, { attribute: "", customFieldId: "" }] })
          }
        >
          <Plus className="size-3.5" />
          Adicionar atributo
        </Button>
        <p className="text-xs text-[var(--text-muted)]">
          Atributo sem campo escolhido é ignorado. Cada atributo aparece uma vez só.
        </p>
      </div>
    </section>
  );
}
