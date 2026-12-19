"use client";

import type { ReactNode } from "react";

import { useUiD4Active } from "@/hooks/use-ui-d4-active";

import DistributionClientPage from "../client-page";
import { DistributionD4 } from "./distribution-d4";

/** Interface atual ou D4, pela chave "Nova interface". */
export function DistributionEntry({ navRail }: { navRail?: ReactNode }) {
  const d4 = useUiD4Active();
  return d4 ? <DistributionD4 /> : <DistributionClientPage navRail={navRail} />;
}
