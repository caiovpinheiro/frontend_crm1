/** Nome em português do papel de acesso (`User.role` / papel padrão). Só o rótulo: o valor enviado não muda. */
export const ACCESS_ROLE_LABEL: Record<string, string> = {
  ADMIN: "Administrador",
  MANAGER: "Gerente",
  MEMBER: "Atendente",
  AGENT: "Atendente",
  OWNER: "Proprietário",
};

/** Nome de um papel na tela: os padrões em português, os personalizados como a pessoa escreveu. */
export function roleDisplayName(role: { name: string; systemPreset?: string | null }): string {
  return (role.systemPreset ? ACCESS_ROLE_LABEL[role.systemPreset] : undefined) ?? role.name;
}
