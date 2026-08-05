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
    instructions: "Analyze the reference quotation and turn it into an editable commercial-proposal draft. Preserve the document's structure, service descriptions, pricing variants, units, quantities, monthly durations and terms. Monetary values must be numeric COP amounts when the source contains COP. Return valid JSON only with: title, intro, pricingType ('fixed' or 'hourly'), items (array: name, description, quantity, unit, unitPrice, months, priceOptions array of label, description, priceCop), terms. Do not invent missing prices.",
    input: [{ role: "user", content: [{ type: "input_file", filename: String(fileName || "reference.pdf").slice(0,180), file_data: fileDataUrl }, { type: "input_text", text: `MIME type: ${mimeType || "unknown"}. Extract this quotation as an editable draft.` }] }],
  });
  try { return JSON.parse(String(response.output_text || "").replace(/^```json\s*|\s*```$/g, "")); }
  catch { throw new Error("No se pudo convertir el documento en una estructura editable."); }
}
