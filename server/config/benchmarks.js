// ============================================================
//  Benchmarks "sanos" segun el tamano de la cuenta.
//  Sirven para poner en CONTEXTO las metricas del usuario:
//  un ER de 2% es malo para una cuenta chica pero excelente
//  para una grande. Todo es configurable aqui.
// ============================================================

// Bandas por numero de seguidores. Cada rango es [min, max] en PORCENTAJE.
// - engagementRate: (likes+comentarios+guardados+compartidos) / alcance * 100
// - reachRate: alcance / seguidores * 100
// - savesRate: guardados / alcance * 100
// - sharesRate: compartidos / alcance * 100
export const BENCHMARK_BANDS = [
  {
    id: "nano",
    label: "menos de 10k",
    labelEn: "under 10k",
    maxFollowers: 10000,
    engagementRate: [3, 5],
    reachRate: [20, 35],
    savesRate: [0.8, 2.5],
    sharesRate: [0.5, 2],
  },
  {
    id: "micro",
    label: "10k - 50k",
    labelEn: "10k - 50k",
    maxFollowers: 50000,
    engagementRate: [1, 3],
    reachRate: [10, 20],
    savesRate: [0.5, 2],
    sharesRate: [0.3, 1.5],
  },
  {
    id: "mid",
    label: "50k - 500k",
    labelEn: "50k - 500k",
    maxFollowers: 500000,
    engagementRate: [0.5, 1.5],
    reachRate: [6, 12],
    savesRate: [0.3, 1.2],
    sharesRate: [0.2, 1],
  },
  {
    id: "macro",
    label: "mas de 500k",
    labelEn: "over 500k",
    maxFollowers: Infinity,
    engagementRate: [0.3, 1],
    reachRate: [4, 10],
    savesRate: [0.2, 1],
    sharesRate: [0.1, 0.8],
  },
];

// Devuelve la banda de benchmark que corresponde a un numero de seguidores.
export function getBenchmark(followers) {
  return BENCHMARK_BANDS.find((b) => followers <= b.maxFollowers) || BENCHMARK_BANDS.at(-1);
}

// Evalua un valor contra un rango [lo, hi]:
//  - "bajo"    si esta por debajo del rango (malo)
//  - "sano"    si esta dentro del rango
//  - "excelente" si esta por encima (mejor que lo esperado)
export function evaluateAgainstRange(value, [lo, hi]) {
  if (value < lo) return "bajo";
  if (value > hi) return "excelente";
  return "sano";
}
