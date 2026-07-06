// ============================================================
//  Plantilla de cuenta de cobro — COLOMBIA (co).
//  Textos legales estandar y opciones especificas del pais.
//  Para agregar otros paises: crear mx.js, ar.js, etc. exportando la
//  misma interfaz { code, docTypes, defaultTexts, disclaimer }.
// ============================================================

export default {
  code: "co",
  name: "Colombia",
  currency: "COP",
  docTypes: [
    { value: "CC", label: "Cédula de ciudadanía" },
    { value: "NIT", label: "NIT" },
    { value: "CE", label: "Cédula de extranjería" },
  ],
  defaultTexts: {
    // Declaracion juramentada de no obligado a facturar electronicamente
    // (texto estandar; editable por el usuario en cada cuenta de cobro).
    juramentada:
      "Declaro bajo la gravedad de juramento que no estoy obligado(a) a facturar electrónicamente, " +
      "de conformidad con el artículo 1.6.1.4.2 del Decreto 1625 de 2016 y demás normas concordantes, " +
      "por cuanto no cumplo los requisitos establecidos para ser responsable de IVA ni pertenezco al " +
      "régimen de facturación electrónica.",
    // Nota de retencion en la fuente (informativa).
    retencionNota:
      "Retención en la fuente: cálculo informativo a cargo del pagador según la normativa vigente. " +
      "Verifique la tarifa aplicable con su área contable.",
  },
  disclaimer: "Este documento es una plantilla de apoyo y no constituye asesoría contable ni tributaria.",
};
