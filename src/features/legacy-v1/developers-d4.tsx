"use client";

/**
 * API Docs (/developers) na nova interface (D4). Sem par no protótipo: segue a moldura de
 * Configurações (`.d4-set`: menu de seções sempre visível ao lado do conteúdo, cada coluna
 * rola sozinha) e os cartões da tela irmã. O texto e os exemplos são os da clássica, salvo os
 * ajustes de exibição de `forD4` (a lista da clássica não muda).
 */
import * as React from "react";
import Link from "next/link";
import { IconBook, IconChevronRight, IconKey } from "@tabler/icons-react";

import { D4Badge, type D4Tone } from "@/components/crm/d4";
import { D4Cmdk } from "@/components/crm/d4/d4-cmdk";
import { D4PageHeader } from "@/components/crm/d4/d4-page-header";
import { NavRailSpacer } from "@/components/crm/nav-rail-spacer";
import { d4Scale } from "@/lib/ui-variant";

export type DevHttpMethod = "GET" | "POST" | "PUT" | "DELETE" | "PATCH";
export type DevParam = { name: string; type: string; required?: boolean; description: string };
export type DevEndpoint = {
  method: DevHttpMethod;
  path: string;
  summary: string;
  description?: string;
  queryParams?: DevParam[];
  bodyParams?: DevParam[];
  responseExample?: string;
  requestExample?: string;
};
export type DevSection = { id: string; title: string; description?: string; endpoints?: DevEndpoint[]; content?: string };

const METHOD_TONE: Record<DevHttpMethod, D4Tone> = {
  GET: "success",
  POST: "info",
  PUT: "warning",
  PATCH: "warning",
  DELETE: "danger",
};

/** Na D4, título só com a primeira maiúscula. */
const D4_TITLE: Record<string, string> = {
  "Limites de Requisições": "Limites de requisições",
  "Pipelines e Etapas": "Pipelines e etapas",
  "Códigos de Erro": "Códigos de erro",
};

/** Só exibição: títulos e o nome da tela das chaves como aparece na D4. */
function forD4(s: DevSection): DevSection {
  return {
    ...s,
    title: D4_TITLE[s.title] ?? s.title,
    content: s.content?.replace("Configurações > Chaves de API", "Configurações › API e webhooks"),
  };
}

export interface DevelopersD4Props {
  sections: DevSection[];
  ContentBlock: React.ComponentType<{ text: string }>;
  CodeBlock: React.ComponentType<{ code: string; language?: string }>;
}

export function DevelopersD4({ sections: source, ContentBlock, CodeBlock }: DevelopersD4Props) {
  const sections = React.useMemo(() => source.map(forD4), [source]);
  const [active, setActive] = React.useState(sections[0]?.id ?? "");
  const contentRef = React.useRef<HTMLDivElement>(null);

  const go = (id: string) => {
    setActive(id);
    const el = document.getElementById(`d4-k1-dv-${id}`);
    const box = contentRef.current;
    if (!el || !box) return;
    // Distância na tela até a área que rola: não depende de quem é a referência de posição (`offsetTop` dependia).
    const gap = (el.getBoundingClientRect().top - box.getBoundingClientRect().top) / d4Scale();
    box.scrollTo({ top: box.scrollTop + gap - 16, behavior: "smooth" });
  };

  React.useEffect(() => {
    const box = contentRef.current;
    if (!box || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setActive(e.target.id.replace("d4-k1-dv-", ""));
      },
      { root: box, rootMargin: "-20% 0px -70% 0px", threshold: 0 },
    );
    for (const s of sections) {
      const el = document.getElementById(`d4-k1-dv-${s.id}`);
      if (el) io.observe(el);
    }
    return () => io.disconnect();
  }, [sections]);

  const groups = [
    { id: "essenciais", label: "Essenciais", items: sections.slice(0, 3) },
    { id: "referencia", label: "Referência", items: sections.slice(3) },
  ];

  /** O mesmo menu em dois lugares: ao lado no computador; abaixo do título no tablet/celular (protótipo). O CSS mostra só um. */
  const renderNav = (slot: "side" | "top") => (
      <nav className={`d4-setnav d4-k1-dv-${slot}`} aria-label="Seções da documentação">
        {groups.map((g) => (
          <div key={g.id} className="d4-setnav-g" role="group" aria-labelledby={`d4-k1-dv-g-${slot}-${g.id}`}>
            <h2 className="d4-setnav-h" id={`d4-k1-dv-g-${slot}-${g.id}`}>
              {g.label}
            </h2>
            {g.items.map((s) => (
              <button
                key={s.id}
                type="button"
                className="d4-setnav-a d4-k1-dv-nav"
                aria-current={active === s.id ? "location" : undefined}
                onClick={() => go(s.id)}
              >
                <span className="d4-setnav-t">{s.title}</span>
                {s.endpoints ? <span className="d4-k1-dv-n">{s.endpoints.length}</span> : null}
              </button>
            ))}
          </div>
        ))}
      </nav>
  );

  return (
    <div className="v2-screen d4-set d4-k1-dv-set grid min-w-0 grid-rows-[minmax(0,1fr)] overflow-hidden p-3 sm:p-4">
      <NavRailSpacer />
      {renderNav("side")}
      <main ref={contentRef} className="d4-tk-page d4-k1-dv-page min-w-0 overflow-auto">
        <D4PageHeader
          as="header"
          title="API docs"
          subtitle="Documentação da API do Bwipo"
          tools={<D4Cmdk />}
          primary={
            <Link href="/settings/api-tokens" className="d4-btn d4-tk-new" data-d4-cta>
              <IconKey aria-hidden />
              <span>Gerar chave de API</span>
            </Link>
          }
        />
        {renderNav("top")}
        {sections.map((s) => (
          <section key={s.id} id={`d4-k1-dv-${s.id}`} className="d4-scard d4-k1-dv-sec" aria-labelledby={`d4-k1-dv-h-${s.id}`}>
            <h2 className="d4-k1-dv-h" id={`d4-k1-dv-h-${s.id}`}>
              {s.title}
            </h2>
            {s.description ? <p className="d4-k1-dv-desc">{s.description}</p> : null}
            {s.content ? (
              <div className="d4-k1-dv-content">
                <ContentBlock text={s.content} />
              </div>
            ) : null}
            {s.endpoints ? (
              <ul className="d4-k1-dv-eps">
                {s.endpoints.map((ep, i) => (
                  <EndpointD4 key={`${ep.method}-${ep.path}-${i}`} ep={ep} CodeBlock={CodeBlock} />
                ))}
              </ul>
            ) : null}
          </section>
        ))}
        <p className="d4-k1-dv-foot">
          <IconBook aria-hidden />
          <span>
            Dúvidas? Entre em contato com o suporte. Acesse suas <Link href="/settings/api-tokens">chaves de API</Link> para
            começar a integrar.
          </span>
        </p>
      </main>
    </div>
  );
}

