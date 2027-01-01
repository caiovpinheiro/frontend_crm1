"use client";

import * as React from "react";

import { SettingsListFilterBar } from "@/components/crm/settings-filter-bar";
import { ExpedienteTab } from "@/features/legacy-v1/settings/schedules";

/** Horário de atendimento na nova interface: o expediente de cada atendente. */
export function HoursD4() {
  const [search, setSearch] = React.useState("");
  const [newOpen, setNewOpen] = React.useState(false);

  return (
    <div className="d4-s1-exp">
      <ExpedienteTab
        search={search}
        newExpedienteOpen={newOpen}
        onNewExpedienteOpenChange={setNewOpen}
        toolbar={
          <SettingsListFilterBar
            search={search}
            onSearch={setSearch}
            placeholder="Buscar agente…"
            ariaLabel="Buscar agente por nome ou e-mail"
            onClearAll={() => setSearch("")}
          />
        }
      />
    </div>
  );
}
