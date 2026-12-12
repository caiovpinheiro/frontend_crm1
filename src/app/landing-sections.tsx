"use client";

import * as React from "react";
import { MotionConfig, motion } from "framer-motion";
import {
  IconApi as ApiIcon,
  IconArrowRight as ArrowRight,
  IconArrowsShuffle as Shuffle,
  IconBolt as Bolt,
  IconBrandInstagram as Instagram,
  IconBrandMessenger as Messenger,
  IconBrandMeta as Meta,
  IconBrandWhatsapp as WhatsApp,
  IconChartBar as ChartBar,
  IconCheck as Check,
  IconChecks as Checks,
  IconChevronDown as ChevronDown,
  IconClock as Clock,
  IconForms as Forms,
  IconHeadset as Headset,
  IconLayoutKanban as Kanban,
  IconMail as Mail,
  IconMicrophone as Microphone,
  IconPhoneCall as PhoneCall,
  IconPlugConnected as Plug,
  IconRobot as Robot,
  IconShieldCheck as ShieldCheck,
  IconSparkles as Sparkles,
  IconSpeakerphone as Speakerphone,
  IconUsersGroup as UsersGroup,
  IconWebhook as Webhook,
  IconWorldWww as Globe,
} from "@tabler/icons-react";

import { cn } from "@/lib/utils";

import { LANDING_FAQ } from "./landing-faq";

/**
 * Seções comerciais da landing pública (abaixo da primeira dobra).
 * Todo o conteúdo reflete funcionalidades existentes no produto; os
 * nomes e números dentro das "telas" são ilustrativos.
 */

type IconType = React.ComponentType<{ className?: string; style?: React.CSSProperties }>;

const SURFACE = "rgba(10, 18, 34, 0.88)";
const SURFACE_SOFT = "rgba(255, 255, 255, 0.04)";
const MUTED = "rgba(255, 255, 255, 0.72)";
const FAINT = "rgba(255, 255, 255, 0.5)";
const WA_GREEN = "#25D366";

export const SIGNUP_ANCHOR_ID = "cadastro";

export function LandingSections() {
  return (
    <div className="relative">
      <MetaSection />
      <OmnichannelSection />
      <AiAgentsSection />
      <AutomationSection />
      <CampaignsSection />
      <PipelineSection />
      <TeamSection />
      <DashboardSection />
      <IntegrationsSection />
      <FaqSection />
      <FinalCta />
    </div>
  );
}

/* ───────────────────────────── primitivas ───────────────────────────── */

/**
 * Entrada suave das seções. Sempre o MESMO elemento no servidor e no
 * cliente: ramificar pela preferência de movimento do sistema gerava HTML
 * diferente na hidratação (servidor com `opacity:0`, cliente sem estilo) e o
 * React não corrige atributo divergente — a seção ficava invisível para quem
 * usa "animações reduzidas". Com `reducedMotion="user"` o framer pula o
 * deslocamento e só ajusta a opacidade.
 */
function Reveal({
  children,
  className,
  delay = 0,
}: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
}) {
  return (
    <MotionConfig reducedMotion="user">
      <motion.div
        className={className}
        initial={{ opacity: 0, y: 18 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: "-80px" }}
        transition={{ duration: 0.45, delay, ease: [0.25, 0.46, 0.45, 0.94] }}
      >
        {children}
      </motion.div>
    </MotionConfig>
  );
}

function Section({
  id,
  children,
  className,
}: {
  id: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className={cn("relative mx-auto max-w-7xl scroll-mt-8 px-6 py-16 lg:px-8 2xl:max-w-[88rem] md:py-24", className)}
    >
      {children}
    </section>
  );
}

function Eyebrow({ icon: Icon, children }: { icon: IconType; children: React.ReactNode }) {
  return (
    <div className="mb-4 flex items-center gap-2">
      <Icon className="size-4 shrink-0 text-[var(--color-sky-muted)]" />
      <p className="text-sm font-semibold uppercase tracking-[0.18em] text-[var(--color-sky-muted)]">
        {children}
      </p>
    </div>
  );
}

function SectionHeading({
  id,
  eyebrow,
  icon,
  title,
  lead,
  center,
}: {
  id: string;
  eyebrow: string;
  icon: IconType;
  title: React.ReactNode;
  lead: React.ReactNode;
  center?: boolean;
}) {
  return (
    <div className={cn("max-w-2xl", center && "mx-auto text-center [&>div:first-child]:justify-center")}>
      <Eyebrow icon={icon}>{eyebrow}</Eyebrow>
      <h2
        id={`${id}-title`}
        className="font-heading text-3xl font-bold leading-[1.1] tracking-tight text-white md:text-4xl"
      >
        {title}
      </h2>
      <p className="mt-4 text-base leading-relaxed md:text-lg" style={{ color: MUTED }}>
        {lead}
      </p>
    </div>
  );
}

function Panel({
  children,
  className,
  ...rest
}: { children: React.ReactNode; className?: string } & React.AriaAttributes) {
  return (
    <div
      {...rest}
      className={cn("overflow-hidden rounded-xl border border-white/[0.06] shadow-2xl shadow-black/20", className)}
      style={{ backgroundColor: SURFACE }}
    >
      {children}
    </div>
  );
}

/** Barra de "janela" das simulações do CRM. */
function WindowBar({ title }: { title: string }) {
  return (
    <div className="flex items-center gap-2 border-b border-white/[0.06] px-4 py-2.5">
      <span className="size-2.5 rounded-full bg-white/15" />
      <span className="size-2.5 rounded-full bg-white/15" />
      <span className="size-2.5 rounded-full bg-white/15" />
      <span className="ml-2 truncate text-xs font-medium" style={{ color: FAINT }}>
        {title}
      </span>
    </div>
  );
}

