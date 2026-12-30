import AcceptInviteForm from "./accept-invite-form";
import { InviteProblem } from "./invite-problem";
import { apiServerFetch } from "@/lib/api-server";
import { isNetworkFailure } from "@/lib/network-failure";

type Props = {
  searchParams: Promise<{ token?: string }>;
};

type InviteValidation = {
  invite: { email: string; role: string; inviteeName?: string | null };
  organization: {
    name: string;
    slug?: string;
    primaryColor?: string | null;
    logoUrl?: string | null;
  };
};

/**
 * No frontend separado a validação do token de convite vira fetch contra
 * `/api/invites/validate?token=...` (rewrite pro backend). Mantemos a
 * mesma UX: validamos no SSR pra evitar piscar o form quando o token é
 * inválido.
 */
export default async function AcceptInvitePage({ searchParams }: Props) {
  const { token } = await searchParams;
  if (!token) {
    return (
      <InviteProblem
        title="Convite ausente"
        message="Peça ao admin da sua empresa para te enviar um novo link."
      />
    );
  }

  try {
    const res = await apiServerFetch(
      `/api/invites/validate?token=${encodeURIComponent(token)}`,
      { method: "GET" },
    );
    if (!res.ok) {
      let message = "Este convite não foi encontrado ou já expirou.";
      try {
        const body = (await res.json()) as { message?: string };
        if (typeof body.message === "string" && body.message.trim()) {
          message = body.message;
        }
      } catch {
        /* corpo não-JSON */
      }
      if (res.status === 401) {
        message =
          "Não foi possível validar o convite. Peça um novo link ao administrador.";
      }
      // 5xx é falha do servidor, não uma resposta sobre o convite.
      const failure = res.status >= 500 ? ("other" as const) : undefined;
      return <InviteProblem title="Convite inválido" message={message} failure={failure} />;
    }
    const data = (await res.json()) as InviteValidation;
    if (!data?.invite) {
      return (
        <InviteProblem
          title="Convite inválido"
          message="Este convite não foi encontrado ou já expirou."
        />
      );
    }
    return (
      <AcceptInviteForm
        token={token}
        invite={{
          email: data.invite.email,
          role: data.invite.role as "ADMIN" | "MANAGER" | "MEMBER",
          inviteeName: data.invite.inviteeName ?? null,
        }}
        organization={{
          name: data.organization.name,
          slug: data.organization.slug ?? null,
          primaryColor: data.organization.primaryColor ?? null,
          logoUrl: data.organization.logoUrl ?? null,
        }}
      />
    );
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Convite inválido.";
    return <InviteProblem title="Convite inválido" message={msg} failure={isNetworkFailure(e) ? "network" : "other"} />;
  }
}
