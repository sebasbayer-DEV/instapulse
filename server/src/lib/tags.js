// ============================================================
//  Fase 12 (parte 2): contenido generado por usuarios (UGC).
//  /{ig-user-id}/tags devuelve las publicaciones de OTROS donde
//  te etiquetaron. Sirve para cuantificar tu "boca a boca".
//  Degrada limpio si no hay permiso o no hay tags.
// ============================================================

import { graphGet } from "./graph.js";

export async function fetchTags({ version, igUserId, token, maxItems = 16, pageSize = 4 }) {
  // El edge /tags devuelve objetos pesados: pedir muchos de golpe da
  // "reduce the amount of data" (code 1). Se pagina en lotes pequenos.
  try {
    const raw = [];
    let after = null;
    let firstError = null;
    for (let page = 0; page < Math.ceil(maxItems / pageSize) + 1 && raw.length < maxItems; page++) {
      try {
        const params = { fields: "id,username,caption,like_count,comments_count,permalink,timestamp,media_type", limit: pageSize };
        if (after) params.after = after;
        const data = await graphGet({ version, path: `${igUserId}/tags`, params, token });
        raw.push(...(data.data || []));
        after = data.paging?.cursors?.after || null;
        if (!after || !(data.data || []).length) break;
      } catch (err) {
        firstError = { message: err.details?.message || err.message, hint: err.details?.hint };
        break; // nos quedamos con lo acumulado hasta aqui
      }
    }
    if (!raw.length && firstError) return { ok: false, total: 0, items: [], topTaggers: [], error: firstError };

    const items = raw.map((m) => ({
      id: m.id,
      username: m.username || null,
      caption: (m.caption || "").slice(0, 140),
      likeCount: m.like_count || 0,
      commentsCount: m.comments_count || 0,
      permalink: m.permalink || null,
      timestamp: m.timestamp,
      mediaType: m.media_type,
    }));
    // Cuentas que mas te etiquetan.
    const byUser = {};
    for (const it of items) if (it.username) byUser[it.username] = (byUser[it.username] || 0) + 1;
    const topTaggers = Object.entries(byUser)
      .map(([username, count]) => ({ username, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);

    return {
      ok: items.length > 0,
      total: items.length,
      items: items.slice(0, 12),
      topTaggers,
    };
  } catch (err) {
    return { ok: false, total: 0, items: [], topTaggers: [], error: { message: err.details?.message || err.message, hint: err.details?.hint } };
  }
}