function CheckList({ items }: { items: React.ReactNode[] }) {
  return (
    <ul className="mt-6 space-y-3">
      {items.map((item, i) => (
        <li key={i} className="flex gap-3 text-[15px] leading-relaxed" style={{ color: MUTED }}>
          <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-[#3B82F6]/20 text-[var(--color-sky-muted)]">
            <Check className="size-3.5" />
          </span>
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

function FeatureCard({
  icon: Icon,
  title,
  desc,
}: {
  icon: IconType;
  title: string;
  desc: string;
}) {
  return (
    <div
      className="h-full rounded-xl border border-white/[0.06] p-5 transition-colors hover:border-white/[0.14]"
      style={{ backgroundColor: SURFACE }}
    >
      <div
        className="flex size-9 items-center justify-center rounded-md text-white"
        style={{ backgroundColor: "rgba(255, 255, 255, 0.06)" }}
      >
        <Icon className="size-4" />
      </div>
      <h3 className="mt-4 text-[17px] font-semibold leading-snug text-white">{title}</h3>
      <p className="mt-1.5 text-[14px] leading-[1.5]" style={{ color: MUTED }}>
        {desc}
      </p>
    </div>
  );
}

function Chip({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border border-white/10 px-2 py-0.5 text-[11px] font-medium text-white/80",
        className,
      )}
    >
      {children}
    </span>
  );
}

function CtaLink({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <a
      href={`#${SIGNUP_ANCHOR_ID}`}
      className={cn(
        "group inline-flex items-center gap-2 rounded-lg bg-[#3B82F6] px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-[#3B82F6]/25 transition hover:bg-[#2563EB] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white",
        className,
      )}
    >
      {children}
      <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
    </a>
  );
}

/* ───────────────────── 1. Meta Tech Provider / WhatsApp ───────────────────── */

function MetaSection() {
  return (
    <Section id="whatsapp-oficial">
      <div className="grid items-center gap-12 lg:grid-cols-[1.05fr_1fr] lg:gap-16">
        <Reveal>
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.06] py-1.5 pl-1.5 pr-4">
            <span className="flex size-7 items-center justify-center rounded-full bg-[#0866FF]">
              <Meta className="size-4 text-white" />
            </span>
            <span className="text-sm font-semibold text-white">Meta Tech Provider</span>
          </div>
          <SectionHeading
            id="whatsapp-oficial"
            eyebrow="WhatsApp Business Platform"
            icon={WhatsApp}
            title="Integração oficial com o WhatsApp, sem gambiarra."
            lead="O Bwipo é Tech Provider da Meta e conecta sua empresa direto à API oficial do WhatsApp (Cloud API). Mais estabilidade, menos risco de bloqueio e acesso aos recursos que só a plataforma oficial oferece."
          />
          <CheckList
            items={[
              <>
                <strong className="text-white">Conexão em minutos</strong> pelo cadastro
                incorporado da Meta (Embedded Signup), sem precisar de intermediários.
              </>,
              <>
                <strong className="text-white">Templates aprovados</strong> criados e
                acompanhados dentro do próprio CRM.
              </>,
              <>
                <strong className="text-white">WhatsApp Flows</strong>: formulários nativos
                dentro da conversa, com respostas gravadas no lead.
              </>,
              <>
                <strong className="text-white">Ligações pelo WhatsApp</strong> direto do
                navegador, registradas no histórico do contato.
              </>,
            ]}
          />
          <CtaLink className="mt-8">Conectar meu WhatsApp</CtaLink>
        </Reveal>
        <Reveal delay={0.1}>
          <WhatsAppMock />
        </Reveal>
      </div>
    </Section>
  );
}

function WhatsAppMock() {
  return (
    <div className="relative mx-auto max-w-sm" aria-hidden="true">
      <div className="absolute -inset-6 rounded-3xl bg-[#25D366]/10 blur-3xl" />
      <Panel className="relative">
        <div className="flex items-center gap-3 border-b border-white/[0.06] px-4 py-3">
          <div className="flex size-9 items-center justify-center rounded-full bg-white/10 text-sm font-semibold">
            CS
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 text-sm font-semibold text-white">
              Clínica Sorriso
              <ShieldCheck className="size-4" style={{ color: WA_GREEN }} />
            </div>
            <div className="text-xs" style={{ color: FAINT }}>
              Conta comercial oficial
            </div>
          </div>
          <PhoneCall className="size-4" style={{ color: FAINT }} />
        </div>
        <div className="space-y-3 px-4 py-4 text-[13px] leading-snug">
          <Bubble side="in">Oi! Quero agendar uma avaliação 🙂</Bubble>
          <Bubble side="out">
            Claro, Ana! Escolha o melhor horário no formulário abaixo.
            <div className="mt-2 flex items-center justify-center gap-1.5 border-t border-white/10 pt-2 font-semibold text-[var(--color-sky-muted)]">
              <Forms className="size-4" /> Agendar avaliação
            </div>
          </Bubble>
          <div className="rounded-lg border border-white/10 bg-white/[0.04] p-3">
            <div className="mb-2 text-xs font-semibold text-white">Agendamento · WhatsApp Flow</div>
            <FakeField label="Unidade" value="Centro" />
            <FakeField label="Data" value="Terça, 14h30" />
            <div className="mt-2 rounded-md py-1.5 text-center text-xs font-semibold text-[#0b1a12]" style={{ backgroundColor: WA_GREEN }}>
              Confirmar
            </div>
          </div>
          <div className="flex items-center gap-2 rounded-md bg-[#3B82F6]/15 px-2.5 py-1.5 text-[11px] text-[var(--color-sky-muted)]">
            <Kanban className="size-3.5" /> Lead movido para “Agendado” automaticamente
          </div>
        </div>
      </Panel>
    </div>
  );
}

function Bubble({ side, children }: { side: "in" | "out"; children: React.ReactNode }) {
  return (
    <div className={cn("flex", side === "out" ? "justify-end" : "justify-start")}>
      <div
        className={cn(
          "max-w-[85%] rounded-xl px-3 py-2 text-white",
          side === "out" ? "rounded-br-sm" : "rounded-bl-sm",
        )}
        style={{ backgroundColor: side === "out" ? "rgba(37, 211, 102, 0.18)" : SURFACE_SOFT }}
      >
        {children}
        {side === "out" ? (
          <Checks className="ml-auto mt-0.5 block size-3.5 text-[var(--color-sky-muted)]" />
        ) : null}
      </div>
    </div>
  );
}

function FakeField({ label, value }: { label: string; value: string }) {
  return (
    <div className="mb-1.5 flex items-center justify-between rounded-md border border-white/10 px-2.5 py-1.5 text-xs">
      <span style={{ color: FAINT }}>{label}</span>
      <span className="font-medium text-white">{value}</span>
    </div>
  );
}

/* ───────────────────────────── 2. Omnichannel ───────────────────────────── */

const CHANNELS: { icon: IconType; label: string; color: string }[] = [
  { icon: WhatsApp, label: "WhatsApp", color: WA_GREEN },
  { icon: Instagram, label: "Instagram", color: "#E1306C" },
  { icon: Messenger, label: "Messenger", color: "#0084FF" },
  { icon: Mail, label: "E-mail", color: "#F59E0B" },
  { icon: Globe, label: "Webchat", color: "#7dd3fc" },
];

function OmnichannelSection() {
  return (
    <Section id="omnichannel">
      <div className="grid items-center gap-12 lg:grid-cols-[1fr_1.05fr] lg:gap-16">
        <Reveal className="order-2 lg:order-1" delay={0.1}>
          <InboxMock />
        </Reveal>
        <Reveal className="order-1 lg:order-2">
          <SectionHeading
            id="omnichannel"
            eyebrow="Atendimento omnichannel"
            icon={Headset}
            title="Todas as conversas em uma única inbox."
            lead="WhatsApp, Instagram, Messenger, e-mail e o chat do seu site chegam no mesmo lugar, já vinculados ao contato e ao negócio. Ninguém responde duas vezes, ninguém fica sem resposta."
          />
          <div className="mt-6 flex flex-wrap gap-2">
            {CHANNELS.map((c) => (
              <span
                key={c.label}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-sm text-white"
              >
                <c.icon className="size-4" style={{ color: c.color }} />
                {c.label}
              </span>
            ))}
          </div>
          <CheckList
            items={[
              "Filas por departamento, transferência entre atendentes e notas internas.",
              "Respostas rápidas, mensagens agendadas e tabulação no encerramento.",
              "Transcrição de áudios e pesquisa de satisfação ao final do atendimento.",
            ]}
          />
        </Reveal>
      </div>
    </Section>
  );
}

const INBOX_ROWS: {
  name: string;
  msg: string;
  time: string;
  channel: number;
  tag: string;
  unread?: number;
  active?: boolean;
}[] = [
  { name: "Ana Ribeiro", msg: "Pode me mandar a proposta?", time: "agora", channel: 0, tag: "Comercial", unread: 2, active: true },
  { name: "Lucas Prado", msg: "Vi o anúncio no Instagram 👀", time: "2 min", channel: 1, tag: "Novo lead", unread: 1 },
  { name: "Grupo Atlas", msg: "Segue o contrato assinado.", time: "8 min", channel: 3, tag: "Financeiro" },
  { name: "Visitante do site", msg: "Vocês atendem em Curitiba?", time: "12 min", channel: 4, tag: "Webchat" },
  { name: "Carla Mendes", msg: "Obrigada pelo atendimento!", time: "20 min", channel: 2, tag: "Suporte" },
];

function InboxMock() {
  return (
    <Panel aria-hidden="true">
      <WindowBar title="Inbox · Todas as conversas" />
      <div className="flex gap-2 border-b border-white/[0.06] px-4 py-2.5 text-xs">
        {["Minhas", "Fila", "Todas"].map((t, i) => (
          <span
            key={t}
            className={cn(
              "rounded-md px-2.5 py-1 font-medium",
              i === 0 ? "bg-[#3B82F6] text-white" : "text-white/60",
            )}
          >
            {t}
          </span>
        ))}
      </div>
      <ul>
        {INBOX_ROWS.map((r) => {
          const ch = CHANNELS[r.channel];
          return (
            <li
              key={r.name}
              className={cn(
                "flex items-center gap-3 border-b border-white/[0.06] px-4 py-3 last:border-b-0",
                r.active && "bg-white/[0.04]",
              )}
            >
              <div className="relative">
                <div className="flex size-9 items-center justify-center rounded-full bg-white/10 text-xs font-semibold text-white">
                  {r.name
                    .split(" ")
                    .map((p) => p[0])
                    .join("")
                    .slice(0, 2)}
                </div>
                <span className="absolute -bottom-0.5 -right-0.5 flex size-4 items-center justify-center rounded-full bg-[#0a1222]">
                  <ch.icon className="size-3" style={{ color: ch.color }} />
                </span>
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-sm font-semibold text-white">{r.name}</span>
                  <span className="shrink-0 text-[11px]" style={{ color: FAINT }}>
                    {r.time}
                  </span>
                </div>
                <div className="mt-0.5 flex items-center justify-between gap-2">
                  <span className="truncate text-xs" style={{ color: MUTED }}>
                    {r.msg}
                  </span>
                  {r.unread ? (
                    <span className="flex size-4 shrink-0 items-center justify-center rounded-full bg-[#3B82F6] text-[10px] font-bold text-white">
                      {r.unread}
                    </span>
                  ) : null}
                </div>
              </div>
              <Chip className="hidden sm:inline-flex">{r.tag}</Chip>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}

/* ───────────────────────────── 3. Agentes de IA ───────────────────────────── */

function AiAgentsSection() {
  return (
    <Section id="agentes-ia">
      <div className="grid items-center gap-12 lg:grid-cols-[1.05fr_1fr] lg:gap-16">
        <Reveal>
          <SectionHeading
            id="agentes-ia"
            eyebrow="Agentes de inteligência artificial"
            icon={Robot}
            title="IA que atende, qualifica e sabe a hora de chamar um humano."
            lead="Crie agentes com o tom de voz da sua empresa, conectados aos dados do CRM. Eles respondem 24 horas, registram o que aprenderam no lead e transferem para o time quando a conversa pede."
          />
          <div className="mt-8 grid gap-3 sm:grid-cols-2">
            <MiniFeature icon={Sparkles} title="Automático ou sugestão" desc="Responde sozinho ou sugere a resposta para o atendente aprovar." />
            <MiniFeature icon={ShieldCheck} title="Permissão por campo" desc="Você define o que a IA pode ler, citar ou atualizar no cadastro." />
            <MiniFeature icon={Microphone} title="Entende áudios" desc="Transcreve mensagens de voz e responde no contexto da conversa." />
            <MiniFeature icon={Shuffle} title="Transferência inteligente" desc="Detecta insatisfação e passa o atendimento para a equipe certa." />
          </div>
        </Reveal>
        <Reveal delay={0.1}>
          <AiMock />
        </Reveal>
      </div>
    </Section>
  );
}

function MiniFeature({ icon: Icon, title, desc }: { icon: IconType; title: string; desc: string }) {
  return (
    <div className="flex gap-3 rounded-xl border border-white/[0.06] p-3.5" style={{ backgroundColor: SURFACE }}>
      <div
        className="flex size-8 shrink-0 items-center justify-center rounded-md text-white"
        style={{ backgroundColor: "rgba(255, 255, 255, 0.06)" }}
      >
        <Icon className="size-4" />
      </div>
      <div className="min-w-0">
        <h3 className="text-[15px] font-semibold leading-snug text-white">{title}</h3>
        <p className="mt-0.5 text-[13px] leading-[1.45]" style={{ color: MUTED }}>
          {desc}
        </p>
      </div>
    </div>
  );
}

function AiMock() {
  return (
    <Panel aria-hidden="true">
      <WindowBar title="Conversa · Agente de IA “Bia”" />
      <div className="space-y-3 px-4 py-4 text-[13px] leading-snug">
        <Bubble side="in">Vocês têm plano para 10 usuários? Quanto fica?</Bubble>
        <AiBubble>
          Temos sim! Para te passar a melhor condição, qual o nome da sua empresa e
          quantas pessoas atendem clientes hoje?
        </AiBubble>
        <Bubble side="in">Construtora Horizonte, somos 8 no comercial.</Bubble>
        <div className="rounded-lg border border-white/10 bg-white/[0.04] p-3 text-xs">
          <div className="mb-2 flex items-center gap-1.5 font-semibold text-white">
            <Sparkles className="size-3.5 text-[var(--color-sky-muted)]" /> Campos atualizados pela IA
          </div>
          <FakeField label="Empresa" value="Construtora Horizonte" />
          <FakeField label="Tamanho do time" value="8 pessoas" />
        </div>
        <div className="flex items-center gap-2 rounded-md bg-[#3B82F6]/15 px-2.5 py-1.5 text-[11px] text-[var(--color-sky-muted)]">
          <Shuffle className="size-3.5" /> Lead qualificado · transferido para Comercial
        </div>
      </div>
    </Panel>
  );
}

function AiBubble({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex justify-end">
      <div className="max-w-[85%] rounded-xl rounded-br-sm bg-[#3B82F6]/25 px-3 py-2 text-white">
        <div className="mb-1 flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--color-sky-muted)]">
          <Robot className="size-3" /> IA
        </div>
        {children}
      </div>
    </div>
  );
}

/* ───────────────────────────── 4. Automações ───────────────────────────── */

function AutomationSection() {
  return (
    <Section id="automacoes">
      <div className="grid items-center gap-12 lg:grid-cols-[1fr_1.05fr] lg:gap-16">
        <Reveal className="order-2 lg:order-1" delay={0.1}>
          <FlowMock />
        </Reveal>
        <Reveal className="order-1 lg:order-2">
          <SectionHeading
            id="automacoes"
            eyebrow="Automações e fluxos comerciais"
            icon={Bolt}
            title="Seu processo comercial rodando sozinho."
            lead="Monte fluxos visuais que reagem ao que acontece no CRM: uma mensagem recebida, uma etapa alterada, uma tag adicionada, um negócio ganho. O follow-up deixa de depender da memória de alguém."
          />
          <div className="mt-8 grid grid-cols-2 gap-3">
            <Stat value="20+" label="gatilhos de eventos do CRM, canais e ligações" />
            <Stat value="40+" label="ações: mensagens, etapas, tarefas, webhooks e IA" />
          </div>
          <CheckList
            items={[
              "Condições, esperas, perguntas ao lead e horário comercial no mesmo fluxo.",
              "Envie templates, listas, mídias e WhatsApp Flows em cada passo.",
            ]}
          />
        </Reveal>
      </div>
    </Section>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className="rounded-xl border border-white/[0.06] p-4" style={{ backgroundColor: SURFACE }}>
      <div className="font-heading text-3xl font-bold text-white">{value}</div>
      <div className="mt-1 text-[13px] leading-snug" style={{ color: MUTED }}>
        {label}
      </div>
    </div>
  );
}

const FLOW_STEPS: { icon: IconType; kind: string; label: string; tone: string }[] = [
  { icon: Bolt, kind: "Gatilho", label: "Mensagem recebida no WhatsApp", tone: "#F59E0B" },
  { icon: Clock, kind: "Condição", label: "Dentro do horário comercial?", tone: "#A78BFA" },
  { icon: Robot, kind: "Ação", label: "Agente de IA qualifica o lead", tone: "#3B82F6" },
  { icon: Shuffle, kind: "Ação", label: "Distribuir para o próximo vendedor", tone: "#3B82F6" },
  { icon: Kanban, kind: "Ação", label: "Mover para “Qualificado”", tone: WA_GREEN },
];

function FlowMock() {
  return (
    <Panel aria-hidden="true">
      <WindowBar title="Automação · Entrada de leads" />
      <div
        className="px-6 py-6"
        style={{
          backgroundImage: "radial-gradient(rgba(255,255,255,0.08) 1px, transparent 1px)",
          backgroundSize: "18px 18px",
        }}
      >
        <ol className="mx-auto max-w-xs">
          {FLOW_STEPS.map((s, i) => (
            <li key={s.label} className="relative">
              <div className="flex items-center gap-3 rounded-lg border border-white/10 bg-[#0a1222] px-3 py-2.5">
                <span
                  className="flex size-8 shrink-0 items-center justify-center rounded-md"
                  style={{ backgroundColor: `${s.tone}26`, color: s.tone }}
                >
                  <s.icon className="size-4" />
                </span>
                <div className="min-w-0">
                  <div className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: s.tone }}>
                    {s.kind}
                  </div>
                  <div className="truncate text-[13px] font-medium text-white">{s.label}</div>
                </div>
              </div>
              {i < FLOW_STEPS.length - 1 ? (
                <div className="mx-auto h-5 w-px bg-white/20" />
              ) : null}
            </li>
          ))}
        </ol>
      </div>
    </Panel>
  );
}

/* ─────────────────────── 5. Campanhas e WhatsApp Flows ─────────────────────── */

function CampaignsSection() {
  return (
    <Section id="campanhas">
      <div className="grid items-center gap-12 lg:grid-cols-[1.05fr_1fr] lg:gap-16">
        <Reveal>
          <SectionHeading
            id="campanhas"
            eyebrow="Campanhas e WhatsApp Flows"
            icon={Speakerphone}
            title="Campanhas em massa com resultado medido mensagem a mensagem."
            lead="Segmente sua base por etapa, tag ou campo, dispare templates aprovados e acompanhe envio, entrega, leitura e respostas em tempo real. Quem responde já cai na inbox do time."
          />
          <div className="mt-8 grid gap-3 sm:grid-cols-3">
            <MiniCard icon={UsersGroup} title="Segmentos" desc="Públicos salvos e reutilizáveis." />
            <MiniCard icon={Forms} title="WhatsApp Flows" desc="Formulários nativos que viram dados no lead." />
            <MiniCard icon={Bolt} title="Via automação" desc="Dispare um fluxo completo para cada contato." />
          </div>
        </Reveal>
        <Reveal delay={0.1}>
          <CampaignMock />
        </Reveal>
      </div>
    </Section>
  );
}

function MiniCard({ icon: Icon, title, desc }: { icon: IconType; title: string; desc: string }) {
  return (
    <div className="rounded-xl border border-white/[0.06] p-4" style={{ backgroundColor: SURFACE }}>
      <Icon className="size-5 text-[var(--color-sky-muted)]" />
      <h3 className="mt-3 text-[15px] font-semibold text-white">{title}</h3>
      <p className="mt-1 text-[13px] leading-snug" style={{ color: MUTED }}>
        {desc}
      </p>
    </div>
  );
}

const CAMPAIGN_BARS = [
  { label: "Enviadas", value: 100, display: "4.820" },
  { label: "Entregues", value: 97, display: "4.676" },
  { label: "Lidas", value: 78, display: "3.760" },
  { label: "Responderam", value: 24, display: "1.157" },
];

function CampaignMock() {
  return (
    <Panel aria-hidden="true">
      <WindowBar title="Campanhas · Reativação de clientes" />
      <div className="px-5 py-5">
        <div className="flex flex-wrap items-center gap-2">
          <Chip className="border-[#25D366]/40 text-[#25D366]">
            <WhatsApp className="size-3" /> Template aprovado
          </Chip>
          <Chip>Segmento: Clientes inativos 90d</Chip>
        </div>
        <div className="mt-5 space-y-3.5">
          {CAMPAIGN_BARS.map((b) => (
            <div key={b.label}>
              <div className="mb-1 flex items-center justify-between text-xs">
                <span style={{ color: MUTED }}>{b.label}</span>
                <span className="font-semibold tabular-nums text-white">{b.display}</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-white/[0.06]">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#3B82F6] to-[#7dd3fc]"
                  style={{ width: `${b.value}%` }}
                />
              </div>
            </div>
          ))}
        </div>
        <p className="mt-5 text-[11px]" style={{ color: FAINT }}>
          Dados ilustrativos.
        </p>
      </div>
    </Panel>
  );
}

/* ─────────────────── 6. Pipeline e distribuição de leads ─────────────────── */

const KANBAN = [
  { stage: "Novo", total: "R$ 48 mil", cards: [{ n: "Ana Ribeiro", v: "R$ 12.000", o: "AR" }, { n: "Lucas Prado", v: "R$ 8.500", o: "MS" }] },
  { stage: "Proposta", total: "R$ 63 mil", cards: [{ n: "Grupo Atlas", v: "R$ 35.000", o: "JP" }] },
  { stage: "Fechamento", total: "R$ 27 mil", cards: [{ n: "Horizonte", v: "R$ 27.000", o: "AR" }] },
];

function PipelineSection() {
  return (
    <Section id="pipeline">
      <Reveal>
        <SectionHeading
          id="pipeline"
          center
          eyebrow="Pipeline e distribuição automática"
          icon={Kanban}
          title="Do primeiro contato ao fechamento, sem lead esquecido."
          lead="Funis personalizados por produto ou unidade, com etapas, campos e motivos de perda sob medida. Cada novo lead é distribuído automaticamente para quem está disponível."
        />
      </Reveal>
      <div className="mt-12 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <Reveal delay={0.05}>
          <Panel aria-hidden="true" className="h-full">
            <WindowBar title="Pipeline · Vendas" />
            <div className="grid grid-cols-3 gap-3 p-4">
              {KANBAN.map((col) => (
                <div key={col.stage} className="min-w-0 rounded-lg bg-white/[0.03] p-2.5">
                  <div className="mb-2.5 flex items-center justify-between gap-1">
                    <span className="truncate text-xs font-semibold text-white">{col.stage}</span>
                    <span className="hidden truncate text-[10px] sm:inline" style={{ color: FAINT }}>
                      {col.total}
                    </span>
                  </div>
                  <div className="space-y-2">
                    {col.cards.map((c) => (
                      <div key={c.n} className="rounded-md border border-white/10 bg-[#0a1222] p-2.5">
                        <div className="truncate text-[12px] font-semibold text-white">{c.n}</div>
                        <div className="mt-1 flex items-center justify-between gap-1">
                          <span className="truncate text-[11px] tabular-nums" style={{ color: MUTED }}>
                            {c.v}
                          </span>
                          <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-[#3B82F6]/30 text-[9px] font-bold text-white">
                            {c.o}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </Panel>
        </Reveal>
        <Reveal delay={0.12}>
          <Panel aria-hidden="true" className="h-full">
            <WindowBar title="Distribuição de leads" />
            <div className="space-y-2.5 p-4">
              {[
                { n: "Marina Souza", s: "Online", c: WA_GREEN, next: true },
                { n: "João Pereira", s: "Online", c: WA_GREEN },
                { n: "Rafael Lima", s: "Em pausa", c: "#F59E0B" },
                { n: "Paula Nunes", s: "Fora do expediente", c: "rgba(255,255,255,0.35)" },
              ].map((p) => (
                <div
                  key={p.n}
                  className={cn(
                    "flex items-center gap-3 rounded-lg border px-3 py-2",
                    p.next ? "border-[#3B82F6]/60 bg-[#3B82F6]/10" : "border-white/[0.06]",
                  )}
                >
                  <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: p.c }} />
                  <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-white">{p.n}</span>
                  <span className="shrink-0 text-[11px]" style={{ color: p.next ? "var(--color-sky-muted)" : FAINT }}>
                    {p.next ? "Próximo da vez" : p.s}
                  </span>
                </div>
              ))}
            </div>
          </Panel>
        </Reveal>
      </div>
      <Reveal delay={0.1} className="mt-6 grid gap-4 sm:grid-cols-3">
        <FeatureCard icon={Shuffle} title="Rodízio ou regras" desc="Round-robin entre o time ou regras por origem, produto e departamento." />
        <FeatureCard icon={Clock} title="Respeita disponibilidade" desc="Considera status online, pausas e horário de expediente de cada pessoa." />
        <FeatureCard icon={Kanban} title="Funis sob medida" desc="Vários pipelines, campos personalizados, tags e motivos de perda." />
      </Reveal>
    </Section>
  );
}

/* ─────────────────────── 7. Equipes e telefonia ─────────────────────── */

function TeamSection() {
  return (
    <Section id="equipes-telefonia">
      <div className="grid items-center gap-12 lg:grid-cols-[1fr_1.05fr] lg:gap-16">
        <Reveal className="order-2 lg:order-1" delay={0.1}>
          <CallMock />
        </Reveal>
        <Reveal className="order-1 lg:order-2">
          <SectionHeading
            id="equipes-telefonia"
            eyebrow="Gestão de equipes e telefonia"
            icon={UsersGroup}
            title="Seu time organizado e ligando direto do CRM."
            lead="Defina quem vê o quê com papéis e permissões, organize departamentos e unidades e acompanhe a produtividade. Ligue com um clique, pelo softphone ou pelo WhatsApp, sem sair do lead."
          />
          <CheckList
            items={[
              "Papéis de administrador, gestor e atendente, com permissões por funil e campo.",
              "Departamentos, unidades e horários de atendimento por equipe.",
              "Softphone integrado e ligações pelo WhatsApp com gravação no histórico.",
              "Chat interno para o time combinar o atendimento sem sair da plataforma.",
            ]}
          />
        </Reveal>
      </div>
    </Section>
  );
}

function CallMock() {
  return (
    <div className="relative mx-auto max-w-sm" aria-hidden="true">
      <Panel>
        <div className="px-6 pb-6 pt-7 text-center">
          <div className="mx-auto flex size-16 items-center justify-center rounded-full bg-[#3B82F6]/25 text-xl font-semibold text-white ring-8 ring-[#3B82F6]/10">
            GA
          </div>
          <div className="mt-4 text-base font-semibold text-white">Grupo Atlas</div>
          <div className="mt-0.5 text-xs" style={{ color: FAINT }}>
            Negócio: Plano anual · Proposta
          </div>
          <div className="mt-4 inline-flex items-center gap-2 rounded-full bg-white/[0.06] px-3 py-1 text-sm font-semibold tabular-nums text-white">
            <span className="size-2 animate-pulse rounded-full bg-[#ef4444]" /> Gravando · 03:42
          </div>
          <div className="mt-6 flex items-center justify-center gap-4">
            <span className="flex size-11 items-center justify-center rounded-full bg-white/[0.08] text-white">
              <Microphone className="size-5" />
            </span>
            <span className="flex size-12 items-center justify-center rounded-full bg-[#ef4444] text-white">
              <PhoneCall className="size-5" />
            </span>
            <span className="flex size-11 items-center justify-center rounded-full bg-white/[0.08] text-white">
              <Shuffle className="size-5" />
            </span>
          </div>
        </div>
        <div className="border-t border-white/[0.06] px-5 py-3 text-xs" style={{ color: MUTED }}>
          <div className="flex items-center justify-between">
            <span>Ligação registrada no lead</span>
            <Check className="size-4 text-[#25D366]" />
          </div>
        </div>
      </Panel>
    </div>
  );
}

/* ─────────────────────────── 8. Dashboards ─────────────────────────── */

const DASH_KPIS = [
  { label: "Negócios ganhos", value: "128", delta: "+18%" },
  { label: "Taxa de conversão", value: "23,4%", delta: "+2,1 p.p." },
  { label: "Ticket médio", value: "R$ 6,9 mil", delta: "+6%" },
  { label: "Tempo de 1ª resposta", value: "2m 40s", delta: "−35%" },
];

const FUNNEL = [
  { l: "Novo", v: 100 },
  { l: "Qualificado", v: 64 },
  { l: "Proposta", v: 41 },
  { l: "Fechamento", v: 26 },
];

const RANKING = [
  { n: "Marina Souza", v: 92 },
  { n: "João Pereira", v: 78 },
  { n: "Rafael Lima", v: 61 },
];

function DashboardSection() {
  return (
    <Section id="dashboards">
      <Reveal>
        <SectionHeading
          id="dashboards"
          center
          eyebrow="Dashboards e indicadores"
          icon={ChartBar}
          title="Decisões com base em números, não em achismo."
          lead="Funil por etapa, evolução diária, origem dos negócios, ranking de consultores, desempenho por tag, motivos de perda e leads parados. Cada pessoa monta o painel com os blocos que importam."
        />
      </Reveal>
      <Reveal delay={0.08} className="mt-12">
        <Panel aria-hidden="true">
          <WindowBar title="Dashboard · Últimos 30 dias" />
          <div className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
            {DASH_KPIS.map((k) => (
              <div key={k.label} className="rounded-lg border border-white/[0.06] bg-white/[0.03] p-3.5">
                <div className="text-xs" style={{ color: MUTED }}>
                  {k.label}
                </div>
                <div className="mt-1.5 flex items-baseline gap-2">
                  <span className="font-heading text-2xl font-bold tabular-nums text-white">{k.value}</span>
                  <span className="text-[11px] font-semibold text-[#25D366]">{k.delta}</span>
                </div>
              </div>
            ))}
          </div>
          <div className="grid gap-3 px-4 pb-4 md:grid-cols-[1.3fr_1fr]">
            <div className="rounded-lg border border-white/[0.06] bg-white/[0.03] p-4">
              <div className="mb-3 text-xs font-semibold text-white">Funil por etapa</div>
              <div className="space-y-2">
                {FUNNEL.map((f) => (
                  <div key={f.l} className="flex items-center gap-3">
                    <span className="w-24 shrink-0 truncate text-xs" style={{ color: MUTED }}>
                      {f.l}
                    </span>
                    <div className="h-6 flex-1 overflow-hidden rounded bg-white/[0.04]">
                      <div className="h-full rounded bg-[#3B82F6]/70" style={{ width: `${f.v}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="rounded-lg border border-white/[0.06] bg-white/[0.03] p-4">
              <div className="mb-3 text-xs font-semibold text-white">Ranking de consultores</div>
              <ol className="space-y-2.5">
                {RANKING.map((r, i) => (
                  <li key={r.n} className="flex items-center gap-3 text-xs">
                    <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-white/10 font-bold text-white">
                      {i + 1}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-white">{r.n}</span>
                    <div className="h-1.5 w-16 overflow-hidden rounded-full bg-white/[0.06]">
                      <div className="h-full rounded-full bg-[#7dd3fc]" style={{ width: `${r.v}%` }} />
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </div>
          <p className="px-4 pb-3 text-[11px]" style={{ color: FAINT }}>
            Dados ilustrativos.
          </p>
        </Panel>
      </Reveal>
    </Section>
  );
}

/* ─────────────────── 9. Integrações, API, Webhooks e MCP ─────────────────── */

function IntegrationsSection() {
  return (
    <Section id="integracoes">
      <div className="grid items-start gap-12 lg:grid-cols-[1fr_1.05fr] lg:gap-16">
        <Reveal>
          <SectionHeading
            id="integracoes"
            eyebrow="Integrações, API, Webhooks e MCP"
            icon={Plug}
            title="Conecte o Bwipo ao resto da sua operação."
            lead="O CRM conversa com seus sistemas, ferramentas de automação e assistentes de IA, sempre respeitando as permissões de cada usuário."
          />
          <div className="mt-8 grid gap-3">
            <MiniFeature icon={ApiIcon} title="API REST com tokens" desc="Crie e revogue tokens de acesso para integrar ERPs, sites e ferramentas como o n8n." />
            <MiniFeature icon={Webhook} title="Webhooks assinados" desc="Receba eventos como lead criado, etapa alterada, negócio ganho e mensagem recebida." />
            <MiniFeature icon={Sparkles} title="Servidor MCP" desc="Consulte leads, conversas, campanhas e métricas pelo seu assistente de IA, em modo somente leitura." />
          </div>
        </Reveal>
        <Reveal delay={0.1}>
          <Panel aria-hidden="true">
            <WindowBar title="POST https://sua-api.com/webhooks/bwipo" />
            <pre className="overflow-x-auto px-5 py-4 font-mono text-[12px] leading-relaxed text-white/85">
              <code>
                <span className="text-white/45">{"// evento enviado pelo Bwipo"}</span>
                {"\n{\n  "}
                <Key>event</Key>: <Str>&quot;deal_won&quot;</Str>,{"\n  "}
                <Key>occurredAt</Key>: <Str>&quot;2026-12-12T14:32:08Z&quot;</Str>,{"\n  "}
                <Key>contactId</Key>: <Str>&quot;ct_9f2a…&quot;</Str>,{"\n  "}
                <Key>dealId</Key>: <Str>&quot;dl_51c8…&quot;</Str>,{"\n  "}
                <Key>data</Key>: {"{ … }"}
                {"\n}"}
              </code>
            </pre>
            <div className="border-t border-white/[0.06] px-5 py-4">
              <div className="mb-2.5 text-xs font-semibold text-white">Ferramentas MCP disponíveis</div>
              <div className="flex flex-wrap gap-1.5">
                {["list_leads", "get_lead", "list_conversations", "get_sales_metrics", "get_team_performance", "get_campaign_results"].map(
                  (t) => (
                    <span key={t} className="rounded-md bg-white/[0.06] px-2 py-1 font-mono text-[11px] text-[var(--color-sky-muted)]">
                      {t}
                    </span>
                  ),
                )}
              </div>
            </div>
          </Panel>
        </Reveal>
      </div>
    </Section>
  );
}

function Key({ children }: { children: React.ReactNode }) {
  return <span className="text-[var(--color-sky-muted)]">&quot;{children}&quot;</span>;
}

function Str({ children }: { children: React.ReactNode }) {
  return <span className="text-[#86efac]">{children}</span>;
}

/* ─────────────────────────────── 10. FAQ ─────────────────────────────── */

function FaqSection() {
  return (
    <Section id="perguntas-frequentes">
      <Reveal>
        <SectionHeading
          id="perguntas-frequentes"
          center
          eyebrow="Perguntas frequentes"
          icon={Sparkles}
          title="Ficou alguma dúvida?"
          lead="As respostas para o que mais perguntam antes de começar."
        />
      </Reveal>
      <Reveal delay={0.08} className="mx-auto mt-10 max-w-3xl">
        <div className="overflow-hidden rounded-xl border border-white/[0.06]" style={{ backgroundColor: SURFACE }}>
          {LANDING_FAQ.map((f) => (
            <details key={f.q} className="group border-b border-white/[0.06] last:border-b-0">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 text-left text-[16px] font-semibold text-white transition-colors hover:bg-white/[0.03] [&::-webkit-details-marker]:hidden">
                {f.q}
                <ChevronDown className="size-5 shrink-0 text-white/60 transition-transform group-open:rotate-180" />
              </summary>
              <p className="px-5 pb-5 text-[15px] leading-relaxed" style={{ color: MUTED }}>
                {f.a}
              </p>
            </details>
          ))}
        </div>
      </Reveal>
    </Section>
  );
}

/* ─────────────────────────────── 11. CTA ─────────────────────────────── */

function FinalCta() {
  return (
    <section aria-labelledby="cta-final-title" className="relative mx-auto max-w-7xl px-6 pb-20 pt-8 lg:px-8 2xl:max-w-[88rem] md:pb-28">
      <Reveal>
        <div
          className="relative overflow-hidden rounded-2xl border border-white/10 px-6 py-12 text-center md:px-12 md:py-16"
          style={{
            backgroundColor: SURFACE,
            backgroundImage:
              "radial-gradient(120% 140% at 50% 0%, rgba(59,130,246,0.35), transparent 60%)",
          }}
        >
          <div className="mx-auto mb-5 flex w-fit items-center gap-2 rounded-full border border-white/10 bg-white/[0.06] px-3 py-1.5 text-xs font-semibold text-white">
            <Meta className="size-4 text-[#7dd3fc]" /> Meta Tech Provider · WhatsApp oficial
          </div>
          <h2
            id="cta-final-title"
            className="mx-auto max-w-2xl font-heading text-3xl font-bold leading-[1.1] tracking-tight text-white md:text-5xl"
          >
            Comece hoje a vender mais com o Bwipo.
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-base md:text-lg" style={{ color: MUTED }}>
            Crie sua conta em 30 segundos, conecte seus canais e coloque o time para atender
            no mesmo lugar.
          </p>
          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <CtaLink>Criar conta grátis</CtaLink>
            <span className="text-sm" style={{ color: FAINT }}>
              Sem cartão de crédito
            </span>
          </div>
        </div>
      </Reveal>
    </section>
  );
}
