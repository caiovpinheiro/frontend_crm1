import { redirect } from "next/navigation";

/** Motivos de perda ficam na etapa Perdido em Configurações → Funis e etapas (a nova interface já abre a janela deles). */
export default function LossReasonsPage() {
  redirect("/settings/pipeline?motivos=1");
}
