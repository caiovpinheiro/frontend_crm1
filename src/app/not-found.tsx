"use client";

/**
 * 404 do app. Na interface clássica (ou sem sessão) é exatamente a página padrão do Next,
 * a mesma que aparecia antes deste arquivo existir. Com sessão e a preferência D4, mostra o
 * estado "não encontrada" da nova interface (peça D4State, como no protótipo).
 */
import Link from "next/link";
import { useSession } from "next-auth/react";
import NextNotFound from "next/dist/client/components/builtin/not-found";
import { IconArrowLeft, IconHome, IconMapPinOff } from "@tabler/icons-react";

import { D4State } from "@/components/crm/d4";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";

export default function NotFound() {
  const d4 = useUiD4Active();
  const { status } = useSession();
  if (!d4 || status !== "authenticated") return <NextNotFound />;
  return (
    <main className="v2-screen d4-k1-nf">
      <title>Página não encontrada · Bwipo</title>
      <div className="d4-scard d4-k1-nf-card">
        <p className="d4-k1-nf-code">Erro 404</p>
        <D4State
          icon={IconMapPinOff}
          headingLevel={1}
          title="Página não encontrada"
          text="O endereço pode estar errado ou a página foi removida."
          actions={
            <>
              <button type="button" className="d4-btn" data-variant="ghost" onClick={() => window.history.back()}>
                <IconArrowLeft aria-hidden />
                <span>Voltar</span>
              </button>
              <Link href="/dashboard" className="d4-btn d4-tk-new" data-d4-cta>
                <IconHome aria-hidden />
                <span>Ir para o início</span>
              </Link>
            </>
          }
        />
      </div>
    </main>
  );
}
