"use client"

import { useConfirm } from "@/components/ui/confirm-dialog"

import { Abre, Linha, Sec } from "./shared"

const espera = (ms: number) => new Promise((r) => setTimeout(r, ms))

export function SecConfirmacao() {
  const { confirm, dialog } = useConfirm()
  return (
    <Sec id="confirmacao" title="Confirmação" hint="Uma janela só por trás dos dois hooks de confirmar.">
      <Linha>
        <Abre
          nome="Simples"
          onClick={() =>
            void confirm({ title: "Arquivar conversa?", description: "Ela sai da caixa de entrada e pode ser reaberta depois.", confirmLabel: "Arquivar" })
          }
        />
        <Abre
          nome="Destrutiva com consequências"
          onClick={() =>
            void confirm({
              title: "Excluir o funil “Vendas 2025”?",
              description: "Esta ação não pode ser desfeita.",
              destructive: true,
              confirmLabel: "Excluir funil",
              consequences: ["Os 42 negócios do funil saem da lista.", "As automações ligadas a ele são pausadas.", "Os relatórios deixam de incluir esse funil."],
            })
          }
        />
        <Abre
          nome="Digitar para confirmar"
          onClick={() =>
            void confirm({
              title: "Excluir 128 contatos?",
              description: "Para continuar, digite o texto pedido.",
              destructive: true,
              typeToConfirm: "EXCLUIR",
              confirmLabel: "Excluir contatos",
              consequences: ["Os contatos e o histórico deles são apagados."],
            })
          }
        />
        <Abre
          nome="Com erro"
          depois="Excluir"
          onClick={() =>
            void confirm({
              title: "Excluir a etiqueta “Quente”?",
              description: "Ela sai de todos os negócios.",
              destructive: true,
              confirmLabel: "Excluir",
              pendingLabel: "Excluindo…",
              action: async () => {
                await espera(300)
                throw new Error("Não foi possível excluir agora. Tente de novo.")
              },
            })
          }
        />
      </Linha>
      {dialog}
    </Sec>
  )
}
