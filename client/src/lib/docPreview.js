import { authHeaders } from "./auth.js";
import { tx } from "./i18n.js";

export async function fetchDocBlob(url) {
  const headers = authHeaders();
  const response = await fetch(url, { headers });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.blob();
}

export async function openDocInTab(url, fileName) {
  try {
    const blob = await fetchDocBlob(url);
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = objectUrl;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(objectUrl), 100);
  } catch (e) {
    throw new Error(tx(`No se pudo abrir el documento: ${e.message}`, `Could not open the document: ${e.message}`));
  }
}

export async function downloadDoc(url, fileName) {
  try {
    const blob = await fetchDocBlob(url);
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = objectUrl;
    link.download = fileName || "documento";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(objectUrl), 100);
  } catch (e) {
    throw new Error(tx(`No se pudo descargar el documento: ${e.message}`, `Could not download the document: ${e.message}`));
  }
}
