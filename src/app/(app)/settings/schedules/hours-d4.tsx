"use client";

import * as React from "react";
import {
  IconCalendarEvent,
  IconCalendarPlus,
  IconClock,
  IconCopy,
  IconMessage2,
  IconPlus,
  IconRefresh,
} from "@tabler/icons-react";

import { D4Tip } from "@/components/crm/d4/d4-tip";
import { SettingsListFilterBar } from "@/components/crm/settings-filter-bar";
import { D4Badge, D4Select, D4SettingsCard, D4State, D4Switch } from "@/components/crm/d4";
import { ExpedienteTab } from "@/features/legacy-v1/settings/schedules";

const PENDING_HOURS = "Dado pendente: o CRM ainda não guarda o horário de atendimento da empresa.";
const PENDING_HOLIDAYS = "Dado pendente: o CRM ainda não cadastra feriados nem datas especiais.";
const PENDING_AWAY = "Dado pendente: o CRM ainda não envia a mensagem fora do horário da empresa.";

const DAYS = ["Segunda-feira", "Terça-feira", "Quarta-feira", "Quinta-feira", "Sexta-feira", "Sábado", "Domingo"];
const AWAY_CHANNELS = ["WhatsApp", "Instagram", "Webchat", "E-mail"];

const noop = () => {};

/** Selo único de cada cartão do protótipo que o CRM ainda não sustenta. */
function Pending({ title }: { title: string }) {
  return (
    <span title={title}>
      <D4Badge tone="warning" className="d4-pend">Dado pendente</D4Badge>
    </span>
  );
}

/**
 * Horário de atendimento na nova interface (protótipo d4-s2.js `hoursHtml`):
 * semana, feriados e mensagem fora do horário. O CRM não guarda o horário da
 * empresa, então os campos do protótipo ficam visíveis, vazios e desligados,
 * com um selo "Dado pendente" por cartão. O expediente por atendente, que só o
 * CRM tem, vem depois.
 */
export function HoursD4() {
  const [search, setSearch] = React.useState("");
  const [newOpen, setNewOpen] = React.useState(false);

  return (
    <div className="d4-s1-stack">
      <D4SettingsCard
        icon={IconClock}
        title="Horário de atendimento"
        meta={
          <>
            <Pending title={PENDING_HOURS} /> Dias e horas em que a empresa atende
          </>
        }
        actions={
          <>
            <D4Tip>
              <button type="button" className="d4-btn d4-s1-hico" data-variant="icon" disabled aria-label="Atualizar Horário de atendimento" title={PENDING_HOURS}>
                <IconRefresh aria-hidden />
              </button>
            </D4Tip>
            <button type="button" className="d4-btn d4-s1-hbtn" disabled title={PENDING_HOURS}>
              <IconCopy aria-hidden />
              <span>Copiar segunda para os dias úteis</span>
            </button>
          </>
        }
      >
        <div className="d4-s1-tz" title={PENDING_HOURS}>
          <span className="d4-flabel">Fuso horário</span>
          <D4Select aria-label="Fuso horário" options={[]} value="" onValueChange={noop} placeholder={"\u00a0"} disabled />
        </div>
        <ul className="d4-s1-week" aria-label="Horário por dia da semana">
          {DAYS.map((day) => (
            <li key={day} className="d4-s1-day" title={PENDING_HOURS}>
              <div className="d4-s1-day-h">
                <D4Switch checked={false} onCheckedChange={noop} disabled aria-label={`${day}: dado pendente`} />
                <span className="d4-s1-day-name">{day}</span>
              </div>
              <div className="d4-s1-iv">
                <input type="time" className="d4-s1-time" disabled aria-label={`${day}, início do intervalo 1`} />
                <span>até</span>
                <input type="time" className="d4-s1-time" disabled aria-label={`${day}, fim do intervalo 1`} />
              </div>
              <button type="button" className="d4-btn d4-s1-ivadd" data-variant="ghost" disabled aria-label={`Adicionar intervalo em ${day}`}>
                <IconPlus aria-hidden />
                <span>Intervalo</span>
              </button>
            </li>
          ))}
        </ul>
      </D4SettingsCard>

      <D4SettingsCard
        icon={IconCalendarEvent}
        title="Feriados e datas especiais"
        meta={<Pending title={PENDING_HOLIDAYS} />}
        actions={
          <button type="button" className="d4-btn d4-s1-hbtn" disabled title={PENDING_HOLIDAYS}>
            <IconCalendarPlus aria-hidden />
            <span>Adicionar data</span>
          </button>
        }
      >
        <D4State
          icon={IconCalendarEvent}
          title="Nenhum feriado cadastrado"
          text="Nos feriados, o atendimento segue o horário normal do dia da semana."
          headingLevel={3}
        />
      </D4SettingsCard>

      <D4SettingsCard
        icon={IconMessage2}
        title="Mensagem fora do horário"
        meta={
          <>
            <Pending title={PENDING_AWAY} /> Resposta automática para quem escreve com a equipe fechada
          </>
        }
        actions={<D4Switch checked={false} onCheckedChange={noop} disabled aria-label="Enviar mensagem fora do horário" title={PENDING_AWAY} />}
      >
        <div className="d4-s1-away" title={PENDING_AWAY}>
          <div className="d4-s1-away-form d4-sform">
            <label className="d4-s1-field">
              <span className="d4-flabel">
                Mensagem <span className="d4-meta d4-num">0/600</span>
              </span>
              <textarea className="d4-s1-area" rows={4} maxLength={600} disabled value="" readOnly />
            </label>
            <fieldset className="d4-s1-fs" disabled>
              <legend className="d4-flabel">Enviar nestes canais</legend>
              <div className="d4-s1-checks">
                {AWAY_CHANNELS.map((channel) => (
                  <label key={channel} className="d4-s1-check">
                    <input type="checkbox" className="d4-check" disabled />
                    <span>{channel}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <label className="d4-s1-check">
              <input type="checkbox" className="d4-check" disabled />
              <span>
                <span className="d4-flabel">Enviar só uma vez por conversa</span>
                <span className="d4-meta">Evita repetir o aviso a cada mensagem do contato.</span>
              </span>
            </label>
          </div>
          <aside className="d4-s1-away-prev" aria-label="Prévia da mensagem">
            <p className="d4-flabel">Prévia</p>
            <div className="d4-s1-chat" />
          </aside>
        </div>
      </D4SettingsCard>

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
    </div>
  );
}
