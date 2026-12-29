import { redirect } from "next/navigation";

/** A chave geral de IA saiu da API: cada agente tem a própria chave, em Agentes de IA. */
export default function AiSettingsPage() {
  redirect("/ai-agents-v2");
}
