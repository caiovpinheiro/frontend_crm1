import type { ComponentType } from "react";

import { TabAoVivo } from "./tab-ao-vivo";
import type { DistTab, DistTabContext } from "./tabs";

/**
 * PONTO DE ENCAIXE das abas. Cada aba é um componente que recebe o contexto
 * do casco (`DistTabContext`). A aba só aparece na tela quando está aqui: para
 * entregar uma aba, crie o painel e registre-o abaixo (a ordem e o nome já
 * estão em `DIST_TAB_ORDER`).
 */
export const DIST_TAB_PANELS: Partial<Record<DistTab, ComponentType<{ ctx: DistTabContext }>>> = {
  aovivo: TabAoVivo,
  // departamentos: TabDepartamentos,
  // equipe: TabEquipe,
  // cobertura: TabCobertura,
  // historico: TabHistorico,
};
