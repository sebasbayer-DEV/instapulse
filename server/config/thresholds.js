// ============================================================
//  Umbrales y pesos del "indice de quemado" (0 = sana, 100 = quemada).
//  TODO es configurable aqui. Cada regla produce un sub-puntaje 0-100
//  (donde MAS alto = PEOR / mas quemada) y se pondera con su peso.
//  Los pesos son relativos: se reescalan entre las reglas que tienen datos.
// ============================================================

export const WEIGHTS = {
  reachTrend: 0.22, // caida del alcance reciente frente a la base propia de la cuenta
  nonFollowerReach: 0.15, // alcance a NO seguidores: el algoritmo te muestra fuera de tu burbuja
  reachRate: 0.12, // alcance / seguidores, contra la banda de su tamano
  engagementRate: 0.1, // interacciones / alcance, contra la banda de su tamano
  savesShares: 0.15, // guardados+compartidos / alcance (senales fuertes de distribucion)
  reelsRetention: 0.1, // que porcentaje de cada Reel se ve, contra tu propia base
  contentFatigue: 0.08, // un tema u hook que publicas mucho y cada vez rinde menos (requiere analisis con IA)
  contentRepetition: 0.05, // Reels recientes que repiten la idea o el arranque de otro (requiere analisis con IA)
  followBalance: 0.08, // seguidores perdidos por cada seguidor ganado
  postingRegularity: 0.06, // frecuencia y regularidad de publicacion reciente
  hashtagRepetition: 0.02, // repetir los mismos hashtags (hoy casi no mueve la distribucion)
};
// Si una regla no tiene datos (ej. Meta no entrega una metrica), sale del
// indice y su peso se reparte entre las demas.

// Un promedio ponderado diluye las alarmas: una cuenta en su burbuja, con la
// retencion cayendo y perdiendo seguidores puede salir "sana" porque el resto
// esta bien. Por eso el indice final mezcla el promedio con los peores
// factores: final = (1 - blend) * promedio + blend * media de los `count` peores.
export const WORST_FACTORS = {
  count: 2,
  blend: 0.3,
  minWeight: 0.05, // factores menores (hashtags) no cuentan como "peores"
};

// --- Ventanas del indice ---
// El indice se calcula siempre sobre las ultimas 50 publicaciones, sin
// importar el rango que el usuario mire en pantalla (si no, el numero
// cambiaba al mover el filtro). Dentro de esas 50:
//  - "reciente": lo que pasa hoy (ultimos recentDays, con un minimo y un
//    maximo de posts para que no quede ni vacio ni se coma toda la base).
//  - "base": las publicaciones anteriores, contra las que se compara.
export const HEALTH_WINDOW = {
  posts: 50,
  recentDays: 30,
  recentMinPosts: 6,
  recentMaxShare: 0.5, // la ventana reciente nunca pasa de la mitad de los posts
  postingDays: 60, // frecuencia/regularidad: solo los ultimos 60 dias
};

// --- Confianza ---
// Con pocos posts cualquier diferencia puede ser ruido. La tendencia se
// "encoge" hacia 0 segun cuantos posts la respaldan: efecto * n / (n + SHRINK_K).
export const CONFIDENCE = {
  shrinkK: 4,
  lowBelow: 12, // menos de 12 posts con insights -> confianza baja
  highFrom: 25, // 25 o mas -> confianza alta
};

// --- Regla 1: tendencia de alcance ---
// ratio = alcance reciente / alcance de la base (medianas, ajustado por
// formato y por confianza).
export const TREND = {
  flat: 0.92, // ratio >= flat -> 0 pts (variaciones de +-8% son ruido normal)
  severe: 0.6, // ratio <= severe -> 100 pts (perdio 40% o mas de su alcance normal)
};

