import OpenAI from "openai";

export async function writeProposalText({ context, language = "es", companyName, clientName, title }, apiKey) {
  if (!apiKey) throw new Error("No hay OPENAI_API_KEY configurada.");
  if (!String(context || "").trim()) throw new Error("Escribe primero el contexto de la propuesta.");
  const client = new OpenAI({ apiKey });
  const target = language === "en" ? "English" : "Spanish";
  const response = await client.responses.create({
    model: "gpt-5-mini",
    instructions: `Write the opening narrative for a professional commercial proposal in ${target}. Use a confident, warm and specific tone. Do not invent facts, prices or guarantees. Return only the final text, 3 to 5 short paragraphs, no heading, no markdown.`,
    input: `Sender: ${companyName || "Company"}\nClient: ${clientName || "Client"}\nProposal: ${title || "Commercial proposal"}\nContext supplied by the user:\n${String(context).slice(0, 6000)}`,
  });
  return String(response.output_text || "").trim();
}

export async function translateProposalContent(payload, apiKey) {
  if (!apiKey) throw new Error("No hay OPENAI_API_KEY configurada.");
  const client = new OpenAI({ apiKey });
  const source = { title: payload.title || "", intro: payload.intro || "", terms: payload.terms || "", items: (payload.items || []).map(({ name, description }) => ({ name, description })) };
  const response = await client.responses.create({
    model: "gpt-5-mini",
    instructions: "Translate the supplied commercial-proposal content into professional business English. Preserve meaning, names, numbers and legal nuance. Return valid JSON with exactly: title, intro, terms, items (array of objects with name and description in the original order). No markdown.",
    input: JSON.stringify(source),
  });
  try { return JSON.parse(String(response.output_text || "").replace(/^```json\s*|\s*```$/g, "")); }
  catch { throw new Error("La IA no devolvió una traducción válida. Intenta nuevamente."); }
}

/**
 * Detecta servicios que se repiten en las cotizaciones anteriores de UNA
 * empresa para proponerlos como catalogo reutilizable.
 *
 * Solo propone: nada se guarda sin que el usuario lo revise. Por eso el modelo
 * debe devolver de donde sacó cada cosa (cotizaciones de origen) y qué tan
 * seguro está, para que esa revisión pueda hacerse con criterio.
 */
export async function suggestMainServices({ proposals = [], existingServices = [], categories = [] }, apiKey) {
  // Primero lo que el usuario puede resolver: si no hay nada que analizar, ese
  // es el problema, no la configuracion del servidor.
  if (!proposals.length) throw new Error("Esta empresa todavía no tiene cotizaciones para analizar.");
  if (!apiKey) throw new Error("No hay OPENAI_API_KEY configurada.");

  const client = new OpenAI({ apiKey });
  const corpus = proposals.slice(0, 60).map((p) => ({
    id: p.id,
    title: p.title,
    blocks: (p.items || []).map((b) => ({
      name: b.name,
      description: String(b.description || "").slice(0, 400),
      unitPrice: Number(b.unitPrice) || 0,
      quantity: Number(b.quantity) || 1,
      items: (b.priceOptions || []).map((o) => ({ label: o.label, description: String(o.description || "").slice(0, 200), quantity: Number(o.quantity) || 1, unitPrice: Number(o.unitPrice ?? o.priceCop) || 0 })),
    })),
  }));

  const response = await client.responses.create({
    model: "gpt-5-mini",
    instructions: `You analyse a freelancer/agency's past quotations and propose a reusable catalogue of MAIN SERVICES.

Group blocks that are the same offering even when the wording differs ("Consultoría TikTok", "Consultoria para TikTok e IG" -> one service). Only propose a service that appears in at least two quotations, OR one that appears once but is clearly a self-contained recurring offering.

For every proposal you must:
- suggestedName: the clearest, most professional wording found across the variants.
- suggestedDescription: one or two sentences describing what it includes. Base it on what the quotations actually say; never invent scope.
- suggestedCategory: exactly one of ${JSON.stringify(categories)}.
- estimatedPrice: the MEDIAN base price seen across occurrences, as a number. Use 0 if prices vary too much to be meaningful.
- variablePrice: true when prices differ wildly between quotations.
- detectedItems: the line items that usually come with it (name, description, defaultQuantity, unitPrice). Use the most frequent values, not an average of everything.
- sourceProposalIds: the ids of the quotations where you found it. Never leave empty.
- confidence: 0-100. High only when the wording and the items are consistent across occurrences.
- duplicateOf: if it clearly matches one of the existing catalogue services, its name. Otherwise null.

Do not propose services that already exist in the catalogue unless the detected version has meaningfully different items; in that case set duplicateOf.
Return valid JSON only: { "suggestions": [ ... ] }. No markdown. At most 12 suggestions, ordered by confidence descending.`,
    input: JSON.stringify({ existingServices: existingServices.map((s) => ({ name: s.name, category: s.category, items: (s.items || []).map((i) => i.name) })), quotations: corpus }),
  });

  try {
    const parsed = JSON.parse(String(response.output_text || "").replace(/^```json\s*|\s*```$/g, ""));
    return Array.isArray(parsed?.suggestions) ? parsed.suggestions : [];
  } catch {
    throw new Error("La IA no devolvió sugerencias válidas. Intenta nuevamente.");
  }
}

