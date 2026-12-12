import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { NativeRootGate } from "@/components/layout/native-root-gate";
import { auth } from "@/lib/auth-public";
import { LANDING_FAQ } from "./landing-faq";
import { LandingClient } from "./landing-client";

const LANDING_TITLE = "Bwipo — CRM com WhatsApp oficial, IA e automações de vendas";
const LANDING_DESCRIPTION =
  "CRM omnichannel com integração oficial à WhatsApp Business Platform (Meta Tech Provider), agentes de IA, automações, campanhas, pipeline com distribuição de leads, telefonia, dashboards, API, webhooks e MCP.";

export const metadata: Metadata = {
  title: LANDING_TITLE,
  description: LANDING_DESCRIPTION,
  openGraph: {
    type: "website",
    locale: "pt_BR",
    siteName: "Bwipo",
    title: LANDING_TITLE,
    description: LANDING_DESCRIPTION,
  },
  twitter: {
    card: "summary",
    title: LANDING_TITLE,
    description: LANDING_DESCRIPTION,
  },
};

/** Dados estruturados (FAQPage) renderizados no servidor para buscadores. */
const FAQ_JSON_LD = JSON.stringify({
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: LANDING_FAQ.map((f) => ({
    "@type": "Question",
    name: f.q,
    acceptedAnswer: { "@type": "Answer", text: f.a },
  })),
}).replace(/</g, "\\u003c");

function LandingJsonLd() {
  return (
    <script
      type="application/ld+json"
      // eslint-disable-next-line react/no-danger
      dangerouslySetInnerHTML={{ __html: FAQ_JSON_LD }}
    />
  );
}

/**
 * Raiz pública. No frontend separado decidimos só com a session (JWT):
 *  - Não logado (web): landing com form de signup.
 *  - Não logado (APK): redireciona para /login (NativeRootGate).
 *  - `?cadastro=empresa`: força a landing mesmo no APK (link "cadastre sua empresa").
 *  - Logado com organizationId: vai pro dashboard.
 *  - Logado sem organizationId mas super-admin: painel /admin.
 */
export default async function RootPage({
  searchParams,
}: {
  searchParams?: Promise<{ cadastro?: string }>;
}) {
  const session = await auth();
  if (session?.user) {
    const u = session.user as {
      id: string;
      organizationId?: string | null;
      isSuperAdmin?: boolean;
    };
    if (u.isSuperAdmin && !u.organizationId) {
      redirect("/admin/organizations");
    }
    if (u.organizationId) {
      redirect("/dashboard");
    }
  }

  const sp = (await searchParams) ?? {};
  if (sp.cadastro === "empresa") {
    return (
      <>
        <LandingJsonLd />
        <LandingClient />
      </>
    );
  }

  return (
    <>
      <LandingJsonLd />
      <NativeRootGate />
    </>
  );
}
