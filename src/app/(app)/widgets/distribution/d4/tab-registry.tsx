import type { ComponentType } from "react";

import { TabAoVivo } from "./tab-ao-vivo";
import { TabCobertura } from "./tab-cobertura";
import { TabDepartamentos } from "./tab-departamentos";
import { TabHistorico } from "./tab-historico";
import { TabEquipe } from "./tab-equipe";
import type { DistTab, DistTabContext } from "./tabs";

/**
 * PONTO DE ENCAIXE da etapa 2. Cada aba é um componente que recebe o contexto
 * do casco (`DistTabContext`). A aba só aparece na tela quando está aqui:
 * para entregar Departamentos, Cobertura ou Histórico, crie o painel e
 * registre-o abaixo (a ordem e o nome já estão em `DIST_TAB_ORDER`).
 */
export const DIST_TAB_PANELS: Partial<Record<DistTab, ComponentType<{ ctx: DistTabContext }>>> = {
  aovivo: TabAoVivo,
  equipe: TabEquipe,
  departamentos: TabDepartamentos,
  cobertura: TabCobertura,
  historico: TabHistorico,
};
