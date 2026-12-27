"use client";

import { D4Pend } from "@/components/crm/janelas-d4/pend";
import { useEffect, useState } from "react";
import { IconPencil } from "@tabler/icons-react";
import { toast } from "sonner";

import { ButtonGlass } from "@/components/crm/button-glass";
import { InputGlass } from "@/components/crm/input-glass";
import { D4Field, D4Input } from "@/components/crm/d4/d4-field";
import { D4Select } from "@/components/crm/d4/d4-select";
import { D4FootButtons } from "@/components/crm/janelas-d4/foot";
import {
  FormDialog,
  FormDialogIcon,
  formControlClass,
  formDialogCancelClass,
  formDialogPrimaryClass,
  formLabelClass,
} from "@/components/ui/form-dialog";
import type { CompanyListItemDto } from "@/features/directory-v2/api";
import { useUpdateCompany } from "@/features/directory-v2/hooks";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";
import { normalizePhone } from "@/lib/phone";

/** Campos da empresa que o popup edita (lista da tela Empresas ou detalhe). */
export type EditableCompany = Pick<
  CompanyListItemDto,
  "id" | "number" | "name" | "size" | "phone" | "domain" | "cep" | "city" | "state" | "address"
> & { industry?: string | null };

/**
 * "Editar empresa" — o mesmo popup da tela Empresas, reaproveitado no
 * painel "Dados do grupo" dos Grupos WhatsApp.
 */
