// ============================================================
//  Umbrales y pesos del "indice de quemado" (0 = sana, 100 = quemada).
//  TODO es configurable aqui. Cada regla produce un sub-puntaje 0-100
//  (donde MAS alto = PEOR / mas quemada) y se pondera con su peso.
//  Los pesos deben sumar 1.0.
// ============================================================

export const WEIGHTS = {
  reachTrend: 0.25, // caida sostenida del alcance post a post
  reachRate: 0.2, // alcance / seguidores
  engagementRate: 0.15, // interacciones / alcance
  savesShares: 0.15, // guardados+compartidos / alcance (senales fuertes)
  postingRegularity: 0.1, // frecuencia y regularidad de publicacion
  hashtagRepetition: 0.15, // repetir siempre los mismos hashtags
};

// --- Regla 1: tendencia de alcance ---
// Se compara el alcance medio de la mitad reciente vs la mitad antigua.
// ratio = reciente/antiguo. 1.0 o mas = sin caida (0 pts).
export const TREND = {
  flat: 1.0, // ratio >= flat  -> 0 pts (no hay caida)
  severe: 0.5, // ratio <= severe -> 100 pts (cayo a la mitad o mas)
};

// --- Regla 2: reach rate (alcance medio / seguidores) ---
export const REACH_RATE = {
  good: 0.15, // >=15% de tus seguidores alcanzados -> 0 pts
  bad: 0.03, // <=3% -> 100 pts
};

// --- Regla 3: engagement rate (interacciones medias / alcance medio) ---
export const ENGAGEMENT_RATE = {
  good: 0.06, // >=6% -> 0 pts
  bad: 0.01, // <=1% -> 100 pts
};

// --- Regla 4: guardados + compartidos por alcance ---
// Son las senales mas fuertes para el algoritmo de distribucion.
export const SAVES_SHARES = {
  good: 0.015, // >=1.5% (saves+shares)/reach -> 0 pts
  bad: 0.001, // <=0.1% -> 100 pts
};

// --- Regla 5: regularidad de publicacion ---
// Banda ideal de posts por semana; fuera de la banda penaliza.
// Ademas penaliza la irregularidad (variacion alta entre publicaciones).
export const POSTING = {
  idealMinPerWeek: 3,
  idealMaxPerWeek: 7,
  overPostingPerWeek: 14, // >=14/sem (2+/dia) -> penalizacion maxima por exceso
  // Coeficiente de variacion de los intervalos entre posts.
  cvRegular: 0.5, // CV <= 0.5 -> publica regular (0 pts por irregularidad)
  cvErratic: 1.5, // CV >= 1.5 -> muy erratico (100 pts)
};

// --- Regla 6: repeticion de hashtags ---
// Se mira que tan concentrado esta el uso: si el mismo hashtag aparece
// en casi todos los posts, el algoritmo puede leerlo como spam/repetitivo.
export const HASHTAGS = {
  // Fraccion de posts (con caption) que usan el hashtag mas repetido.
  okShare: 0.3, // <=30% de los posts -> 0 pts
  badShare: 0.8, // >=80% de los posts -> 100 pts
  minPostsWithTags: 3, // si hay muy pocos posts con hashtags, no penalizar
};

// --- Etiquetas de color por post ---
// Se comparan las metricas del post contra la mediana de la cuenta.
export const POST_LABELS = {
  greenReachRatio: 1.15, // reach >= 1.15x la mediana -> verde (ayuda)
  redReachRatio: 0.6, // reach <= 0.6x la mediana -> rojo (quema)
  // Un post con muchos guardados/compartidos puede ser verde aunque
  // su alcance sea normal (senal de calidad para el algoritmo).
  greenSaveShareRatio: 1.5, // (saves+shares) >= 1.5x la mediana -> verde
  greenSaveShareMin: 10, // ...pero al menos este minimo absoluto (evita "5 guardados = verde")
};

// --- Zonas del termometro (indice global) ---
export const GAUGE_ZONES = {
  green: 33, // 0-33  sana
  yellow: 66, // 34-66 en alerta
  // 67-100 quemada
};
