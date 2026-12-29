/** Funis de teste: o primeiro tem etapa de ganho, que a produção também oferece. */
export const PIPELINES = [
  {
    id: "p1",
    name: "Vendas",
    isDefault: true,
    stages: [
      { id: "s1", name: "Novo", isWon: false, isLost: false },
      { id: "s2", name: "Ganho", isWon: true, isLost: false },
    ],
  },
  { id: "p2", name: "Pós-venda", isDefault: false, stages: [{ id: "s3", name: "Entrada", isWon: false, isLost: false }] },
];
