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

export async function importProposalReference({ fileDataUrl, fileName, mimeType }, apiKey) {
  if (!apiKey) throw new Error("No hay OPENAI_API_KEY configurada.");
  if (!/^data:.*;base64,/.test(fileDataUrl || "")) throw new Error("Archivo de referencia inválido.");
  if (String(fileDataUrl).length > 14_000_000) throw new Error("El archivo debe pesar menos de 10 MB.");
  const client = new OpenAI({ apiKey });
  const response = await client.responses.create({
    model: "gpt-5-mini",
    instructions: `Analyze the reference quotation and reproduce its commercial hierarchy faithfully as an editable draft.
Do NOT flatten every table row into a top-level service. A document section such as "Contenido para TikTok e Instagram" is ONE item: its heading becomes item.name, its explanatory paragraph becomes item.description, and every row in the table below becomes an entry in item.priceOptions. Preserve section order and wording.
Each priceOptions entry must contain label (the table's service/product name), description (any scope/inclusions from that row), priceCop, quantity and unitPrice. If quantity is absent, set quantity to 1. If the source only gives a price, use it as unitPrice and priceCop. Never return a known price as blank or zero. If a source table has additional meaningful columns, return them in item.customColumns as objects with stable id and label, and put each row's corresponding values in priceOptions.customValues keyed by that id.
Only use separate top-level items for genuinely separate sections or for hourly project roles when the reference is an hours/months quotation. Preserve intro and terms as separate content.
Return valid JSON only with: title, intro, pricingType ('fixed' or 'hourly'), items (array: name, description, quantity, unit, unitPrice, months, customColumns array of id and label, priceOptions array of label, description, quantity, unitPrice, priceCop, customValues), terms. Monetary values must be numeric COP amounts when the source contains COP. Do not invent missing prices.`,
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
