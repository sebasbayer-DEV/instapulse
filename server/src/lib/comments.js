// ============================================================
//  Fase 9 (parte 1): trae los comentarios de los posts con mas
//  conversacion, para alimentar el analisis de sentimiento.
//  Requiere el permiso instagram_manage_comments (degrada si falta).
// ============================================================

import { graphGet } from "./graph.js";

/**
 * Trae comentarios de los `maxPosts` posts con mas comentarios.
 * @returns { ok, totalComentarios, posts:[{mediaId, permalink, caption, comments:[{text,likeCount,timestamp}]}], error }
 */
export async function fetchComments({ version, igUserId, token, maxPosts = 15, perPost = 50 }) {
  // 1) Lista de medias con su conteo de comentarios.
  let list;
  try {
    list = await graphGet({
      version,
      path: `${igUserId}/media`,
      params: { fields: "id,permalink,caption,comments_count,media_product_type", limit: 60 },
      token,
    });
  } catch (err) {
    return { ok: false, error: { message: err.details?.message || err.message, hint: err.details?.hint }, posts: [], totalComentarios: 0 };
  }

  const candidates = (list.data || [])
    .filter((m) => (m.comments_count || 0) > 0)
    .sort((a, b) => (b.comments_count || 0) - (a.comments_count || 0))
    .slice(0, maxPosts);

  const posts = [];
  let total = 0;
  let firstError = null;

  for (const m of candidates) {
    try {
      const data = await graphGet({
        version,
        path: `${m.id}/comments`,
        params: { fields: "text,like_count,timestamp", limit: perPost },
        token,
      });
      const comments = (data.data || [])
        .map((c) => ({ text: (c.text || "").trim(), likeCount: c.like_count || 0, timestamp: c.timestamp }))
        .filter((c) => c.text);
      if (comments.length) {
        posts.push({ mediaId: m.id, permalink: m.permalink, caption: (m.caption || "").slice(0, 120), comments });
        total += comments.length;
      }
    } catch (err) {
      if (!firstError) firstError = { message: err.details?.message || err.message, hint: err.details?.hint };
      // Si es de permisos, no tiene sentido seguir intentando.
      if (err.details?.type === "permisos_faltantes" || err.details?.type === "token_invalido") break;
    }
  }

  return {
    ok: total > 0,
    error: total > 0 ? null : firstError,
    totalComentarios: total,
    posts,
  };
}
