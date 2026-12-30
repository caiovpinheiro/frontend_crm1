"use client";

import type { ReactNode } from "react";
import Link from "next/link";

import { AuthHeadingD4, AuthScreenD4 } from "@/components/ui/auth-screen-d4";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";

/**
 * "Cadastro por convite": na nova interface, com o desenho da tela Entrar (de onde se
 * chega por "Criar conta"); na clássica, `children` (a tela de sempre). Só textos e links.
 */
export function RegisterInviteOnly({ children }: { children: ReactNode }) {
  const d4 = useUiD4Active();
  if (!d4) return children;
  return (
    <AuthScreenD4>
      <AuthHeadingD4
        title="Cadastro por convite"
        text="Para criar uma conta no CRM, seu administrador precisa enviar um convite. Se você já tem um, abra o link diretamente."
      />
      <Link
        href="/login"
        className="inline-flex min-h-11 items-center justify-center text-center text-sm font-semibold text-primary underline-offset-4 hover:underline"
      >
        Já tenho conta · fazer login
      </Link>
      <p className="text-center text-xs text-muted-foreground">
        É uma empresa interessada em contratar o CRM?
        <br />
        Fale com a equipe Bwipo em{" "}
        <a href="mailto:comercial@eduit.com.br" className="font-medium text-foreground underline-offset-4 hover:underline">
          comercial@eduit.com.br
        </a>
        .
      </p>
    </AuthScreenD4>
  );
}
