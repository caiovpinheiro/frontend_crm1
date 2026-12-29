"use client";

import * as React from "react";
import Link from "next/link";
import { IconLayoutGrid } from "@tabler/icons-react";
import { toast } from "sonner";

import { NavRailSpacer } from "@/components/crm/nav-rail-spacer";
import { PageHeader } from "@/components/crm/page-header";
import {
  D4Avatar,
  D4DealBadges,
  D4DealTags,
  D4MessagePreview,
  D4MoreActionsButton,
  D4OwnerPill,
  D4ProductValue,
  D4StagePill,
  D4UnreadCount,
  D4_DEAL_MENU_ORDER,
  formatBrlD4,
  formatCalendarDateD4,
  formatDealCaptionD4,
  formatDealHeaderCaptionD4,
  formatMessageTimeD4,
  type D4TagItem,
} from "@/components/crm/d4";
import { useUiVariant } from "@/hooks/use-ui-variant";

import { CallDockShowcase, CallWindowsShowcase } from "./calls-showcase";

const TAGS: D4TagItem[] = [
  { id: "1", name: "VIP", color: "ambar" },
  { id: "2", name: "Indicação", color: "verde" },
  { id: "3", name: "Evento", color: "rosa" },
  { id: "4", name: "Q1", color: "ceu" },
];

const ago = (days: number, h = 10, m = 0) => {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(h, m, 0, 0);
  return d;
};

function Section({
  id,
  title,
  rule,
  children,
}: {
  id: string;
  title: string;
  rule: string;
  children: React.ReactNode;
}) {
  return (
    <section
      aria-labelledby={`${id}-t`}
      className="grid gap-3 rounded-xl border border-border bg-card p-5 text-foreground"
    >
      <header className="grid gap-1">
        <h2 id={`${id}-t`} className="text-sm font-semibold">
          <span className="mr-2 text-muted-foreground tabular-nums">{id}</span>
          {title}
        </h2>
        <p className="text-sm text-muted-foreground">{rule}</p>
      </header>
      <div className="flex flex-wrap items-center gap-4">{children}</div>
    </section>
  );
}

function Labeled({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid justify-items-start gap-1.5">
      <span className="text-xs text-muted-foreground">{label}</span>
      {children}
    </div>
  );
}

const noopSubscribe = () => () => {};

const demo = (what: string) => () => toast.info(`${what}: o menu é da tela que usar a peça`);

