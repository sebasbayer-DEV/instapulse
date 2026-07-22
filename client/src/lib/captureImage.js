// Captura un documento (reporte/propuesta/cobro) como imagen JPG — opción
// "más rápida y liviana" que el PDF: no dispara el diálogo de impresión del
// navegador (ni su encabezado/pie con fecha y hora), sirve para compartir
// directo por WhatsApp/redes. Vive aparte de PublicDocPage/ReportsTab
// porque ambas la usan.
//
// html2canvas se carga con import() dinamico: pesa ~200KB y solo hace
// falta cuando alguien captura algo, no en el arranque de la app.

export function slugify(name) {
  return (name || "informe")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "") // tildes tras normalizar (é -> e + acento combinante)
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase() || "informe";
}

/**
 * Captura el .doc-page dentro de containerEl (o containerEl mismo si no lo
 * encuentra) y dispara la descarga como JPG de buena calidad.
 */
export async function captureDocAsJpg(containerEl, name) {
  if (!containerEl) return;
  const target = containerEl.querySelector?.(".doc-page") || containerEl;
  const { default: html2canvas } = await import("html2canvas");

  const canvas = await html2canvas(target, {
    scale: 2, // ~buena calidad de impresion sin generar un archivo gigante
    useCORS: true, // imagenes de CDNs externos (p.ej. miniaturas propias sin incrustar) que no den CORS quedan en blanco en vez de romper la captura
    backgroundColor: "#ffffff",
  });

  const dataUrl = canvas.toDataURL("image/jpeg", 0.92);
  const link = document.createElement("a");
  link.href = dataUrl;
  link.download = `${slugify(name)}.jpg`;
  document.body.appendChild(link);
  link.click();
  link.remove();
}
