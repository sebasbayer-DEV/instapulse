// ============================================================
//  Configuracion de metricas de Insights.
//  Meta depreco varias metricas (impressions, etc.). Si la API
//  responde "metrica no soportada", ajusta estos arrays.
//  Doc: https://developers.facebook.com/docs/instagram-platform/api-reference/instagram-media/insights
// ============================================================

// --- METRICAS A NIVEL DE CUENTA (/{ig-user-id}/insights) ---
// Se piden UNA POR UNA para que una metrica deprecada no tumbe al resto.
// Cada entrada define los params que esa metrica requiere en v21+.
// (Muchas exigen metric_type=total_value y period=day.)
// Nota: reach y views a nivel cuenta NO aceptan period=days_28; requieren
// period=day con rango since/until (useRange). Verificado contra la API.
export const ACCOUNT_METRICS = [
  { metric: "reach", params: { period: "day", metric_type: "total_value", useRange: true } },
  { metric: "views", params: { period: "day", metric_type: "total_value", useRange: true } },
  { metric: "profile_views", params: { period: "day", metric_type: "total_value", useRange: true } },
  { metric: "accounts_engaged", params: { period: "day", metric_type: "total_value", useRange: true } },
  { metric: "total_interactions", params: { period: "day", metric_type: "total_value", useRange: true } },
];

// --- METRICAS A NIVEL DE MEDIA (/{media-id}/insights) ---
// El set disponible depende del media_product_type. Se intenta el set
// completo del tipo y, si falla, se cae a sets mas chicos (ver abajo).
//
// Nota: `impressions` NO se incluye (deprecada). `views` reemplaza a
// `plays`/`video_views` en Reels.
export const MEDIA_METRICS_BY_TYPE = {
  // Reels
  REELS: ["reach", "saved", "shares", "total_interactions", "views", "likes", "comments"],
  // Post normal del feed (imagen, video o carrusel)
  FEED: ["reach", "saved", "shares", "total_interactions", "views", "likes", "comments"],
  // Historias
  STORY: ["reach", "shares", "total_interactions", "replies"],
  // Fallback generico
  DEFAULT: ["reach", "saved", "shares", "total_interactions"],
};

// Metricas extra para el indice de salud (retencion y conversion). Se piden
// JUNTO con el set del tipo; si la API las rechaza, se reintenta sin ellas
// y el indice simplemente no usa esas reglas.
//  - ig_reels_avg_watch_time: ms promedio que se ve el Reel (retencion).
//  - follows / profile_visits: seguidores y visitas al perfil que genero el
//    post (Meta solo las da para FEED e historias, no para Reels).
//  - reposts: veces que lo repostearon.
export const MEDIA_METRICS_EXTRA = {
  REELS: ["ig_reels_avg_watch_time", "reposts"],
  FEED: ["follows", "profile_visits", "reposts"],
};

// Cadena de "planes B": si el set completo falla, se prueban estos en orden
// hasta que uno funcione. Asi siempre obtenemos al menos el alcance.
export const MEDIA_METRICS_FALLBACKS = [
  ["reach", "saved", "shares", "total_interactions"],
  ["reach", "total_interactions"],
  ["reach"],
];

// Devuelve el set de metricas segun el tipo de media.
export function extraMetricsForMedia(mediaProductType) {
  return MEDIA_METRICS_EXTRA[mediaProductType] || [];
}

export function metricsForMedia(mediaProductType) {
  return (
    MEDIA_METRICS_BY_TYPE[mediaProductType] || MEDIA_METRICS_BY_TYPE.DEFAULT
  );
}