export default function ShowcaseClient() {
  const { ui, setUi, saving, ready } = useUiVariant();
  const now = React.useMemo(() => new Date(), []);
  const year = now.getFullYear();
  // As datas de exemplo dependem do fuso: o servidor (UTC) e o navegador
  // discordam do dia entre 21h e 0h de Brasília e o React acusa erro de
  // hidratação (#418). A vitrine só desenha depois de montar no navegador.
  const mounted = React.useSyncExternalStore(noopSubscribe, () => true, () => false);
  if (!mounted) return <div className="v2-screen" aria-busy="true" />;

  return (
    <div className="v2-screen grid grid-cols-[var(--nav-rail-w,72px)_1fr] gap-4 overflow-hidden p-4">
      <NavRailSpacer />
      <main className="flex min-w-0 flex-col overflow-hidden">
        <PageHeader
          icon={<IconLayoutGrid size={22} />}
          title="Nova interface · peças"
          description="Peças canônicas da D4 (K01–K15). Só no DEV."
        />

        <div className="flex min-h-0 flex-1 flex-col gap-3.5 overflow-auto pr-2 pt-3.5">
          {ready && ui !== "d4" ? (
            <div
              role="status"
              className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-card p-4 text-sm text-foreground"
            >
              <span className="flex-1">
                As peças só ganham o visual com a <b>Nova interface</b> ligada. Sem ela, aparecem sem
                estilo.
              </span>
              <button
                type="button"
                disabled={saving}
                onClick={() =>
                  setUi("d4").then(
                    () => toast.success("Nova interface ligada"),
                    () => toast.error("Não foi possível ligar a nova interface"),
                  )
                }
                className="h-9 rounded-full bg-primary px-4 font-semibold text-primary-foreground disabled:opacity-60"
              >
                Ligar a nova interface
              </button>
              <Link href="/settings/profile" className="text-primary underline-offset-2 hover:underline">
                Abrir Perfil
              </Link>
            </div>
          ) : null}

          <Section id="K01" title="Canal do contato no avatar" rule="Ícone no canto em todo avatar de contato. Sem anel colorido.">
            <D4Avatar name="Maria Souza" channel="whatsapp" />
            <D4Avatar name="Carlos Lima" channel="instagram" />
            <D4Avatar name="Beatriz Ramos" channel="email" />
            <D4Avatar name="Diego Alves" channel="webchat" />
            <D4Avatar name="Bwipo IA" bot />
            <D4Avatar name="Ana Paula" presence="online" />
            <D4Avatar name="Rafael Costa" presence="away" />
            <D4Avatar name="Acme Ltda" shape="square" />
          </Section>

          <Section id="K02" title="Tamanho do avatar" rule="44 px em conversa e cabeçalho; 36 px em card e linha; 24 px só para pessoa secundária; 56 px na ficha.">
            <Labeled label="xs · 24"><D4Avatar name="Maria Souza" size="xs" /></Labeled>
            <Labeled label="sm · 36"><D4Avatar name="Maria Souza" size="sm" channel="whatsapp" /></Labeled>
            <Labeled label="md · 44"><D4Avatar name="Maria Souza" size="md" channel="whatsapp" /></Labeled>
            <Labeled label="lg · 56"><D4Avatar name="Maria Souza" size="lg" channel="whatsapp" /></Labeled>
          </Section>

          <Section id="K03" title="Valor do negócio" rule="Centavos só quando não são zero. Campo em edição continua com centavos.">
            <Labeled label="18400"><strong className="tabular-nums">{formatBrlD4(18400)}</strong></Labeled>
            <Labeled label="18400.5"><strong className="tabular-nums">{formatBrlD4(18400.5)}</strong></Labeled>
            <Labeled label="0"><strong className="tabular-nums">{formatBrlD4(0)}</strong></Labeled>
          </Section>

          <Section id="K04" title="Datas" rule="02/12 em card, linha, fila e painel; ano só fora do ano atual. Mensagem: hora hoje, ontem, dia da semana, data.">
            <Labeled label="Este ano">{formatCalendarDateD4(new Date(year, 11, 2), now)}</Labeled>
            <Labeled label="Ano passado">{formatCalendarDateD4(new Date(year - 1, 11, 2), now)}</Labeled>
            <Labeled label="Mensagem hoje">{formatMessageTimeD4(ago(0, 9, 5), now)}</Labeled>
            <Labeled label="Ontem">{formatMessageTimeD4(ago(1), now)}</Labeled>
            <Labeled label="Há 4 dias">{formatMessageTimeD4(ago(4), now)}</Labeled>
            <Labeled label="Há 20 dias">{formatMessageTimeD4(ago(20), now)}</Labeled>
          </Section>

          <Section id="K05" title="Número do negócio e legenda" rule="Card, linha e fila: “#N · 02/12”. Cabeçalho: “#N · funil · Etapa X de Y”.">
            <Labeled label="Card"><span className="d4-caption">{formatDealCaptionD4(128, ago(13), now)}</span></Labeled>
            <Labeled label="Cabeçalho"><span className="d4-caption">{formatDealHeaderCaptionD4(128, "Vendas", 2, 5)}</span></Labeled>
          </Section>

          <Section id="K06" title="Etapa" rule="A mesma pílula em todas as telas; onde dá para mover, ganha a seta e abre “Mover de etapa”.">
            <D4StagePill name="Qualificação" tone={1} onMove={demo("Mover de etapa")} />
            <D4StagePill name="Diagnóstico" tone={2} onMove={demo("Mover de etapa")} />
            <D4StagePill name="Proposta enviada" tone={3} onMove={demo("Mover de etapa")} />
            <D4StagePill name="Negociação" tone={4} onMove={demo("Mover de etapa")} />
            <D4StagePill name="Ganho" tone="won" />
            <D4StagePill name="Perdido" tone="lost" />
          </Section>

          <Section id="K07" title="Responsável" rule="Avatar de 24 px e primeiro nome, editável. Nome completo na dica e no menu.">
            <D4OwnerPill name="Ana Paula Souza" onChange={demo("Trocar responsável")} />
            <D4OwnerPill name="Rafael Costa" onChange={demo("Trocar responsável")} />
            <Labeled label="Só leitura"><D4OwnerPill name="Bruno Martins" /></Labeled>
          </Section>

          <Section id="K08 · K12" title="Alertas e fechamento" rule="Sempre ícone e texto. Negócio fechado mostra só o selo de ganho ou perda.">
            <D4DealBadges status={{ staleDays: 12 }} />
            <D4DealBadges status={{ overdue: true }} />
            <D4DealBadges status={{ staleDays: 5, overdue: true }} />
            <D4DealBadges status={{ wonAt: ago(7) }} now={now} />
            <D4DealBadges status={{ lostReason: "Preço" }} />
            <D4DealBadges status={{ lostReason: null }} />
          </Section>

          <Section id="K09 · K10" title="Não lidas e prévia da última mensagem" rule="O mesmo contador azul junto da prévia. A mesma caixa em card, linha e fila.">
            <D4UnreadCount count={3} />
            <D4UnreadCount count={120} />
            <div className="grid w-80 max-w-full gap-2">
              <D4MessagePreview channel="whatsapp" text="Oi! Consegue me mandar a proposta revisada ainda hoje? Preciso apresentar amanhã." at={ago(0, 14, 22)} unread={2} onClick={demo("Abrir conversa")} now={now} />
              <D4MessagePreview channel="instagram" text="Obrigado, vou ver com o time." at={ago(1)} now={now} />
              <D4MessagePreview />
            </div>
            <div className="grid w-full gap-2">
              <D4MessagePreview layout="row" channel="email" text="Segue em anexo o contrato assinado." at={ago(4)} unread={1} onClick={demo("Abrir conversa")} now={now} />
            </div>
          </Section>

          <Section id="K11" title="Tags" rule="Até 2 e “+N” em card, linha e fila; todas na lateral. Botão “+” em todo lugar.">
            <Labeled label="Card"><D4DealTags tags={TAGS} onManage={demo("Tags")} /></Labeled>
            <Labeled label="Lateral"><D4DealTags tags={TAGS} all onManage={demo("Tags")} /></Labeled>
            <Labeled label="Sem tags"><D4DealTags tags={[]} all onManage={demo("Tags")} /></Labeled>
          </Section>

          <Section id="K13" title="Produto · valor" rule="A mesma linha em card, linha (coluna Negócio) e fila.">
            <D4ProductValue className="w-72" product="Plano Pro anual" value={18400} />
            <D4ProductValue className="w-72" product="Implantação" value={2350.9} />
            <D4ProductValue className="w-72" />
          </Section>

          <Section id="K15" title="Menu “⋯”" rule="“Mais ações” em todo botão ⋯, com o alvo no nome acessível. Mesmos itens, na mesma ordem.">
            <D4MoreActionsButton target="Implantação CRM" onClick={demo("Mais ações")} />
            <ol className="list-decimal pl-5 text-sm text-muted-foreground">
              {D4_DEAL_MENU_ORDER.map((i) => (
                <li key={i}>{i}</li>
              ))}
            </ol>
          </Section>

          <Section id="Ligação" title="Painel da ligação" rule="Chamando, em ligação, em espera e recebida. Ligação simulada: nada disca.">
            <CallDockShowcase />
          </Section>

          <Section id="Discador" title="Discador e tabulação" rule="Janelas com dados de exemplo. A tabulação fica desligada até o servidor ter onde guardar.">
            <CallWindowsShowcase />
          </Section>

          <Section id="Juntas" title="Card de negócio montado com as peças" rule="Só demonstração da combinação; o card real entra quando o Pipeline for portado.">
            <article className="grid w-80 max-w-full gap-3 rounded-xl border border-border bg-card p-4">
              <div className="flex items-start gap-3">
                <D4Avatar name="Maria Souza" size="sm" channel="whatsapp" />
                <div className="grid min-w-0 flex-1 gap-0.5">
                  <strong className="truncate text-[15px]">Implantação CRM</strong>
                  <span className="d4-caption">Maria Souza · Acme Ltda</span>
                  <span className="d4-caption">{formatDealCaptionD4(128, ago(13), now)}</span>
                </div>
                <D4MoreActionsButton target="Implantação CRM" onClick={demo("Mais ações")} />
              </div>
              <D4ProductValue product="Plano Pro anual" value={18400} />
              <D4DealBadges status={{ staleDays: 12, overdue: true }} />
              <D4MessagePreview channel="whatsapp" text="Consegue me mandar a proposta revisada?" at={ago(0, 14, 22)} unread={2} onClick={demo("Abrir conversa")} now={now} />
              <D4DealTags tags={TAGS} onManage={demo("Tags")} />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <D4OwnerPill name="Ana Paula Souza" onChange={demo("Trocar responsável")} />
                <D4StagePill name="Proposta enviada" tone={3} onMove={demo("Mover de etapa")} />
              </div>
            </article>
          </Section>
        </div>
      </main>
    </div>
  );
}