function ParamsD4({ params, title }: { params: DevParam[]; title: string }) {
  return (
    <div className="d4-k1-dv-block">
      <h3 className="d4-k1-dv-l">{title}</h3>
      <div className="d4-stbl-wrap">
        <table className="d4-stbl">
          <thead>
            <tr>
              <th scope="col">Parâmetro</th>
              <th scope="col">Tipo</th>
              <th scope="col">Descrição</th>
            </tr>
          </thead>
          <tbody>
            {params.map((p) => (
              <tr key={p.name}>
                <td data-label="Parâmetro">
                  <code className="d4-k1-dv-code">{p.name}</code>
                  {p.required ? (
                    <span className="d4-k1-dv-req" title="Obrigatório">
                      {" "}
                      *<span className="d4-sr">obrigatório</span>
                    </span>
                  ) : null}
                </td>
                <td data-label="Tipo">{p.type}</td>
                <td data-label="Descrição">{p.description}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function EndpointD4({ ep, CodeBlock }: { ep: DevEndpoint; CodeBlock: DevelopersD4Props["CodeBlock"] }) {
  const [open, setOpen] = React.useState(false);
  const has = Boolean(ep.queryParams || ep.bodyParams || ep.requestExample || ep.responseExample || ep.description);
  const id = React.useId();
  const head = (
    <>
      <D4Badge tone={METHOD_TONE[ep.method]} className="d4-k1-dv-m">
        {ep.method}
      </D4Badge>
      <code className="d4-k1-dv-path">{ep.path}</code>
      <span className="d4-k1-dv-sum">{ep.summary}</span>
      {has ? <IconChevronRight className="d4-k1-dv-chev" aria-hidden /> : null}
    </>
  );
  return (
    <li className="d4-k1-dv-ep" data-open={open ? "" : undefined}>
      {has ? (
        <button type="button" className="d4-k1-dv-head" aria-expanded={open} aria-controls={id} onClick={() => setOpen((v) => !v)}>
          {head}
        </button>
      ) : (
        <div className="d4-k1-dv-head">{head}</div>
      )}
      {open && has ? (
        <div className="d4-k1-dv-body" id={id}>
          {ep.description ? <p className="d4-k1-dv-desc">{ep.description}</p> : null}
          {ep.queryParams ? <ParamsD4 params={ep.queryParams} title="Parâmetros de consulta (query)" /> : null}
          {ep.bodyParams ? <ParamsD4 params={ep.bodyParams} title="Corpo (JSON)" /> : null}
          {ep.requestExample ? (
            <div className="d4-k1-dv-block">
              <h3 className="d4-k1-dv-l">Exemplo de requisição</h3>
              <CodeBlock code={ep.requestExample} language="bash" />
            </div>
          ) : null}
          {ep.responseExample ? (
            <div className="d4-k1-dv-block">
              <h3 className="d4-k1-dv-l">Exemplo de resposta</h3>
              <CodeBlock code={ep.responseExample} language="json" />
            </div>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}
