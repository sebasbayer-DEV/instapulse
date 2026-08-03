// ============================================================
//  "Mi documentacion": cedula, RUT, certificacion bancaria y demas
//  papeles que acompanan a la cuenta de cobro al enviarla.
//
//  Los binarios NO viven en el JSON: van a billing-docs/{id}.{ext}
//  y el JSON solo guarda metadata. Es a proposito — reports.json
//  llego a 863KB por incrustar miniaturas en base64, y un RUT o un
//  escaneo de cedula pesan mucho mas que una miniatura.
// ============================================================

import fs from "fs";
import path from "path";
import { randomUUID } from "crypto";
import { loadJson, saveJson } from "./jsonStore.js";
import { accountCacheDir } from "./accountStore.js";

const FILE = "billing-documents.json";
const DIR = "billing-docs";

// Solo lo que despues sabemos meter en el PDF combinado: los PDF se
// copian pagina por pagina y las imagenes se embeben como pagina.
export const MIME_EXT = {
  "application/pdf": "pdf",
  "image/jpeg": "jpg",
  "image/png": "png",
};

const MAX_BYTES = 8 * 1024 * 1024;

export const DOC_KINDS = ["cedula", "rut", "seguridad_social", "bancaria", "otro"];

export function getDocuments(igUserId) {
  return loadJson(igUserId, FILE, []);
}

export function getDocument(igUserId, id) {
  return getDocuments(igUserId).find((d) => d.id === id) || null;
}

function filePathFor(igUserId, doc) {
  return path.join(accountCacheDir(igUserId, DIR), `${doc.id}.${MIME_EXT[doc.mime]}`);
}

/** Bytes crudos del documento, para servirlo o adjuntarlo al PDF. */
export function readDocumentFile(igUserId, id) {
  const doc = getDocument(igUserId, id);
  if (!doc) return null;
  try {
    return { doc, buffer: fs.readFileSync(filePathFor(igUserId, doc)) };
  } catch {
    return null;
  }
}

/**
 * Guarda un documento nuevo a partir de un data URL (mismo patron de
 * subida que branding.logoDataUrl, que ya viaja como JSON).
 */
export function saveDocument(igUserId, { dataUrl, label, kind, fileName, attachByDefault }) {
  const m = /^data:([^;,]+);base64,(.+)$/s.exec(String(dataUrl || ""));
  if (!m) {
    const err = new Error("Archivo inválido: se esperaba un PDF o una imagen.");
    err.status = 400;
    throw err;
  }
  const mime = m[1];
  if (!MIME_EXT[mime]) {
    const err = new Error("Solo se aceptan archivos PDF, JPG o PNG.");
    err.status = 400;
    throw err;
  }
  const buffer = Buffer.from(m[2], "base64");
  if (buffer.length > MAX_BYTES) {
    const err = new Error("El archivo supera el límite de 8MB.");
    err.status = 400;
    throw err;
  }

  const doc = {
    id: randomUUID(),
    kind: DOC_KINDS.includes(kind) ? kind : "otro",
    label: String(label || "").slice(0, 120) || "Documento",
    fileName: String(fileName || "").slice(0, 200),
    mime,
    size: buffer.length,
    // Los papeles de identidad se adjuntan casi siempre; el resto lo
    // decide el usuario al subirlos.
    attachByDefault: attachByDefault !== false,
    uploadedAt: new Date().toISOString(),
  };

  fs.writeFileSync(filePathFor(igUserId, doc), buffer);
  const docs = getDocuments(igUserId);
  docs.push(doc);
  saveJson(igUserId, FILE, docs);
  return doc;
}

export function updateDocument(igUserId, id, patch) {
  const docs = getDocuments(igUserId);
  const i = docs.findIndex((d) => d.id === id);
  if (i === -1) return null;
  if (typeof patch.label === "string") docs[i].label = patch.label.slice(0, 120) || docs[i].label;
  if (DOC_KINDS.includes(patch.kind)) docs[i].kind = patch.kind;
  if (typeof patch.attachByDefault === "boolean") docs[i].attachByDefault = patch.attachByDefault;
  saveJson(igUserId, FILE, docs);
  return docs[i];
}

export function deleteDocument(igUserId, id) {
  const doc = getDocument(igUserId, id);
  if (doc) {
    try {
      fs.unlinkSync(filePathFor(igUserId, doc));
    } catch {
      // El binario ya no estaba: igual sacamos la metadata para no
      // dejar una entrada fantasma que rompa el PDF combinado.
    }
  }
  const next = getDocuments(igUserId).filter((d) => d.id !== id);
  saveJson(igUserId, FILE, next);
  return next;
}