export function EditCompanyDialog({
  company,
  onClose,
  onSaved,
}: {
  company: EditableCompany | null;
  onClose: () => void;
  /** Depois de salvar (ex.: o grupo atualiza o nome da empresa vinculada). */
  onSaved?: () => void;
}) {
  const open = company !== null;
  const [name, setName] = useState("");
  const [cnpj, setCnpj] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [cep, setCep] = useState("");
  const [city, setCity] = useState("");
  const [uf, setUf] = useState("");
  const [address, setAddress] = useState("");
  const [industry, setIndustry] = useState("");
  const updateMut = useUpdateCompany();
  const d4 = useUiD4Active();

  useEffect(() => {
    if (company) {
      setName(company.name);
      setCnpj(company.size ?? "");
      setPhone(company.phone ?? "");
      setEmail(company.domain ?? "");
      setCep(company.cep ?? "");
      setCity(company.city ?? "");
      setUf(company.state ?? "");
      setAddress(company.address ?? "");
      setIndustry(company.industry ?? "");
      updateMut.reset();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [company?.id]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const n = name.trim();
    if (!n || !company) return;
    const body = {
      name: n,
      size: cnpj.trim() || null,
      phone: normalizePhone(phone) ?? (phone.trim() || null),
      domain: email.trim() || null,
      cep: cep.trim() || null,
      city: city.trim() || null,
      state: uf.trim() || null,
      address: address.trim() || null,
    };
    let send: Partial<typeof body> & { industry?: string | null } = body;
    if (d4) {
      // Nova interface: só vai o que a pessoa mudou (o `PUT` aceita parcial). O segmento só existe aqui.
      const before: Record<keyof typeof body, [string, string]> = {
        name: [name, company.name],
        size: [cnpj, company.size ?? ""],
        phone: [phone, company.phone ?? ""],
        domain: [email, company.domain ?? ""],
        cep: [cep, company.cep ?? ""],
        city: [city, company.city ?? ""],
        state: [uf, company.state ?? ""],
        address: [address, company.address ?? ""],
      };
      send = Object.fromEntries(Object.entries(body).filter(([k]) => before[k as keyof typeof body][0] !== before[k as keyof typeof body][1]));
      if (industry !== (company.industry ?? "")) send.industry = industry.trim() || null;
      // Nada mudou: fecha sem chamar (o servidor recusa corpo vazio).
      if (Object.keys(send).length === 0) {
        onClose();
        return;
      }
    }
    updateMut.mutate({ id: company.id, body: send }, {
      onSuccess: () => { toast.success("Empresa atualizada."); onSaved?.(); onClose(); },
    });
  }

  if (d4) {
    const dirty =
      !!company &&
      (name !== company.name ||
        cnpj !== (company.size ?? "") ||
        phone !== (company.phone ?? "") ||
        email !== (company.domain ?? "") ||
        cep !== (company.cep ?? "") ||
        city !== (company.city ?? "") ||
        uf !== (company.state ?? "") ||
        address !== (company.address ?? "") ||
        industry !== (company.industry ?? ""));
    // Ordem de "Nova empresa" no protótipo; depois, os campos que só o CRM tem.
    return (
      <FormDialog
        open={open}
        onOpenChange={(next) => !next && onClose()}
        title="Editar empresa"
        description={company?.name}
        size="md"
        dirty={dirty}
        footer={
          <D4FootButtons
            form="edit-company-form"
            disabled={!name.trim() || updateMut.isPending}
            go={updateMut.isPending ? "Salvando..." : "Salvar"}
          />
        }
      >
        <form id="edit-company-form" onSubmit={handleSubmit} className="d4-cf">
          <D4Field label="CNPJ" optional>
            <D4Input value={cnpj} onChange={(e) => setCnpj(e.target.value)} placeholder="00.000.000/0000-00" inputMode="numeric" autoComplete="off" />
          </D4Field>
          <D4Field label="Razão social" required>
            <D4Input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Razão social ou nome fantasia" autoComplete="off" />
          </D4Field>
          <D4Field label={<>Nome fantasia<D4Pend why="nome fantasia da empresa" /></>}>
            <D4Input disabled placeholder="Como a empresa é conhecida" />
          </D4Field>
          <div className="d4-cf-2">
            <D4Field label="Segmento">
              <D4Input value={industry} onChange={(e) => setIndustry(e.target.value)} placeholder="Ex.: Varejo alimentar" autoComplete="off" />
            </D4Field>
            <D4Field label={<>Porte<D4Pend why="porte da empresa (funcionários)" /></>}>
              <D4Select aria-label="Porte (funcionários)" disabled options={[{ value: "", label: "Não informado" }]} value="" />
            </D4Field>
          </div>
          <div className="d4-cf-2">
            <div className="d4-fld">
              <span className="d4-fld-label">Cidade e UF</span>
              <div className="d4-jan-cityuf">
                <D4Input aria-label="Cidade" value={city} onChange={(e) => setCity(e.target.value)} placeholder="Uberlândia" autoComplete="off" />
                <D4Input aria-label="Estado" value={uf} onChange={(e) => setUf(e.target.value)} placeholder="UF" autoComplete="off" />
              </div>
            </div>
            <D4Field label={<>Responsável<D4Pend why="responsável pela empresa" /></>}>
              <D4Select aria-label="Responsável" disabled options={[{ value: "", label: "Sem responsável" }]} value="" />
            </D4Field>
          </div>
          <D4Field label={<>Site<D4Pend why="site da empresa" /></>}>
            <D4Input disabled placeholder="empresa.com.br" />
          </D4Field>
          <D4Field label="Telefone" optional>
            <D4Input type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="(11) 3333-4444" autoComplete="off" />
          </D4Field>
          <D4Field label="E-mail" optional>
            <D4Input type="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="contato@empresa.com" autoComplete="off" />
          </D4Field>
          <D4Field label="CEP" optional>
            <D4Input value={cep} onChange={(e) => setCep(e.target.value)} placeholder="00000-000" autoComplete="off" />
          </D4Field>
          <D4Field label="Endereço da empresa" optional>
            <D4Input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Rua, número, complemento" autoComplete="off" />
          </D4Field>
          {company?.number != null ? (
            <D4Field label="Número (ID)" hint="Identificador usado na busca e na importação por planilha.">
              <D4Input readOnly value={`#${company.number}`} />
            </D4Field>
          ) : null}
          {updateMut.isError ? (
            <p className="d4-fld-err" role="alert">{updateMut.error instanceof Error ? updateMut.error.message : "Erro ao atualizar empresa."}</p>
          ) : null}
        </form>
      </FormDialog>
    );
  }

  return (
    <FormDialog
      open={open}
      onOpenChange={(next) => !next && onClose()}
      title="Editar empresa"
      description={name || company?.name}
      icon={
        <FormDialogIcon>
          <IconPencil className="size-4" />
        </FormDialogIcon>
      }
      size="lg"
      footer={
        <>
          <ButtonGlass variant="glass" size="sm" type="button" onClick={onClose} className={formDialogCancelClass}>Cancelar</ButtonGlass>
          <ButtonGlass variant="primary" size="sm" type="submit" form="edit-company-form" disabled={!name.trim() || updateMut.isPending} className={formDialogPrimaryClass}>{updateMut.isPending ? "Salvando..." : "Salvar"}</ButtonGlass>
        </>
      }
    >
      <form id="edit-company-form" onSubmit={handleSubmit} className="flex flex-col">
        {company?.number != null ? (
          // ID público da empresa (o mesmo da URL, da busca e da planilha de
          // importação/exportação). Só leitura: é a chave que identifica a
          // empresa ao reimportar.
          <div className="grid grid-cols-[120px_1fr] gap-3">
            <label className="mb-3 block">
              <span className={formLabelClass}>Número (ID)</span>
              <InputGlass
                type="text"
                readOnly
                aria-readonly="true"
                value={`#${company.number}`}
                title="Identificador da empresa — usado na busca e na importação por planilha"
                className={`${formControlClass} cursor-default tabular-nums text-[var(--text-muted)]`}
              />
            </label>
            <FieldInput label="Nome da empresa *" type="text" required autoFocus value={name} onChange={setName} placeholder="Razão social ou nome fantasia" />
          </div>
        ) : (
          <FieldInput label="Nome da empresa *" type="text" required autoFocus value={name} onChange={setName} placeholder="Razão social ou nome fantasia" />
        )}
        <div className="grid grid-cols-2 gap-3">
          <FieldInput label="CNPJ" type="text" value={cnpj} onChange={setCnpj} placeholder="00.000.000/0000-00" />
          <FieldInput label="Telefone" type="tel" value={phone} onChange={setPhone} placeholder="(11) 3333-4444" />
        </div>
        <FieldInput label="E-mail" type="email" value={email} onChange={setEmail} placeholder="contato@empresa.com" />
        <div className="grid grid-cols-[1fr_1.4fr_0.7fr] gap-3">
          <FieldInput label="CEP" type="text" value={cep} onChange={setCep} placeholder="00000-000" />
          <FieldInput label="Cidade" type="text" value={city} onChange={setCity} placeholder="São Paulo" />
          <FieldInput label="Estado" type="text" value={uf} onChange={setUf} placeholder="UF" />
        </div>
        <FieldInput label="Endereço da empresa" type="text" value={address} onChange={setAddress} placeholder="Rua, número, complemento" />
        {updateMut.isError && (
          <p className="text-[12px] text-[var(--color-danger-text)]">{updateMut.error instanceof Error ? updateMut.error.message : "Erro ao atualizar empresa."}</p>
        )}
      </form>
    </FormDialog>
  );
}

export function FieldInput({ label, type, value, onChange, placeholder, required, autoFocus }: {
  label: string; type: string; value: string; onChange: (v: string) => void;
  placeholder?: string; required?: boolean; autoFocus?: boolean;
}) {
  return (
    <label className="mb-3 block">
      <span className={formLabelClass}>{label}</span>
      <InputGlass type={type} required={required} autoFocus={autoFocus} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className={formControlClass} />
    </label>
  );
}
