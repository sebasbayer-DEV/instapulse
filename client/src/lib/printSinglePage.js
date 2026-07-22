// Imprime SIEMPRE en una sola pagina, sin importar cuanto contenido tenga
// el documento: en vez de forzar A4/Carta (que corta el informe a la mitad
// si el contenido no entra en esa altura fija), mide el alto real del
// .doc-page ya renderizado y arma un @page a medida que lo contiene entero.
// El usuario prefiere una hoja mas larga a un informe partido en 2 paginas.
const STYLE_ID = "dynamic-print-page-size";

function pxToMm(px) {
  return (px * 25.4) / 96;
}

export function printSinglePage() {
  const target = document.querySelector(".doc-page");
  if (target) {
    const rect = target.getBoundingClientRect();
    const marginMm = 10;
    // Colchon extra en el alto: cubre el encabezado/pie que algunos
    // navegadores agregan al imprimir (fecha, url, numero de pagina) y el
    // redondeo px->mm — mejor que sobre un poco a que falte y arme una
    // segunda pagina vacia por 2mm.
    const widthMm = Math.ceil(pxToMm(rect.width)) + marginMm * 2;
    const heightMm = Math.ceil(pxToMm(rect.height)) + marginMm * 2 + 30;

    let styleEl = document.getElementById(STYLE_ID);
    if (!styleEl) {
      styleEl = document.createElement("style");
      styleEl.id = STYLE_ID;
      document.head.appendChild(styleEl);
    }
    styleEl.textContent = `@page { size: ${widthMm}mm ${heightMm}mm; margin: ${marginMm}mm; }`;
  }
  window.print();
}