export async function importProposalReference({ fileDataUrl, fileName, mimeType }, apiKey) {
  if (!apiKey) throw new Error("No hay OPENAI_API_KEY configurada.");
  if (!/^data:.*;base64,/.test(fileDataUrl || "")) throw new Error("Archivo de referencia inválido.");
  if (String(fileDataUrl).length > 14_000_000) throw new Error("El archivo debe pesar menos de 10 MB.");
  const client = new OpenAI({ apiKey });
  const response = await client.responses.create({
    model: "gpt-5-mini",
    instructions: `Analyze the reference quotation and reproduce its commercial hierarchy faithfully as an editable draft.
Do NOT flatten every table row into a top-level service. A document section such as "Contenido para TikTok e Instagram" is ONE item: its heading becomes item.name, its explanatory paragraph becomes item.description, and every row in the table below becomes an entry in item.priceOptions. Preserve section order and wording.
Each priceOptions entry must contain label (the table's service/product name), description (any scope/inclusions from that row), priceCop, quantity and unitPrice. If quantity is absent, set quantity to 1. If the source only gives a price, use it as unitPrice and priceCop. Never return a known price as blank or zero.
Only use separate top-level items for genuinely separate sections or for hourly project roles when the reference is an hours/months quotation. Preserve intro and terms as separate content.
Return valid JSON only with: title, intro, pricingType ('fixed' or 'hourly'), items (array: name, description, quantity, unit, unitPrice, months, priceOptions array of label, description, quantity, unitPrice, priceCop), terms. Monetary values must be numeric COP amounts when the source contains COP. Do not invent missing prices.`,
    input: [{ role: "user", content: [{ type: "input_file", filename: String(fileName || "reference.pdf").slice(0,180), file_data: fileDataUrl }, { type: "input_text", text: `MIME type: ${mimeType || "unknown"}. Extract this quotation as an editable draft.` }] }],
  });
  try {
    const draft = JSON.parse(String(response.output_text || "").replace(/^```json\s*|\s*```$/g, ""));
    draft.items = (draft.items || []).map((item) => {
      const options = (item.priceOptions || []).map((o) => {
        const quantity = Number(o.quantity) > 0 ? Number(o.quantity) : 1;
        const unitPrice = Number(o.unitPrice ?? o.priceCop) || 0;
        return { ...o, quantity, unitPrice, priceCop: Number(o.priceCop) || quantity * unitPrice };
      });
      const quantity = Number(item.quantity) > 0 ? Number(item.quantity) : 1;
      const unitPrice = Number(item.unitPrice) || (options.length === 1 ? options[0].unitPrice : 0);
      return { ...item, quantity, unitPrice, months: Number(item.months) > 0 ? Number(item.months) : 1, priceOptions: options };
    });
    return draft;
  }
  catch { throw new Error("No se pudo convertir el documento en una estructura editable."); }
}
