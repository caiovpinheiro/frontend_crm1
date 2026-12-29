/** Nome em português do papel de acesso (`User.role` / papel padrão). Só o rótulo: o valor enviado não muda. */
export const ACCESS_ROLE_LABEL: Record<string, string> = {
  ADMIN: "Administrador",
  MANAGER: "Gestor",
  MEMBER: "Operador",
  AGENT: "Operador",
  OWNER: "Proprietário",
};

/** Nome de um papel na tela: o que veio da API, como a pessoa escreveu; só o código cru (ADMIN, MEMBER…) vira nome. */
export function roleDisplayName(role: { name: string; systemPreset?: string | null }): string {
  return (role.systemPreset ? ACCESS_ROLE_LABEL[role.name] : undefined) ?? role.name;
}
