// Sugerencias de servicios detectadas por IA sobre las cotizaciones de una
// empresa. Se guardan como PROPUESTAS pendientes: la IA nunca crea un servicio
// del catalogo por su cuenta, siempre pasa por la revision del usuario.
import { randomUUID } from "crypto";
import { loadJson, saveJson } from "./jsonStore.js";

const FILE = "proposal-suggestions.json";

function clean(x = {}, companyId) {
  return {
    companyId,
    suggestedName: String(x.suggestedName || "").slice(0, 160),
    suggestedDescription: String(x.suggestedDescription || "").slice(0, 1200),
    suggestedCategory: String(x.suggestedCategory || "Otro").slice(0, 60),
    estimatedPrice: Math.max(0, Number(x.estimatedPrice) || 0),
    variablePrice: x.variablePrice === true,
    currency: "COP",
    confidence: Math.min(100, Math.max(0, Number(x.confidence) || 0)),
    sourceProposalIds: (Array.isArray(x.sourceProposalIds) ? x.sourceProposalIds : []).slice(0, 40).map((v) => String(v).slice(0, 60)),
    // Cuando la sugerencia sale de un archivo subido, el origen es el archivo.
    sourceFileName: x.sourceFileName ? String(x.sourceFileName).slice(0, 180) : null,
    duplicateOf: x.duplicateOf ? String(x.duplicateOf).slice(0, 160) : null,
    detectedItems: (Array.isArray(x.detectedItems) ? x.detectedItems : []).slice(0, 30).map((it) => ({
      name: String(it.name || "").slice(0, 160),
      description: String(it.description || "").slice(0, 600),
      defaultQuantity: Math.max(0, Number(it.defaultQuantity) || 1),
      unitPrice: Math.max(0, Number(it.unitPrice) || 0),
    })),
    status: "pendiente", // pendiente | guardada | descartada
  };
}

export function getSuggestions(userId, companyId) {
  const all = loadJson(userId, FILE, []);
  return companyId ? all.filter((x) => x.companyId === companyId) : all;
}

/**
 * Reemplaza las sugerencias PENDIENTES de la empresa por las nuevas. Lo ya
 * guardado o descartado se conserva: si el usuario descartó algo, un análisis
 * posterior no debería volver a proponerselo como si fuera nuevo.
 */
export function replacePendingSuggestions(userId, companyId, list, { append = false } = {}) {
  const all = loadJson(userId, FILE, []);
  const mias = all.filter((x) => x.companyId === companyId);
  const resueltas = mias.filter((x) => x.status !== "pendiente");
  const descartadas = new Set(resueltas.filter((x) => x.status === "descartada").map((x) => x.suggestedName.toLowerCase().trim()));
  // Al sumar (import desde archivo) se conserva lo pendiente que ya estaba,
  // pero sin repetir un nombre que ya está esperando revisión.
  const conservadas = append ? mias.filter((x) => x.status === "pendiente") : [];
  const yaPendientes = new Set(conservadas.map((x) => x.suggestedName.toLowerCase().trim()));

  const nuevas = list
    .map((x) => clean(x, companyId))
    .filter((x) => x.suggestedName)
    .filter((x) => !descartadas.has(x.suggestedName.toLowerCase().trim()))
    .filter((x) => !yaPendientes.has(x.suggestedName.toLowerCase().trim()))
    .map((x) => ({ id: randomUUID(), ...x, createdAt: new Date().toISOString() }));

  const otras = all.filter((x) => x.companyId !== companyId);
  saveJson(userId, FILE, [...nuevas, ...conservadas, ...resueltas, ...otras]);
  return getSuggestions(userId, companyId);
}

export function setSuggestionStatus(userId, id, status) {
  const all = loadJson(userId, FILE, []);
  const i = all.findIndex((x) => x.id === id);
  if (i < 0) return null;
  all[i] = { ...all[i], status: ["pendiente", "guardada", "descartada"].includes(status) ? status : all[i].status, resolvedAt: new Date().toISOString() };
  saveJson(userId, FILE, all);
  return all[i];
}

export function deleteSuggestionsOfCompany(userId, companyId) {
  const all = loadJson(userId, FILE, []);
  const next = all.filter((x) => x.companyId !== companyId);
  if (next.length !== all.length) saveJson(userId, FILE, next);
  return next;
}