// --- Caida brusca ---
// Busca un punto a partir del cual el alcance (ya ajustado por formato) cae
// de golpe y se queda abajo: tipico de una penalizacion o de un cambio del
// algoritmo, distinto al desgaste lento.
export const REACH_DROP = {
  minPostsAfter: 3,
  minPostsBefore: 5,
  maxRatio: 0.55, // despues del corte, la mediana queda en <=55% de antes
  maxShareAboveBefore: 0.2, // y casi ningun post posterior supera la mediana previa
  // Tiene que ser un SALTO: los posts justo despues del corte ya rinden
  // <=65% de los justo antes. Si no, es desgaste lento (lo mide la tendencia).
  localPosts: 3,
  maxLocalRatio: 0.65,
};

// --- Regla 3: engagement rate por ALCANCE (interacciones / cuentas alcanzadas) ---
// Ojo: no es el engagement por seguidores que usan otras herramientas, por eso
// tiene sus propias bandas. good = 0 pts; bad = 100 pts. Calibrable.
export const ER_BY_REACH = {
  nano: { good: 6, bad: 1.5 },
  micro: { good: 5, bad: 1.2 },
  mid: { good: 4, bad: 1 },
  macro: { good: 3, bad: 0.7 },
};

// --- Regla 4: guardados + compartidos por alcance ---
// "good" sale de la banda de tamano (savesRate + sharesRate minimos, en %);
// "bad" es esta fraccion de ese valor.
export const SAVES_SHARES = {
  badFactor: 0.15,
};

// Regla 2 (reach rate): "good" es el minimo sano de la banda de tamano;
// "bad" es esta fraccion de ese minimo.
export const REACH_RATE_BAD_FACTOR = 0.35;

// --- Alcance a no seguidores (ultimos 28 dias vs los 28 anteriores) ---
// Mezcla nivel (que parte del alcance viene de gente que no te sigue) y
// tendencia (si esa parte se esta achicando).
export const NON_FOLLOWER = {
  shareGood: 0.4, // >=40% del alcance es de no seguidores -> 0 pts por nivel
  shareBad: 0.1, // <=10% -> 100 pts por nivel
  trendFlat: 0.9, // la proporcion se mantiene (>=90% de la anterior) -> 0 pts
  trendSevere: 0.5, // se redujo a la mitad -> 100 pts
  levelWeight: 0.4, // el resto es tendencia
};

// --- Retencion de Reels: tiempo promedio visto / duracion del Reel ---
// Solo Reels con duracion conocida (los transcritos). Nivel absoluto +
// tendencia contra los Reels anteriores de la misma cuenta.
export const REELS_RETENTION = {
  minReels: 4,
  good: 0.5, // se ve en promedio la mitad del Reel o mas -> 0 pts por nivel
  bad: 0.15, // <=15% -> 100 pts por nivel
  trendFlat: 0.92,
  trendSevere: 0.6,
  levelWeight: 0.5,
};

// --- Balance de seguidores: perdidos por cada ganado (ultimos 28 dias) ---
export const FOLLOW_BALANCE = {
  ok: 0.5, // pierdes 1 por cada 2 que ganas o menos -> 0 pts
  bad: 1.2, // pierdes mas de los que ganas -> 100 pts
  minFollows: 20, // con menos movimiento no se evalua
};

// --- Repeticion de contenido (lib/repetition.js) ---
// Que parte de tus Reels recientes repite la idea o el arranque de otro reciente.
export const CONTENT_REPETITION = {
  ok: 0.15, // hasta 15% de Reels "repetidos" es normal (series, formatos fijos)
  bad: 0.6, // 60% o mas: te estas repitiendo
  hookFactor: 0.8, // repetir el arranque pesa un poco menos que repetir la idea
};

// --- Sub-indices: agrupan las reglas en 4 preguntas ---
export const SUB_INDICES = {
  distribucion: ["reachTrend", "nonFollowerReach", "reachRate"], // ¿el algoritmo te esta empujando?
  audiencia: ["engagementRate", "savesShares", "followBalance"], // ¿tus seguidores responden?
  contenido: ["reelsRetention", "contentFatigue", "contentRepetition", "hashtagRepetition"], // ¿te repites o se agoto el tema?
  constancia: ["postingRegularity"], // ¿tu ritmo como creador?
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
