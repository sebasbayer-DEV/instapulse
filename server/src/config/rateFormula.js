// ============================================================
//  MODULO 5 — Formula de tarifas sugeridas, TRANSPARENTE y editable.
//
//  tarifaBase = (alcancePromedioDelFormato / 1000) * CPM[nicho][pais]
//  tarifa     = tarifaBase * multiplicadorER * (1 + derechos) * (1 + exclusividad)
//  rango      = [tarifa * (1 - RANGE.low), tarifa * (1 + RANGE.high)]
//
//  IMPORTANTE: los CPM de abajo son ESTIMACIONES de mercado para
//  influencer marketing en LatAm (no tarifas oficiales de Meta Ads).
//  Estan en COP por cada 1.000 cuentas alcanzadas y se pueden ajustar
//  libremente — la UI muestra el desglose completo del calculo.
// ============================================================

// CPM estimado (COP por 1.000 cuentas alcanzadas) por nicho y pais de
// la audiencia principal. "otro"/"otro_pais" son los valores de fallback.
export const CPM_TABLE = {
  moda:            { co: 28000, mx: 32000, ar: 22000, cl: 34000, pe: 24000, us: 60000, otro_pais: 26000 },
  fitness:         { co: 26000, mx: 30000, ar: 20000, cl: 32000, pe: 22000, us: 56000, otro_pais: 24000 },
  tech:            { co: 34000, mx: 38000, ar: 26000, cl: 40000, pe: 28000, us: 72000, otro_pais: 32000 },
  comida:          { co: 24000, mx: 28000, ar: 18000, cl: 30000, pe: 20000, us: 52000, otro_pais: 22000 },
  viajes:          { co: 30000, mx: 34000, ar: 24000, cl: 36000, pe: 26000, us: 64000, otro_pais: 28000 },
  educacion:       { co: 26000, mx: 30000, ar: 20000, cl: 32000, pe: 22000, us: 56000, otro_pais: 24000 },
  entretenimiento: { co: 20000, mx: 24000, ar: 16000, cl: 26000, pe: 18000, us: 44000, otro_pais: 19000 },
  otro:            { co: 24000, mx: 28000, ar: 19000, cl: 30000, pe: 21000, us: 52000, otro_pais: 22000 },
};

export const NICHOS = [
  { value: "moda", label: "Moda y belleza" },
  { value: "fitness", label: "Fitness y bienestar" },
  { value: "tech", label: "Tecnología" },
  { value: "comida", label: "Comida y gastronomía" },
  { value: "viajes", label: "Viajes" },
  { value: "educacion", label: "Educación" },
  { value: "entretenimiento", label: "Entretenimiento y humor" },
  { value: "otro", label: "Otro" },
];

export const PAISES = [
  { value: "co", label: "Colombia" },
  { value: "mx", label: "México" },
  { value: "ar", label: "Argentina" },
  { value: "cl", label: "Chile" },
  { value: "pe", label: "Perú" },
  { value: "us", label: "Estados Unidos" },
  { value: "otro_pais", label: "Otro" },
];

// Multiplicador por engagement vs benchmark del rango de seguidores:
// ratio = ER_propio / ER_medio_benchmark, acotado a ±40%.
export const ER_MULTIPLIER = { min: 0.6, max: 1.4 };

// Recargos opcionales.
export const USAGE_RIGHTS_SURCHARGE = 0.3; // +30% derechos de uso de imagen
export const EXCLUSIVITY_SURCHARGE = 0.5; // +50% exclusividad de categoria

// El resultado SIEMPRE es un rango, nunca un numero unico.
export const RANGE = { low: 0.2, high: 0.25 }; // -20% / +25%

// Historias no tienen "alcance por publicacion" comparable en el feed:
// se estiman como fraccion del alcance de un post estatico.
export const STORY_REACH_FACTOR = 0.45;

// Tasa de cambio COP->USD por defecto (editable a mano en la UI; no
// llamamos APIs de divisas).
export const DEFAULT_USD_RATE = 4100;
