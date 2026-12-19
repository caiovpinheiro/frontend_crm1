"use client"

import { useState } from "react"
import { IconMail, IconPhone } from "@tabler/icons-react"

import {
  D4Field,
  D4Input,
  D4MoneyInput,
  D4PhoneInput,
  D4Textarea,
} from "@/components/crm/d4/d4-field"
import {
  D4Checkbox,
  D4FileField,
  D4OptionCard,
  D4OptionGroup,
  D4Section,
  D4Switch,
  type D4FileItem,
} from "@/components/crm/d4/d4-field-controls"

import { Sec } from "./shared"

type Estado = "normal" | "erro" | "desabilitado" | "leitura"
const ESTADOS: [Estado, string][] = [
  ["normal", "Normal"],
  ["erro", "Com erro"],
  ["desabilitado", "Desabilitado"],
  ["leitura", "Só leitura"],
]

function Campos({ estado }: { estado: Estado }) {
  const erro = estado === "erro"
  const off = estado === "desabilitado"
  const ro = estado === "leitura"
  const [liga, setLiga] = useState(true)
  const [arquivos, setArquivos] = useState<D4FileItem[]>([
    { id: "a", name: "proposta.pdf", sizeLabel: "2,4 MB" },
    { id: "b", name: "contrato.pdf", sizeLabel: "1,1 MB", progress: 60 },
    ...(erro ? [{ id: "c", name: "foto.png", sizeLabel: "12 MB", error: "O arquivo passa de 10 MB." }] : []),
  ])
  const e = (msg: string) => (erro ? msg : undefined)
  return (
    <div data-variante={`Campos ${estado}`} className="flex flex-col gap-4 rounded-xl border border-border bg-card p-4">
      <D4Field label="Nome" required hint="Como aparece nas listas." error={e("Informe o nome.")} disabled={off}>
        <D4Input defaultValue={erro ? "" : "Maria Souza"} readOnly={ro} autoComplete="off" />
      </D4Field>
      <D4Field label="E-mail" optional error={e("E-mail inválido.")} disabled={off}>
        <D4Input type="email" defaultValue={erro ? "maria@" : "maria@exemplo.com"} readOnly={ro} />
      </D4Field>
      <D4Field label="Observações" optional error={e("Texto longo demais.")} disabled={off}>
        <D4Textarea defaultValue="Cliente indicado pelo parceiro." readOnly={ro} showCount maxLength={200} />
      </D4Field>
      <D4Field label="Valor" error={e("Informe um valor maior que zero.")} disabled={off}>
        <D4MoneyInput defaultValue={erro ? "" : "R$ 1.250,00"} readOnly={ro} />
      </D4Field>
      <D4Field label="Telefone" error={e("Telefone incompleto.")} disabled={off}>
        <D4PhoneInput defaultValue={erro ? "(11) 9999" : "(11) 98888-7766"} readOnly={ro} />
      </D4Field>
      <D4Switch checked={liga} onCheckedChange={setLiga} disabled={off || ro} label="Receber avisos" description="Enviamos um e-mail por dia." />
      <D4Checkbox disabled={off || ro} defaultChecked label="Aceito os termos" description={e("É preciso aceitar para continuar.")} />
      <D4OptionGroup legend="Canal preferido" columns={2} required error={e("Escolha um canal.")}>
        <D4OptionCard name={`canal-${estado}`} title="E-mail" description="Respostas em até 1 dia" icon={<IconMail aria-hidden />} defaultChecked={!erro} disabled={off || ro} />
        <D4OptionCard name={`canal-${estado}`} title="Telefone" description="Ligação rápida" icon={<IconPhone aria-hidden />} disabled={off || ro} />
      </D4OptionGroup>
      <D4Field label="Anexos" optional disabled={off}>
        <D4FileField
          files={arquivos}
          hint="PDF ou imagem, até 10 MB"
          multiple
          disabled={off || ro}
          onFiles={(fs) => setArquivos((a) => [...a, ...fs.map((f, i) => ({ id: `${Date.now()}-${i}`, name: f.name }))])}
          onRemove={(id) => setArquivos((a) => a.filter((x) => x.id !== id))}
        />
      </D4Field>
      <D4Section title="Mais opções" summary="2 itens" defaultOpen={estado === "normal"} headingLevel={3}>
        <p className="text-sm text-muted-foreground">Conteúdo recolhível de exemplo.</p>
      </D4Section>
    </div>
  )
}

export function SecCampos() {
  return (
    <Sec id="campos" title="Campos" hint="Todos os campos nos estados normal, com erro, desabilitado e só leitura (interruptor, caixa e cartão não têm “só leitura”: ficam como no normal).">
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2 2xl:grid-cols-4">
        {ESTADOS.map(([estado, nome]) => (
          <div key={estado} className="flex flex-col gap-2">
            <h3 className="text-[13px] font-semibold text-muted-foreground">{nome}</h3>
            <Campos estado={estado} />
          </div>
        ))}
      </div>
    </Sec>
  )
}
