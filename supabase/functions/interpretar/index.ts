// Interpreta frases faladas/digitadas em lançamentos e sugere categorias de extratos.
// Precisa do segredo ANTHROPIC_API_KEY no projeto. Sem ele, responde 503 { erro: "sem_chave" }
// e o app usa a leitura simples por palavras-chave.
import Anthropic from "npm:@anthropic-ai/sdk@1.23.0";

const SAIDAS = ["Mercado", "Restaurantes", "Transporte", "Moradia", "Contas", "Saúde", "Lazer", "Assinaturas", "Educação", "Compras", "Pets", "Outros"];
const ENTRADAS = ["Salário", "Extra", "Rendimentos", "Reembolso", "Outros"];
const PAGAMENTOS = ["", "Pix", "Débito", "Crédito", "Dinheiro", "Boleto"];
const CATS = [...new Set([...SAIDAS, ...ENTRADAS])];

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });

const ESQUEMA_LANC = {
  type: "object",
  additionalProperties: false,
  required: ["itens"],
  properties: {
    itens: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["tipo", "valor", "descricao", "categoria", "data", "pagamento", "parcelas"],
        properties: {
          tipo: { type: "string", enum: ["saida", "entrada"] },
          valor: { type: "number" },
          descricao: { type: "string" },
          categoria: { type: "string", enum: CATS },
          data: { type: "string" },
          pagamento: { type: "string", enum: PAGAMENTOS },
          parcelas: { type: "integer" },
        },
      },
    },
  },
};
const ESQUEMA_CAT = {
  type: "object",
  additionalProperties: false,
  required: ["c"],
  properties: { c: { type: "array", items: { type: "string", enum: CATS } } },
};

const SISTEMA = `Você organiza finanças pessoais de pessoas no Brasil.
Categorias de saída: ${SAIDAS.join(", ")}.
Categorias de entrada: ${ENTRADAS.join(", ")}.
Formas de pagamento: ${PAGAMENTOS.filter(Boolean).join(", ")} (ou vazio se não foi dita).`;

async function perguntar(client: Anthropic, prompt: string, schema: unknown) {
  // deno-lint-ignore no-explicit-any
  const r: any = await client.beta.messages.create({
    model: "claude-opus-5-5",
    max_tokens: 8000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "low", format: { type: "json_schema", schema } },
    system: SISTEMA,
    messages: [{ role: "user", content: prompt }],
  // deno-lint-ignore no-explicit-any
  } as any);
  if (r.stop_reason === "refusal") throw new Error("recusa");
  // deno-lint-ignore no-explicit-any
  const texto = r.content.filter((b: any) => b.type === "text").map((b: any) => b.text).join("");
  return JSON.parse(texto);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ erro: "metodo" }, 405);
  // O gateway já validou a assinatura do token; aqui exigimos que seja um usuário logado,
  // não a chave pública do app.
  try {
    const tok = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
    const b64 = tok.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const claims = JSON.parse(atob(b64 + "=".repeat((4 - b64.length % 4) % 4)));
    if (claims.role !== "authenticated" || !claims.sub) return json({ erro: "login" }, 401);
  } catch { return json({ erro: "login" }, 401); }
  if (!Deno.env.get("ANTHROPIC_API_KEY")) return json({ erro: "sem_chave" }, 503);

  // deno-lint-ignore no-explicit-any
  let body: any;
  try { body = await req.json(); } catch { return json({ erro: "corpo_invalido" }, 400); }

  const client = new Anthropic();
  try {
    if (body?.modo === "categorizar") {
      const itens = Array.isArray(body.itens) ? body.itens.slice(0, 150) : [];
      if (!itens.length) return json({ c: [] });
      const linhas = itens.map((x: { t?: string; d?: string }, i: number) =>
        `${i}|${x.t === "entrada" ? "entrada" : "saida"}|${String(x.d ?? "").replace(/[|\n]/g, " ").slice(0, 100)}`).join("\n");
      const out = await perguntar(client,
        `Classifique cada movimentação bancária abaixo (índice|tipo|descrição) numa categoria do tipo correspondente. Devolva "c" com exatamente ${itens.length} categorias, na mesma ordem.\n\n${linhas}`,
        ESQUEMA_CAT);
      return json(out);
    }

    const texto = String(body?.texto ?? "").slice(0, 1500).trim();
    if (!texto) return json({ itens: [] });
    const hoje = /^\d{4}-\d{2}-\d{2}$/.test(body?.hoje ?? "") ? body.hoje : new Date().toISOString().slice(0, 10);
    const diaSemana = String(body?.diaSemana ?? "").slice(0, 20);
    const out = await perguntar(client,
      `Hoje é ${hoje}${diaSemana ? ` (${diaSemana})` : ""}.
Converta a frase em lançamentos financeiros. Regras:
- Uma frase pode ter vários lançamentos; ignore trechos sem valor.
- Datas relativas (ontem, sexta passada, dia 5) viram AAAA-MM-DD; sem data, use hoje.
- "50 conto", "cinquenta pila" = 50. "3x" ou "em 3 vezes" = parcelas 3, e o valor é o total (se disser "de 100 cada", multiplique). Sem parcelamento, parcelas = 1.
- Descrição curta com o nome do lugar ou da coisa, primeira letra maiúscula.
- A categoria deve ser do tipo certo (saída ou entrada).

Frase: """${texto}"""`,
      ESQUEMA_LANC);
    return json(out);
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) return json({ erro: "chave_invalida" }, 502);
    if (e instanceof Anthropic.RateLimitError) return json({ erro: "limite" }, 429);
    if (e instanceof Anthropic.APIError) return json({ erro: "ia_indisponivel", status: e.status }, 502);
    if (e instanceof Error && e.message === "recusa") return json({ erro: "recusa" }, 422);
    return json({ erro: "resposta_invalida" }, 502);
  }
});
