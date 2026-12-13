import { redirect } from "next/navigation";

import { auth } from "@/lib/auth-public";
import OnboardingWizard from "./wizard";

/**
 * Wizard de onboarding self-service.
 *
 * No frontend separado a página é SSR mas NÃO consulta o banco — só
 * valida session via JWT. Os dados iniciais da org são buscados pelo
 * próprio wizard (client-side) via `GET /api/organization` (rewrite
 * pro backend). Isso evita duplicar a lógica de DB e mantém o frontend
 * sem dependência de Prisma.
 */
export default async function OnboardingPage() {
  const session = await auth();
  if (!session?.user) redirect("/");

  const u = session.user as {
    id: string;
    organizationId?: string | null;
    isSuperAdmin?: boolean;
    role?: string;
  };

  if (!u.organizationId) {
    if (u.isSuperAdmin) redirect("/admin/organizations");
    redirect("/");
  }

  // As rotas /api/onboarding/* exigem ADMIN (Etapa 1, B2): quem não é
  // admin veria só erros 403 no wizard, então volta para o CRM.
  if (u.role !== "ADMIN" && !u.isSuperAdmin) redirect("/");

  return <OnboardingWizard initialOrganization={null} />;
}
