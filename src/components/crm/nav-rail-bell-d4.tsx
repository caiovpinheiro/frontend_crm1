"use client";

import { useState } from "react";
import { IconBell } from "@tabler/icons-react";

import { D4NavPop } from "@/components/crm/d4/d4-nav-pop";
import { NavNotificationsHead, NavNotificationsList, useD4Notifications } from "@/components/crm/nav-d4-panels";

/** Sino da barra lateral (protótipo `.rail-bell`) e o painel de notificações. */
export function NavRailBellD4({ expanded }: { expanded: boolean }) {
  const state = useD4Notifications();
  const [open, setOpen] = useState(false);
  const n = state.unread;
  return (
    <>
      <button
        type="button"
        className="d4-rail-bell"
        data-layout={expanded ? "row" : undefined}
        aria-label={n > 0 ? `Notificações, ${n} não ${n === 1 ? "lida" : "lidas"}` : "Notificações"}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <IconBell aria-hidden />
        {expanded ? <span className="d4-rail-label">Notificações</span> : null}
        {n > 0 ? (
          <span className="d4-count" aria-hidden="true">
            {n > 99 ? "99+" : n}
          </span>
        ) : null}
      </button>
      {open ? (
        <D4NavPop
          kind="notifications"
          title="Notificações"
          onClose={() => setOpen(false)}
          head={({ titleId, close }) => <NavNotificationsHead state={state} titleId={titleId} close={close} />}
        >
          <NavNotificationsList state={state} onClose={() => setOpen(false)} />
        </D4NavPop>
      ) : null}
    </>
  );
}
