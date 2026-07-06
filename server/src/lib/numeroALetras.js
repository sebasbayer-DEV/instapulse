// ============================================================
//  Convierte un numero a letras en español, para cuentas de cobro
//  en pesos colombianos. Ej: 1250000 ->
//  "un millón doscientos cincuenta mil pesos colombianos M/CTE"
//  Testeado en server/test/numeroALetras.test.js (node --test).
// ============================================================

const UNIDADES = ["", "uno", "dos", "tres", "cuatro", "cinco", "seis", "siete", "ocho", "nueve"];
const ESPECIALES = {
  10: "diez", 11: "once", 12: "doce", 13: "trece", 14: "catorce", 15: "quince",
  16: "dieciséis", 17: "diecisiete", 18: "dieciocho", 19: "diecinueve",
  20: "veinte", 21: "veintiuno", 22: "veintidós", 23: "veintitrés", 24: "veinticuatro",
  25: "veinticinco", 26: "veintiséis", 27: "veintisiete", 28: "veintiocho", 29: "veintinueve",
};
const DECENAS = ["", "", "", "treinta", "cuarenta", "cincuenta", "sesenta", "setenta", "ochenta", "noventa"];
const CENTENAS = ["", "ciento", "doscientos", "trescientos", "cuatrocientos", "quinientos", "seiscientos", "setecientos", "ochocientos", "novecientos"];

function menorQueMil(n) {
  if (n === 0) return "";
  if (n === 100) return "cien";
  const c = Math.floor(n / 100);
  const resto = n % 100;
  let out = c > 0 ? CENTENAS[c] : "";
  if (resto > 0) {
    let restoTxt;
    if (resto < 10) restoTxt = UNIDADES[resto];
    else if (resto < 30) restoTxt = ESPECIALES[resto];
    else {
      const d = Math.floor(resto / 10);
      const u = resto % 10;
      restoTxt = u > 0 ? `${DECENAS[d]} y ${UNIDADES[u]}` : DECENAS[d];
    }
    out = out ? `${out} ${restoTxt}` : restoTxt;
  }
  return out;
}

// "uno" -> "un" cuando antecede a mil/millon ("veintiuno" -> "veintiún").
function apocopar(txt) {
  if (txt.endsWith("veintiuno")) return `${txt.slice(0, -9)}veintiún`;
  if (txt.endsWith("uno")) return `${txt.slice(0, -3)}un`;
  return txt;
}

/** Numero entero (0 a 999.999.999.999) a letras en español. */
export function numeroALetras(n) {
  n = Math.floor(Math.abs(Number(n) || 0));
  if (n === 0) return "cero";

  const miles = Math.floor(n / 1000) % 1000;
  const millones = Math.floor(n / 1_000_000) % 1000;
  const milesDeMillon = Math.floor(n / 1_000_000_000);
  const resto = n % 1000;

  const partes = [];
  if (milesDeMillon > 0) {
    partes.push(milesDeMillon === 1 ? "mil" : `${apocopar(menorQueMil(milesDeMillon))} mil`);
  }
  if (millones > 0 || milesDeMillon > 0) {
    const millonesTxt = millones > 0 ? apocopar(menorQueMil(millones)) : "";
    if (milesDeMillon > 0) {
      // "X mil [Y] millones"
      partes.push(millonesTxt ? `${millonesTxt} millones` : "millones");
    } else {
      partes.push(millones === 1 ? "un millón" : `${millonesTxt} millones`);
    }
  }
  if (miles > 0) {
    partes.push(miles === 1 ? "mil" : `${apocopar(menorQueMil(miles))} mil`);
  }
  if (resto > 0) {
    partes.push(menorQueMil(resto));
  }
  return partes.join(" ").trim();
}

/** Monto en pesos colombianos a letras, formato de cuenta de cobro. */
export function pesosEnLetras(n) {
  const letras = numeroALetras(n);
  const capitalizado = letras.charAt(0).toUpperCase() + letras.slice(1);
  return `${capitalizado} pesos colombianos M/CTE`;
}
