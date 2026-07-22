// Arma UN solo PDF con la cuenta de cobro + los documentos de soporte
// (cedula, RUT, certificacion bancaria), listo para adjuntar al correo.
//
// Por que del lado del navegador: el "Descargar PDF" de la app siempre fue
// el dialogo de impresion, y ese no sabe anexarle archivos externos. Con
// pdf-lib armamos el documento a mano: la cuenta de cobro entra como
// imagen renderizada (asi conserva identico el diseno de InvoiceView, con
// su branding) y cada soporte se copia pagina por pagina.
//
// pdf-lib y html2canvas se cargan con import() dinamico: solo pesan cuando
// alguien genera un PDF, no en el arranque de la app.
import { slugify } from "./captureImage.js";

const A4 = { width: 595.28, height: 841.89 }; // puntos PDF
const IMG_MARGIN = 28;

// Escala una imagen para que entre en la pagina respetando su proporcion.
function fitInside(imgW, imgH, boxW, boxH) {
  const scale = Math.min(boxW / imgW, boxH / imgH);
  return { width: imgW * scale, height: imgH * scale };
}

/**
 * @param {HTMLElement} element     Nodo ya renderizado de la cuenta de cobro (.doc-page).
 * @param {Array} documents         [{ id, label, mime }] a adjuntar, en orden.
 * @param {(id) => Promise<Uint8Array>} fetchBytes  Trae los bytes de cada documento.
 * @returns {Promise<{bytes: Uint8Array, skipped: string[]}>}  El PDF y los documentos que no se pudieron adjuntar.
 */
export async function buildInvoicePdfBytes({ element, documents = [], fetchBytes }) {
  const [{ PDFDocument }, { default: html2canvas }] = await Promise.all([
    import("pdf-lib"),
    import("html2canvas"),
  ]);

  const pdf = await PDFDocument.create();

  // ---- Pagina 1: la cuenta de cobro ----
  const target = element?.querySelector?.(".doc-page") || element;
  const canvas = await html2canvas(target, { scale: 2, useCORS: true, backgroundColor: "#ffffff" });
  const invoiceImg = await pdf.embedJpg(canvas.toDataURL("image/jpeg", 0.95));
  // Ancho fijo A4 y alto proporcional: si la cuenta es mas larga que una
  // hoja, la pagina se estira en vez de cortarse (mismo criterio que
  // printSinglePage.js, que es como el usuario quiere sus documentos).
  const pageHeight = (A4.width * canvas.height) / canvas.width;
  const page = pdf.addPage([A4.width, pageHeight]);
  page.drawImage(invoiceImg, { x: 0, y: 0, width: A4.width, height: pageHeight });

  // ---- Paginas siguientes: los soportes ----
  const skipped = [];
  for (const doc of documents) {
    try {
      const bytes = await fetchBytes(doc.id);
      if (doc.mime === "application/pdf") {
        // ignoreEncryption: los RUT que baja la DIAN suelen venir
        // protegidos contra edicion — se pueden leer igual.
        const src = await PDFDocument.load(bytes, { ignoreEncryption: true });
        const pages = await pdf.copyPages(src, src.getPageIndices());
        pages.forEach((p) => pdf.addPage(p));
      } else {
        const img = doc.mime === "image/png" ? await pdf.embedPng(bytes) : await pdf.embedJpg(bytes);
        // Los escaneos y fotos se ajustan a A4: es el tamano en que se
        // imprimen y evita paginas diminutas o gigantes segun la camara.
        const box = fitInside(img.width, img.height, A4.width - IMG_MARGIN * 2, A4.height - IMG_MARGIN * 2);
        const p = pdf.addPage([A4.width, A4.height]);
        p.drawImage(img, {
          x: (A4.width - box.width) / 2,
          y: (A4.height - box.height) / 2,
          width: box.width,
          height: box.height,
        });
      }
    } catch {
      // Un soporte ilegible no puede tumbar la descarga entera: se omite
      // y la UI avisa cual quedo afuera.
      skipped.push(doc.label);
    }
  }

  return { bytes: await pdf.save(), skipped };
}

/** Arma el PDF y lo descarga. */
export async function buildInvoicePdf({ element, documents, fetchBytes, fileName }) {
  const { bytes, skipped } = await buildInvoicePdfBytes({ element, documents, fetchBytes });
  const blob = new Blob([bytes], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${slugify(fileName)}.pdf`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
  return { skipped };
}

/** Arma el PDF y lo devuelve en base64, listo para mandarlo al server como adjunto. */
export async function buildInvoicePdfBase64({ element, documents, fetchBytes }) {
  const { bytes, skipped } = await buildInvoicePdfBytes({ element, documents, fetchBytes });
  // En chunks: un PDF de varios MB revienta el limite de argumentos de
  // String.fromCharCode si se pasa el array entero de una.
  let bin = "";
  const CHUNK = 8192;
  for (let i = 0; i < bytes.length; i += CHUNK) {
    bin += String.fromCharCode.apply(null, bytes.subarray(i, i + CHUNK));
  }
  return { base64: btoa(bin), skipped };
}
