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
