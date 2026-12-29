"use client";

import { useState } from "react";
import { IconBell } from "@tabler/icons-react";

import { D4NavPop } from "@/components/crm/d4/d4-nav-pop";
import { NavNotificationsHead, NavNotificationsList, useD4Notifications } from "@/components/crm/nav-d4-panels";
import { NavRailD4Button } from "@/components/crm/nav-rail-d4-item";

/** Sino no rodapé da barra lateral e o painel de notificações. */
export function NavRailBellD4({ expanded }: { expanded: boolean }) {
  const state = useD4Notifications();
  const [open, setOpen] = useState(false);
  return (
    <>
      <NavRailD4Button
        title="Notificações"
        icon={IconBell}
        layout={expanded ? "row" : "icon"}
        alert={{ count: state.unread, pulse: false, noun: ["não lida", "não lidas"] }}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      />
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
