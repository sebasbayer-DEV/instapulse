// Utilidades para ver/descargar documentos protegidos tras requireIgAuth.
// Los endpoints de archivo (/api/billing/documents/:id/file, etc.)
// requieren headers de auth custom, asi que no se puede <img src> directo.
// Se fetch autenticado, se convierte a blob URL y se abre/descarga.

import { getStoredAuth } from "./auth.js";
import { apiUrl } from "./api.js";

function authHeaders() {
  const a = getStoredAuth();
  return a ? { "X-IG-Access-Token": a.accessToken, "X-IG-User-Id": a.igUserId } : {};
}

export async function fetchDocBlob(path) {
  const res = await fetch(apiUrl(path), { headers: authHeaders() });
  if (!res.ok) throw new Error("No se pudo descargar el documento.");
  return res.blob();
}

export async function openDocInTab(path) {
  try {
    const blob = await fetchDocBlob(path);
    const url = URL.createObjectURL(blob);
    window.open(url, "_blank");
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  } catch (err) {
    throw new Error(err.message);
  }
}

export async function downloadDoc(path, fileName) {
  try {
    const blob = await fetchDocBlob(path);
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName || "documento";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch (err) {
    throw new Error(err.message);
  }
}

export async function getDocThumbnail(path, mimeType) {
  if (!mimeType?.startsWith("image/")) return null;
  try {
    return URL.createObjectURL(await fetchDocBlob(path));
  } catch {
    return null;
  }
}
