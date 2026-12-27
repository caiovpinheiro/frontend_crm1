/** Formatos do Faturamento (admin), os mesmos nas duas interfaces. */
export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 ** 2) return `${(n / 1024).toFixed(1)} KB`;
  if (n < 1024 ** 3) return `${(n / 1024 ** 2).toFixed(1)} MB`;
  return `${(n / 1024 ** 3).toFixed(2)} GB`;
}

export function formatNumber(n: number): string {
  return new Intl.NumberFormat("pt-BR").format(n);
}

export function formatUsage(meterKey: string, value: number): string {
  if (meterKey === "storage_bytes") return formatBytes(value);
  return formatNumber(value);
}

export function pct(used: number, limit: number | null): number | null {
  if (limit === null || limit === 0) return null;
  return Math.min(100, Math.round((used / limit) * 100));
}

/** Nova interface: armazenamento sempre em GB, no padrão brasileiro ("72 GB", "0,3 GB"). */
export function formatGbD4(n: number): string {
  const gb = n / 1024 ** 3;
  if (n > 0 && gb < 0.05) return "< 0,1 GB";
  return `${new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 }).format(gb)} GB`;
}

export function formatUsageD4(meterKey: string, value: number): string {
  if (meterKey === "storage_bytes") return formatGbD4(value);
  return formatNumber(value);
}

/** Nova interface: o texto mostra o percentual real (pode passar de 100%); só a barra para em 100%. */
export function pctD4(used: number, limit: number | null): number | null {
  if (limit === null || limit === 0) return null;
  return Math.round((used / limit) * 100);
}
