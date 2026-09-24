// ============================================================
//  Lado "Me cobran": la bandeja donde caen las cuentas de cobro que le
//  mandan al usuario los creadores/proveedores que contrata, para que
//  las revise, apruebe y pague con trazabilidad.
//
//  Dos formas de que algo entre a la bandeja, mismo destino:
//   1. Un tercero SIN cuenta abre el link publico y sube su cuenta +
//      documentos (cedula, RUT).
//   2. Otro usuario de Creator Pulse envia una de SUS cuentas de cobro por
//      el mismo link — queda enlazada de los dos lados.
//
//  Igual que billingDocs: metadata en JSON, binarios en disco aparte
//  (incoming-docs/), porque los escaneos pesan.
// ============================================================

import fs from "fs";
import path from "path";
import { randomUUID } from "crypto";
import { loadJson, saveJson } from "./jsonStore.js";
import { accountCacheDir } from "./accountStore.js";
import { newShareToken, registerShare, resolveShare } from "./shareIndex.js";

const LINK_FILE = "inbox-link.json"; // { token }
const INBOX_FILE = "incoming.json";
const DIR = "incoming-docs";

const MIME_EXT = { "application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png" };
const MAX_BYTES = 8 * 1024 * 1024;
const MAX_DOCS = 8;

export const INBOX_STATUSES = ["recibida", "en_revision", "aprobada", "rechazada", "pagada"];

// ---- Link publico estandar de la cuenta (get-or-create) ----
// Un solo link reutilizable por usuario: se lo pasa a cualquier proveedor
// y todo lo que entre por ahi cae en su bandeja. Se puede regenerar para
// invalidar el anterior.
export function getInboxLink(igUserId) {
  const saved = loadJson(igUserId, LINK_FILE, null);
  if (saved?.token && resolveShare(saved.token)) return saved.token;
  return createInboxLink(igUserId);
}

export function createInboxLink(igUserId) {
  const token = newShareToken();
  // id null: no apunta a un documento puntual, es la bandeja de la cuenta.
  registerShare(token, { type: "billing-inbox", igUserId, id: null });
  saveJson(igUserId, LINK_FILE, { token });
  return token;
}

// ---- Bandeja ----
export function getIncoming(igUserId) {
  return loadJson(igUserId, INBOX_FILE, []);
}

export function getIncomingItem(igUserId, id) {
  return getIncoming(igUserId).find((x) => x.id === id) || null;
}

function docFilePath(igUserId, recordId, doc) {
  return path.join(accountCacheDir(igUserId, DIR), `${recordId}-${doc.id}.${MIME_EXT[doc.mime]}`);
}

// Decodifica un adjunto (data URL) y lo escribe en disco; devuelve su metadata.
function saveIncomingFile(igUserId, recordId, { dataUrl, label, fileName }) {
  const m = /^data:([^;,]+);base64,(.+)$/s.exec(String(dataUrl || ""));
  if (!m) throw badRequest("Archivo inválido: se esperaba un PDF o una imagen.");
  const mime = m[1];
  if (!MIME_EXT[mime]) throw badRequest("Solo se aceptan archivos PDF, JPG o PNG.");
  const buffer = Buffer.from(m[2], "base64");
  if (buffer.length > MAX_BYTES) throw badRequest("Un archivo supera el límite de 8MB.");
  const doc = {
    id: randomUUID(),
    label: String(label || "").slice(0, 120) || "Documento",
    fileName: String(fileName || "").slice(0, 200),
    mime,
    size: buffer.length,
  };
  fs.writeFileSync(docFilePath(igUserId, recordId, doc), buffer);
  return doc;
}

function badRequest(message) {
  const err = new Error(message);
  err.status = 400;
  return err;
}

/**
 * Crea un registro entrante en la bandeja de igUserId (el que recibe).
 * source: "link" (tercero anonimo) | "instapulse" (otro usuario).
 */
export function createIncoming(igUserId, payload, source = "link") {
  const from = {
    name: String(payload.from?.name || "").slice(0, 160),
    doc: String(payload.from?.doc || "").slice(0, 40),
    city: String(payload.from?.city || "").slice(0, 80),
    email: String(payload.from?.email || "").slice(0, 120),
  };
  if (!from.name.trim()) throw badRequest("Falta el nombre de quien cobra.");

  const amount = Math.max(0, Math.floor(Number(payload.amount) || 0));
  const concept = String(payload.concept || "").slice(0, 600);
  if (!concept.trim()) throw badRequest("Falta el concepto de la cuenta de cobro.");
  if (amount <= 0) throw badRequest("Falta el monto de la cuenta de cobro.");

  const recordId = randomUUID();
  const files = Array.isArray(payload.documents) ? payload.documents.slice(0, MAX_DOCS) : [];
  const documents = files.map((f) => saveIncomingFile(igUserId, recordId, f));

  const record = {
    id: recordId,
    from,
    concept,
    amount,
    documents,
    status: "recibida",
    rejectionReason: null,
    source,
    sourceIgUserId: source === "instapulse" ? String(payload.sourceIgUserId || "").slice(0, 40) : null,
    sourceInvoiceId: source === "instapulse" ? String(payload.sourceInvoiceId || "").slice(0, 60) : null,
    events: [{ at: new Date().toISOString(), type: "recibida", actor: from.name, note: source === "instapulse" ? "Enviada desde Creator Pulse" : "Enviada por link" }],
    receivedAt: new Date().toISOString(),
  };

  const inbox = getIncoming(igUserId);
  inbox.unshift(record);
  saveJson(igUserId, INBOX_FILE, inbox);
  return record;
}

/** Cambia el estado y deja rastro. rechazada exige motivo. */
export function updateIncomingStatus(igUserId, id, status, note) {
  if (!INBOX_STATUSES.includes(status)) throw badRequest("Estado inválido.");
  const inbox = getIncoming(igUserId);
  const rec = inbox.find((x) => x.id === id);
  if (!rec) return null;
  if (status === "rechazada" && !String(note || "").trim()) {
    throw badRequest("Poné el motivo del rechazo.");
  }
  rec.status = status;
  if (status === "rechazada") rec.rejectionReason = String(note).slice(0, 400);
  rec.events = rec.events || [];
  rec.events.push({ at: new Date().toISOString(), type: status, actor: "vos", note: note ? String(note).slice(0, 400) : null });
  saveJson(igUserId, INBOX_FILE, inbox);
  return rec;
}

export function deleteIncoming(igUserId, id) {
  const rec = getIncomingItem(igUserId, id);
  if (rec) {
    for (const doc of rec.documents || []) {
      try {
        fs.unlinkSync(docFilePath(igUserId, id, doc));
      } catch {
        // El binario ya no estaba; seguimos sacando la metadata igual.
      }
    }
  }
  const next = getIncoming(igUserId).filter((x) => x.id !== id);
  saveJson(igUserId, INBOX_FILE, next);
  return next;
}

/** Bytes crudos de un adjunto entrante, para previsualizarlo/descargarlo. */
export function readIncomingDoc(igUserId, recordId, docId) {
  const rec = getIncomingItem(igUserId, recordId);
  const doc = rec?.documents.find((d) => d.id === docId);
  if (!doc) return null;
  try {
    return { doc, buffer: fs.readFileSync(docFilePath(igUserId, recordId, doc)) };
  } catch {
    return null;
  }
}
